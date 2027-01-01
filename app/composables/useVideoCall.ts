import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type { CallConnectionState, CallProvider, CallRole, CallTokenResponse } from '~~/shared/types/call'
import type { GameRoom, Player } from '~~/shared/types/game'
import { registerNarratorMicDuck } from '~/composables/useCardNarrator'
import { useSoundAndHaptics } from '~/composables/useSoundAndHaptics'
import { isInAppBrowser } from '~/utils/inAppBrowser'
import { createLiveKitDriver } from '~/utils/call/livekitDriver'
import { requestLocalMedia, stopMediaStream } from '~/utils/call/mediaConstraints'
import { createP2PDriver } from '~/utils/call/p2pDriver'
import type { CallDriver, CallParticipantView, FacingMode } from '~/utils/call/types'

/**
 * Resolves which participant should appear in the Spotlight PiP / TV Stage:
 * manual pin > current turn player > active speaker > first remote with video > first participant.
 */
export function resolveSpotlightParticipant(
  participants: readonly CallParticipantView[],
  opts: { pinnedUid?: string | null; currentTurnUid?: string | null; activeSpeakerUid?: string | null },
): CallParticipantView | null {
  if (participants.length === 0) return null
  if (opts.pinnedUid) {
    const pinned = participants.find((p) => p.uid === opts.pinnedUid)
    if (pinned) return pinned
  }
  if (opts.currentTurnUid) {
    const turnOwner = participants.find((p) => p.uid === opts.currentTurnUid)
    if (turnOwner) return turnOwner
  }
  if (opts.activeSpeakerUid) {
    const speaker = participants.find((p) => p.uid === opts.activeSpeakerUid)
    if (speaker) return speaker
  }
  return (
    participants.find((p) => !p.isLocal && p.camEnabled) ??
    participants.find((p) => !p.isLocal) ??
    participants[0] ??
    null
  )
}

export interface UseVideoCallOptions {
  room: Ref<GameRoom | null>
  uid: Ref<string>
  role: CallRole
  currentTurnUid?: Ref<string | null>
}

