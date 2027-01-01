import type { AudioCaptureOptions, Participant, RemoteParticipant, Room, VideoCaptureOptions } from 'livekit-client'
import type { CallDriver, CallDriverCallbacks, CallParticipantView, DriverConnectParams, FacingMode } from './types'

const LK_AUDIO_OPTS: AudioCaptureOptions = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

function lkVideoOpts(facingMode: FacingMode): VideoCaptureOptions {
  return {
    facingMode,
    resolution: { width: 640, height: 480, frameRate: 20 },
  }
}

/**
 * Tier 1 LiveKit SFU driver.
 * `livekit-client` is dynamically imported ONLY inside `connect()` so 1-device offline play
 * and non-video rooms never download a single byte of the WebRTC SFU SDK.
 */
export function createLiveKitDriver(callbacks: CallDriverCallbacks): CallDriver {
  let room: Room | null = null
  let facingMode: FacingMode = 'user'
  let localName = 'Bạn'
  let localAvatar = '🍻'
  let playersMapGetter: () => Record<string, { name: string; avatar: string }> = () => ({})
  let intentionalDisconnect = false
  let tempMicMuted = false
  let desiredMicEnabled = false
  let speakingUids = new Set<string>()
  let lkTrackSource: typeof import('livekit-client').Track.Source | null = null

  function trackStreamOf(participant: Participant, source: 'camera' | 'microphone'): MediaStream | null {
    if (!lkTrackSource) return null
    const pub = participant.getTrackPublication(
      source === 'camera' ? lkTrackSource.Camera : lkTrackSource.Microphone,
    )
    const mediaTrack = pub?.track?.mediaStreamTrack
    if (!pub || pub.isMuted || !mediaTrack) return null
    return new MediaStream([mediaTrack])
  }

  function toView(participant: Participant, isLocal: boolean): CallParticipantView {
    const uid = participant.identity
    const seat = playersMapGetter()[uid]
    const videoStream = trackStreamOf(participant, 'camera')
    const audioStream = isLocal ? null : trackStreamOf(participant, 'microphone')
    return {
      uid,
      name: seat?.name || participant.name || (isLocal ? localName : 'Người chơi'),
      avatar: seat?.avatar || (isLocal ? localAvatar : '🎭'),
      isLocal,
      isSpeaking: speakingUids.has(uid),
      micEnabled: participant.isMicrophoneEnabled,
      camEnabled: participant.isCameraEnabled && Boolean(videoStream),
      videoStream,
      audioStream,
    }
  }

  function emitSnapshot() {
    if (!room) return
    const list: CallParticipantView[] = []
    if (room.localParticipant.permissions?.canPublish) {
      list.push(toView(room.localParticipant, true))
    }
    const remotes: RemoteParticipant[] = Array.from(room.remoteParticipants.values())
    for (const remote of remotes) {
      // Skip non-publishing spectators like TV screens from participant video grid
      if (remote.identity.startsWith('screen:') || (!remote.permissions?.canPublish && remote.trackPublications.size === 0)) {
        continue
      }
      list.push(toView(remote, false))
    }
    callbacks.onParticipantsChanged(list)
  }

  function applyEffectiveMicTrackState() {
    if (!room || !lkTrackSource) return
    const pub = room.localParticipant.getTrackPublication(lkTrackSource.Microphone)
    const track = pub?.track?.mediaStreamTrack
    if (track) {
      track.enabled = desiredMicEnabled && !tempMicMuted
    }
  }

  async function connect(params: DriverConnectParams): Promise<void> {
    if (!params.wsUrl || !params.token) {
      throw new Error('Thiếu thông tin kết nối LiveKit.')
    }
    intentionalDisconnect = false
    facingMode = params.facingMode
    localName = params.name
    localAvatar = params.avatar
    playersMapGetter = params.playersMap
    desiredMicEnabled = params.initialMicEnabled

    callbacks.onConnectionStateChanged('connecting')
    const lk = await import('livekit-client')
    lkTrackSource = lk.Track.Source

    const lkRoom = new lk.Room({
      adaptiveStream: true,
      dynacast: true,
      audioCaptureDefaults: LK_AUDIO_OPTS,
      videoCaptureDefaults: lkVideoOpts(facingMode),
      publishDefaults: {
        simulcast: true,
        videoEncoding: { maxBitrate: 320_000, maxFramerate: 20 },
      },
    })
    room = lkRoom

    const refresh = () => emitSnapshot()
    lkRoom
      .on(lk.RoomEvent.ParticipantConnected, refresh)
      .on(lk.RoomEvent.ParticipantDisconnected, refresh)
      .on(lk.RoomEvent.TrackSubscribed, refresh)
      .on(lk.RoomEvent.TrackUnsubscribed, refresh)
      .on(lk.RoomEvent.TrackMuted, refresh)
      .on(lk.RoomEvent.TrackUnmuted, refresh)
      .on(lk.RoomEvent.LocalTrackPublished, refresh)
      .on(lk.RoomEvent.LocalTrackUnpublished, refresh)
      .on(lk.RoomEvent.ActiveSpeakersChanged, (speakers) => {
        speakingUids = new Set(speakers.map((s) => s.identity))
        callbacks.onActiveSpeakerChanged(speakers[0]?.identity ?? null)
        emitSnapshot()
      })
      .on(lk.RoomEvent.Reconnecting, () => callbacks.onConnectionStateChanged('reconnecting'))
      .on(lk.RoomEvent.Reconnected, () => {
        callbacks.onConnectionStateChanged(params.role === 'screen' ? 'watcher_only' : 'connected')
        emitSnapshot()
      })
      .on(lk.RoomEvent.Disconnected, (reason) => {
        if (intentionalDisconnect) return
        const reasonStr = String(reason ?? 'disconnected')
        callbacks.onProviderFailure(`livekit_disconnected_${reasonStr}`)
      })

    try {
      await lkRoom.connect(params.wsUrl, params.token)
    } catch (err) {
      room = null
      throw err
    }

    // Publish tracks if player role (screen role is subscribe-only)
    if (params.role === 'player') {
      if (params.localStream) {
        const audioTrack = params.localStream.getAudioTracks()[0]
        const videoTrack = params.localStream.getVideoTracks()[0]
        if (audioTrack) {
          audioTrack.enabled = params.initialMicEnabled && !tempMicMuted
          await lkRoom.localParticipant.publishTrack(audioTrack, { source: lk.Track.Source.Microphone })
          if (!params.initialMicEnabled) {
            await lkRoom.localParticipant.setMicrophoneEnabled(false)
          }
        }
        if (videoTrack) {
          videoTrack.enabled = params.initialCamEnabled
          await lkRoom.localParticipant.publishTrack(videoTrack, {
            source: lk.Track.Source.Camera,
            simulcast: true,
            videoEncoding: { maxBitrate: 320_000, maxFramerate: 20 },
          })
          if (!params.initialCamEnabled) {
            await lkRoom.localParticipant.setCameraEnabled(false)
          }
        }
      }
      callbacks.onConnectionStateChanged(params.localStream ? 'connected' : 'watcher_only')
    } else {
      callbacks.onConnectionStateChanged('watcher_only')
    }

    emitSnapshot()
  }

  async function disconnect(): Promise<void> {
    intentionalDisconnect = true
    speakingUids = new Set()
    tempMicMuted = false
    const current = room
    room = null
    if (current) {
      await current.disconnect(true)
    }
    callbacks.onParticipantsChanged([])
    callbacks.onActiveSpeakerChanged(null)
    callbacks.onConnectionStateChanged('idle')
  }

  async function setMicEnabled(enabled: boolean): Promise<boolean> {
    if (!room) return false
    desiredMicEnabled = enabled
    await room.localParticipant.setMicrophoneEnabled(enabled, LK_AUDIO_OPTS)
    applyEffectiveMicTrackState()
    emitSnapshot()
    return room.localParticipant.isMicrophoneEnabled
  }

  async function setCamEnabled(enabled: boolean): Promise<boolean> {
    if (!room) return false
    try {
      await room.localParticipant.setCameraEnabled(enabled, enabled ? lkVideoOpts(facingMode) : undefined)
    } catch {
      if (!enabled) throw new Error('Không thể tắt Camera.')
      await room.localParticipant.setCameraEnabled(true)
    }
    emitSnapshot()
    return room.localParticipant.isCameraEnabled
  }

  function setTemporaryMicMute(muted: boolean) {
    tempMicMuted = muted
    applyEffectiveMicTrackState()
  }

  async function switchCamera(): Promise<FacingMode> {
    facingMode = facingMode === 'user' ? 'environment' : 'user'
    if (room && lkTrackSource && room.localParticipant.isCameraEnabled) {
      const pub = room.localParticipant.getTrackPublication(lkTrackSource.Camera)
      const videoTrack = pub?.videoTrack
      if (videoTrack && 'restartTrack' in videoTrack) {
        await videoTrack.restartTrack(lkVideoOpts(facingMode))
      } else {
        await room.localParticipant.setCameraEnabled(false)
        await room.localParticipant.setCameraEnabled(true, lkVideoOpts(facingMode))
      }
      emitSnapshot()
    }
    return facingMode
  }

  return {
    provider: 'livekit',
    connect,
    disconnect,
    setMicEnabled,
    setCamEnabled,
    setTemporaryMicMute,
    switchCamera,
  }
}