export function useVideoCall(opts: UseVideoCallOptions) {
  const { $firebase } = useNuxtApp()
  const { setCallAudioActive } = useSoundAndHaptics()

  const connectionState = ref<CallConnectionState>('idle')
  const provider = ref<CallProvider | null>(null)
  const maxPeers = ref(8)
  const participants = shallowRef<CallParticipantView[]>([])
  const activeSpeakerUid = ref<string | null>(null)
  const pinnedUid = ref<string | null>(null)
  const micEnabled = ref(false)
  const camEnabled = ref(false)
  const facingMode = ref<FacingMode>('user')
  const isBusy = ref(false)
  const error = ref<string | null>(null)
  const fallbackNotice = ref<string | null>(null)
  const isInAppWarning = ref(false)

  let driver: CallDriver | null = null
  let localStream: MediaStream | null = null
  let lastJoinOpts: { startWithMic: boolean; startWithCam: boolean; watcherOnly: boolean } | null = null
  let lastFallbackProbeAt = 0
  let sessionEpoch = 0
  let isDisposed = false

  const isInCall = computed(() => connectionState.value !== 'idle' && connectionState.value !== 'error')
  const isWatcher = computed(() => connectionState.value === 'watcher_only')

  const spotlightParticipant = computed(() =>
    resolveSpotlightParticipant(participants.value, {
      pinnedUid: pinnedUid.value,
      currentTurnUid: opts.currentTurnUid?.value ?? opts.room.value?.currentTurnUid ?? null,
      activeSpeakerUid: activeSpeakerUid.value,
    }),
  )

  // Auto Mic-Ducking whenever MC Narrator reads a card aloud on this device
  const unregisterDuck = registerNarratorMicDuck((speaking) => {
    driver?.setTemporaryMicMute(speaking)
  })

  async function requestCallToken(roomCode: string, preferFallback = false): Promise<CallTokenResponse> {
    const loaded = await $firebase.load()
    if (!loaded) throw new Error('Không thể khởi tạo phiên phòng chơi.')
    const idToken = await loaded.auth.currentUser?.getIdToken()
    if (!idToken) throw new Error('Phiên đăng nhập ẩn danh chưa sẵn sàng.')
    return $fetch<CallTokenResponse>('/api/call/token', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: { roomCode, role: opts.role, ...(preferFallback ? { preferFallback: true } : {}) },
    })
  }

  async function tearDownDriver() {
    const active = driver
    driver = null
    if (active) {
      await active.disconnect().catch(() => undefined)
    }
    stopMediaStream(localStream)
    localStream = null
    setCallAudioActive(false)
    participants.value = []
    activeSpeakerUid.value = null
    micEnabled.value = false
    camEnabled.value = false
  }

  async function connectInternal(
    joinParams: { startWithMic: boolean; startWithCam: boolean; watcherOnly: boolean },
    preferFallback = false,
  ): Promise<boolean> {
    const currentRoom = opts.room.value
    const myUid = opts.uid.value
    if (isDisposed || !currentRoom || !currentRoom.config.enableVideoCall || !myUid) return false
    const epoch = ++sessionEpoch

    if (isInAppBrowser()) {
      isInAppWarning.value = true
    }

    error.value = null
    lastJoinOpts = joinParams
    connectionState.value = 'connecting'

    // Start getUserMedia SYNCHRONOUSLY inside the user's tap call stack BEFORE any network await,
    // so iOS Safari preserves user-gesture activation and runs hardware prompt in parallel with /api/call/token.
    const mediaPromise =
      opts.role === 'player' && !joinParams.watcherOnly
        ? requestLocalMedia({
            wantAudio: joinParams.startWithMic,
            wantVideo: joinParams.startWithCam,
            provider: opts.room.value?.callProvider ?? 'livekit',
            facingMode: facingMode.value,
          })
        : Promise.resolve(null)

    let tokenResp: CallTokenResponse
    try {
      tokenResp = await requestCallToken(currentRoom.id, preferFallback)
    } catch (err) {
      void mediaPromise.then((m) => stopMediaStream(m?.stream))
      if (isDisposed || epoch !== sessionEpoch) return false
      connectionState.value = 'error'
      error.value =
        err instanceof Error && err.message
          ? err.message
          : 'Không thể kết nối phòng gọi lúc này. Ván bài vẫn chơi bình thường nhé!'
      return false
    }
    if (isDisposed || epoch !== sessionEpoch) {
      void mediaPromise.then((m) => stopMediaStream(m?.stream))
      return false
    }

    provider.value = tokenResp.provider
    maxPeers.value = tokenResp.maxPeers
    if (tokenResp.provider === 'p2p' && tokenResp.fallbackReason) {
      fallbackNotice.value = '⚡ Đang dùng kênh gọi P2P dự phòng (0đ · tối đa 5 người mở Cam/Mic).'
    }

    // Resolve local media acquired in parallel with token request
    let acquiredMic = false
    let acquiredCam = false
    const media = await mediaPromise
    if (media) {
      localStream = media.stream
      acquiredMic = media.micGranted
      acquiredCam = media.camGranted
      if (isDisposed || epoch !== sessionEpoch) {
        stopMediaStream(localStream)
        localStream = null
        return false
      }

      if (!media.stream && media.errorCode) {
        error.value =
          media.errorCode === 'unsupported'
            ? 'Trình duyệt này chưa hỗ trợ bật Camera/Mic — đã chuyển sang chế độ Chỉ Xem & Nghe.'
            : media.errorCode === 'permission_denied'
              ? 'Bạn chưa cấp quyền Camera/Mic (hoặc hãy tải lại trang để cấp quyền) — đã chuyển sang chế độ Chỉ Xem & Nghe.'
              : media.errorCode === 'device_busy'
                ? 'Camera/Mic đang bị ứng dụng khác sử dụng — đã chuyển sang chế độ Chỉ Xem & Nghe.'
                : 'Không tìm thấy thiết bị Camera/Mic trên máy này — đã chuyển sang chế độ Chỉ Xem & Nghe.'
      } else if (joinParams.startWithCam && !media.camGranted && media.micGranted) {
        error.value = 'Không mở được Camera — đã vào cuộc gọi bằng Mic.'
      } else if (joinParams.startWithMic && !media.micGranted && media.camGranted) {
        error.value = 'Không tìm thấy Mic — đã vào cuộc gọi bằng Camera.'
      }
    }

    micEnabled.value = acquiredMic && joinParams.startWithMic
    camEnabled.value = acquiredCam && joinParams.startWithCam
    if (opts.role === 'player') {
      setCallAudioActive(true)
    }

    const loaded = await $firebase.load()
    if (!loaded) {
      await tearDownDriver()
      connectionState.value = 'error'
      error.value = 'Mất kết nối phiên Firebase.'
      return false
    }

    const seat: Player | undefined = currentRoom.playersMap[myUid]
    const driverCallbacks = {
      onParticipantsChanged: (list: CallParticipantView[]) => {
        participants.value = list
      },
      onActiveSpeakerChanged: (speakerUid: string | null) => {
        activeSpeakerUid.value = speakerUid
      },
      onConnectionStateChanged: (nextState: CallConnectionState) => {
        connectionState.value = nextState
      },
      onWatcherForced: (msg: string) => {
        fallbackNotice.value = msg
        micEnabled.value = false
        camEnabled.value = false
      },
      onProviderFailure: (reason: string) => {
        // Guard probe spam with 10s cooldown; server will verify LiveKit before switching room
        const now = Date.now()
        if (provider.value === 'livekit' && now - lastFallbackProbeAt >= 10_000) {
          lastFallbackProbeAt = now
          void switchToFallbackIfNeeded(reason)
        } else {
          connectionState.value = 'error'
          error.value = 'Kết nối cuộc gọi bị gián đoạn. Bấm Vào Call để thử lại nhé!'
        }
      },
    }

    const nextDriver =
      tokenResp.provider === 'livekit'
        ? createLiveKitDriver(driverCallbacks)
        : createP2PDriver(() => loaded.db, driverCallbacks)

    driver = nextDriver
    try {
      await nextDriver.connect({
        roomCode: currentRoom.id,
        uid: myUid,
        name: seat?.name ?? (opts.role === 'screen' ? 'TV Screen' : 'Người chơi'),
        avatar: seat?.avatar ?? (opts.role === 'screen' ? '📺' : '🍻'),
        role: opts.role,
        maxPeers: tokenResp.maxPeers,
        wsUrl: tokenResp.wsUrl,
        token: tokenResp.token,
        iceServers: tokenResp.iceServers,
        localStream,
        initialMicEnabled: micEnabled.value,
        initialCamEnabled: camEnabled.value,
        facingMode: facingMode.value,
        playersMap: () => opts.room.value?.playersMap ?? {},
      })
      if (isDisposed || epoch !== sessionEpoch) {
        await tearDownDriver()
        return false
      }
      return true
    } catch {
      await tearDownDriver()
      if (isDisposed || epoch !== sessionEpoch) return false
      // If LiveKit connect threw (e.g., quota / blocked WebSocket), retry via server probe -> P2P fallback
      if (tokenResp.provider === 'livekit' && !preferFallback) {
        return connectInternal(joinParams, true)
      }
      connectionState.value = 'error'
      error.value = 'Không thể kết nối kênh Video lúc này. Bạn vẫn chơi bài bình thường nhé!'
      return false
    }
  }

  async function switchToFallbackIfNeeded(_reason: string) {
    if (isBusy.value || !lastJoinOpts) return
    isBusy.value = true
    try {
      await tearDownDriver()
      await connectInternal(lastJoinOpts, true)
    } finally {
      isBusy.value = false
    }
  }

  // Room-level anti split-brain sync: if server flips room.callProvider to 'p2p', every connected device moves together
  watch(
    () => opts.room.value?.callProvider,
    (roomProvider) => {
      if (
        roomProvider === 'p2p' &&
        provider.value === 'livekit' &&
        isInCall.value &&
        !isBusy.value &&
        lastJoinOpts
      ) {
        fallbackNotice.value = '⚡ Kênh chính đã hết hạn mức tháng — đang tự chuyển cả phòng sang P2P dự phòng...'
        void switchToFallbackIfNeeded('room_synced_p2p')
      }
    },
  )

  async function joinCall(params: { startWithMic?: boolean; startWithCam?: boolean } = {}): Promise<boolean> {
    if (isBusy.value) return false
    isBusy.value = true
    try {
      // Avoid yielding a microtask before getUserMedia on iOS Safari when there is nothing active to tear down
      if (driver || localStream) {
        await tearDownDriver()
      }
      return await connectInternal({
        startWithMic: params.startWithMic ?? true,
        startWithCam: params.startWithCam ?? true,
        watcherOnly: false,
      })
    } finally {
      isBusy.value = false
    }
  }

  async function joinAsWatcher(): Promise<boolean> {
    if (isBusy.value) return false
    isBusy.value = true
    try {
      await tearDownDriver()
      return await connectInternal({ startWithMic: false, startWithCam: false, watcherOnly: true })
    } finally {
      isBusy.value = false
    }
  }

  async function leaveCall() {
    sessionEpoch += 1
    isBusy.value = true
    try {
      lastJoinOpts = null
      provider.value = null
      pinnedUid.value = null
      fallbackNotice.value = null
      error.value = null
      await tearDownDriver()
      connectionState.value = 'idle'
    } finally {
      isBusy.value = false
    }
  }

  async function toggleMic() {
    if (!driver || isBusy.value || isWatcher.value) return
    isBusy.value = true
    try {
      micEnabled.value = await driver.setMicEnabled(!micEnabled.value)
    } catch {
      error.value = 'Không thể thay đổi trạng thái Mic.'
    } finally {
      isBusy.value = false
    }
  }

  async function toggleCam() {
    if (!driver || isBusy.value || isWatcher.value) return
    isBusy.value = true
    try {
      camEnabled.value = await driver.setCamEnabled(!camEnabled.value)
    } catch {
      error.value = 'Không thể thay đổi trạng thái Camera.'
    } finally {
      isBusy.value = false
    }
  }

  async function switchCamera() {
    if (!driver || isBusy.value || !camEnabled.value) return
    isBusy.value = true
    try {
      facingMode.value = await driver.switchCamera()
    } finally {
      isBusy.value = false
    }
  }

  function setPinnedUid(targetUid: string | null) {
    pinnedUid.value = pinnedUid.value === targetUid ? null : targetUid
  }

  onScopeDispose(() => {
    isDisposed = true
    sessionEpoch += 1
    unregisterDuck()
    void tearDownDriver()
  })

  return {
    connectionState,
    provider,
    maxPeers,
    participants,
    activeSpeakerUid,
    pinnedUid,
    spotlightParticipant,
    micEnabled,
    camEnabled,
    facingMode,
    isInCall,
    isWatcher,
    isBusy,
    error,
    fallbackNotice,
    isInAppWarning,
    joinCall,
    joinAsWatcher,
    leaveCall,
    toggleMic,
    toggleCam,
    switchCamera,
    setPinnedUid,
  }
}
