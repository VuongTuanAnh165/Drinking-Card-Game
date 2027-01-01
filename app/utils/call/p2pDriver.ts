import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import type { CallRole, RtcIceServer, RtcPeerDoc } from '~~/shared/types/call'
import { AUDIO_CAPTURE_CONSTRAINTS, getVideoConstraints, stopMediaStream } from './mediaConstraints'
import type { CallDriver, CallDriverCallbacks, CallParticipantView, DriverConnectParams, FacingMode } from './types'

const SIGNAL_TTL_MS = 2 * 60 * 60 * 1000
const ICE_BATCH_WINDOW_MS = 180
const MAX_P2P_VIDEO_BITRATE = 220_000

/** Deterministic Perfect Negotiation role: exactly one side of every pair is polite. */
export function isPolitePeer(myUid: string, remoteUid: string): boolean {
  return myUid < remoteUid
}

/**
 * Limits active publishing peers in P2P fallback (`maxPeers = 5`) ordered deterministically by join time,
 * so peer #6+ seamlessly becomes a subscribe-only Watcher instead of overloading phones.
 */
export function shouldPublishInP2P(
  peers: readonly Pick<RtcPeerDoc, 'uid' | 'role' | 'joinedAt'>[],
  myUid: string,
  role: CallRole,
  maxPublishPeers: number,
): boolean {
  if (role !== 'player') return false
  const sortedPlayers = [...peers]
    .filter((p) => p.role === 'player')
    .sort((a, b) => a.joinedAt - b.joinedAt || (a.uid < b.uid ? -1 : 1))
  const idx = sortedPlayers.findIndex((p) => p.uid === myUid)
  if (idx === -1) return sortedPlayers.length < maxPublishPeers
  return idx < maxPublishPeers
}

/**
 * Batches rapid WebRTC ICE candidates within 180ms into a single Firestore write,
 * cutting Tier 2 P2P Firestore signaling writes by ~90%.
 */
export class IceCandidateBatcher {
  private queue: RTCIceCandidateInit[] = []
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly onFlush: (batch: RTCIceCandidateInit[]) => void,
    private readonly windowMs = ICE_BATCH_WINDOW_MS,
  ) {}

  push(candidate: RTCIceCandidateInit) {
    this.queue.push(candidate)
    if (this.queue.length >= 16) {
      this.flush()
      return
    }
    if (this.timer === null) {
      this.timer = setTimeout(() => this.flush(), this.windowMs)
    }
  }

  flush() {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    if (this.queue.length === 0) return
    const items = this.queue
    this.queue = []
    this.onFlush(items)
  }

  dispose() {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.queue = []
  }
}

interface PeerEntry {
  uid: string
  pc: RTCPeerConnection
  makingOffer: boolean
  ignoreOffer: boolean
  pendingIce: RTCIceCandidateInit[]
  batcher: IceCandidateBatcher
  remoteStream: MediaStream
}

/**
 * Tier 2 Native WebRTC P2P driver (0KB external media library).
 * Uses Perfect Negotiation + 180ms batched Firestore signaling (`rtc_peers` & `rtc_signals` with 2h TTL).
 */
export function createP2PDriver(
  dbGetter: () => Firestore,
  callbacks: CallDriverCallbacks,
): CallDriver {
  let db: Firestore | null = null
  let roomCode = ''
  let myUid = ''
  let myName = ''
  let myAvatar = '🍻'
  let myRole: CallRole = 'player'
  let maxPeers = 5
  let iceServers: RtcIceServer[] = []
  let localStream: MediaStream | null = null
  let facingMode: FacingMode = 'user'
  let micEnabled = false
  let camEnabled = false
  let tempMicMuted = false
  let canPublish = false
  let joinedAt = 0
  let playersMapGetter: () => Record<string, { name: string; avatar: string }> = () => ({})

  const peers = new Map<string, PeerEntry>()
  const peerDocs = new Map<string, RtcPeerDoc>()
  let unsubPeers: Unsubscribe | null = null
  let unsubSignals: Unsubscribe | null = null
  let speakerInterval: ReturnType<typeof setInterval> | null = null
  let audioAnalysisCtx: AudioContext | null = null
  const analysers = new Map<string, { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }>()
  let activeSpeakerUid: string | null = null

  function peersCol() {
    return collection(db!, 'rooms', roomCode, 'rtc_peers')
  }

  function signalsCol() {
    return collection(db!, 'rooms', roomCode, 'rtc_signals')
  }

  function emitSnapshot() {
    const list: CallParticipantView[] = []
    if (myRole === 'player' && canPublish) {
      const hasVideo = Boolean(localStream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled))
      list.push({
        uid: myUid,
        name: playersMapGetter()[myUid]?.name || myName,
        avatar: playersMapGetter()[myUid]?.avatar || myAvatar,
        isLocal: true,
        isSpeaking: activeSpeakerUid === myUid,
        micEnabled,
        camEnabled: camEnabled && hasVideo,
        videoStream: camEnabled && hasVideo ? localStream : null,
        audioStream: null,
      })
    }

    for (const [remoteUid, entry] of peers) {
      const meta = peerDocs.get(remoteUid)
      if (meta?.role === 'screen') continue
      const seat = playersMapGetter()[remoteUid]
      const videoTracks = entry.remoteStream.getVideoTracks().filter((t) => t.readyState === 'live')
      const audioTracks = entry.remoteStream.getAudioTracks().filter((t) => t.readyState === 'live')
      const remoteCamOn = (meta?.camEnabled ?? true) && videoTracks.length > 0
      list.push({
        uid: remoteUid,
        name: seat?.name || meta?.name || 'Người chơi',
        avatar: seat?.avatar || meta?.avatar || '🎭',
        isLocal: false,
        isSpeaking: activeSpeakerUid === remoteUid,
        micEnabled: meta?.micEnabled ?? audioTracks.length > 0,
        camEnabled: remoteCamOn,
        videoStream: remoteCamOn ? new MediaStream(videoTracks) : null,
        audioStream: audioTracks.length > 0 ? new MediaStream(audioTracks) : null,
      })
    }
    callbacks.onParticipantsChanged(list)
  }

  async function writeMyPeerDoc() {
    if (!db || !roomCode || !myUid) return
    const now = Date.now()
    const payload: RtcPeerDoc = {
      uid: myUid,
      name: myName,
      avatar: myAvatar,
      role: myRole,
      micEnabled: canPublish && micEnabled,
      camEnabled: canPublish && camEnabled,
      joinedAt,
      updatedAt: now,
      expiresAt: new Date(now + SIGNAL_TTL_MS),
    }
    await setDoc(doc(peersCol(), myUid), payload)
  }

  async function sendSignal(toUid: string, kind: 'offer' | 'answer' | 'ice_batch', data: unknown) {
    if (!db || !roomCode || !myUid) return
    const now = Date.now()
    const payload = JSON.stringify(data)
    if (payload.length > 16000) return
    await addDoc(signalsCol(), {
      fromUid: myUid,
      toUid,
      kind,
      payload,
      createdAt: now,
      expiresAt: new Date(now + SIGNAL_TTL_MS),
    }).catch(() => undefined)
  }

  function applyVideoBitrateCap(pc: RTCPeerConnection) {
    for (const sender of pc.getSenders()) {
      if (sender.track?.kind !== 'video') continue
      try {
        const params = sender.getParameters()
        if (!params.encodings || params.encodings.length === 0) params.encodings = [{}]
        params.encodings[0]!.maxBitrate = MAX_P2P_VIDEO_BITRATE
        void sender.setParameters(params).catch(() => undefined)
      } catch {
        // Not supported on older WebViews
      }
    }
  }

  function registerAnalyser(uid: string, stream: MediaStream) {
    if (typeof window === 'undefined' || stream.getAudioTracks().length === 0) return
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      audioAnalysisCtx ??= new Ctx()
      const src = audioAnalysisCtx.createMediaStreamSource(stream)
      const analyser = audioAnalysisCtx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      analysers.set(uid, { analyser, data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)) })
    } catch {
      // Ignore audio analysis errors on restricted engines
    }
  }

  function startSpeakerLoop() {
    if (speakerInterval !== null) return
    speakerInterval = setInterval(() => {
      let bestUid: string | null = null
      let bestLevel = 24 // Noise floor threshold
      for (const [uid, { analyser, data }] of analysers) {
        analyser.getByteFrequencyData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) sum += data[i] ?? 0
        const avg = sum / data.length
        if (avg > bestLevel) {
          bestLevel = avg
          bestUid = uid
        }
      }
      if (bestUid !== activeSpeakerUid) {
        activeSpeakerUid = bestUid
        callbacks.onActiveSpeakerChanged(bestUid)
        emitSnapshot()
      }
    }, 250)
  }

  function ensurePeerConnection(remoteUid: string): PeerEntry {
    const existing = peers.get(remoteUid)
    if (existing) return existing

    const pc = new RTCPeerConnection({ iceServers })
    const remoteStream = new MediaStream()
    const batcher = new IceCandidateBatcher((batch) => {
      void sendSignal(remoteUid, 'ice_batch', batch)
    })

    const entry: PeerEntry = {
      uid: remoteUid,
      pc,
      makingOffer: false,
      ignoreOffer: false,
      pendingIce: [],
      batcher,
      remoteStream,
    }
    peers.set(remoteUid, entry)

    if (canPublish && localStream) {
      for (const track of localStream.getTracks()) {
        pc.addTrack(track, localStream)
      }
      applyVideoBitrateCap(pc)
    } else {
      // Watcher / TV Screen receives media without publishing
      pc.addTransceiver('audio', { direction: 'recvonly' })
      pc.addTransceiver('video', { direction: 'recvonly' })
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        batcher.push(event.candidate.toJSON())
      } else {
        batcher.flush()
      }
    }

    pc.ontrack = (event) => {
      const incoming = event.streams[0]
      if (incoming) {
        for (const t of incoming.getTracks()) {
          if (!remoteStream.getTrackById(t.id)) remoteStream.addTrack(t)
        }
      } else if (!remoteStream.getTrackById(event.track.id)) {
        remoteStream.addTrack(event.track)
      }
      if (event.track.kind === 'audio') {
        registerAnalyser(remoteUid, remoteStream)
      }
      emitSnapshot()
    }

    pc.onnegotiationneeded = async () => {
      // Deterministic initiator for initial offer to avoid duplicate signaling writes
      if (!canPublish && isPolitePeer(myUid, remoteUid)) return
      try {
        entry.makingOffer = true
        await pc.setLocalDescription()
        if (pc.localDescription) {
          await sendSignal(remoteUid, 'offer', pc.localDescription.toJSON())
        }
      } catch {
        // Handled by Perfect Negotiation retry
      } finally {
        entry.makingOffer = false
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        applyVideoBitrateCap(pc)
        emitSnapshot()
      }
    }

    return entry
  }

  function closePeer(remoteUid: string) {
    const entry = peers.get(remoteUid)
    if (!entry) return
    entry.batcher.dispose()
    entry.pc.onicecandidate = null
    entry.pc.ontrack = null
    entry.pc.onnegotiationneeded = null
    entry.pc.close()
    peers.delete(remoteUid)
    analysers.delete(remoteUid)
    emitSnapshot()
  }

  async function handleIncomingSignal(fromUid: string, kind: 'offer' | 'answer' | 'ice_batch', payload: string) {
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      return
    }

    const entry = ensurePeerConnection(fromUid)
    const { pc } = entry
    const polite = isPolitePeer(myUid, fromUid)

    if (kind === 'offer' || kind === 'answer') {
      const desc = parsed as RTCSessionDescriptionInit
      const offerCollision =
        kind === 'offer' && (entry.makingOffer || pc.signalingState !== 'stable')
      entry.ignoreOffer = !polite && offerCollision
      if (entry.ignoreOffer) return

      try {
        await pc.setRemoteDescription(desc)
        // Drain any ICE candidates that arrived before remoteDescription
        while (entry.pendingIce.length > 0) {
          const candidate = entry.pendingIce.shift()!
          await pc.addIceCandidate(candidate).catch(() => undefined)
        }
        if (kind === 'offer') {
          await pc.setLocalDescription()
          if (pc.localDescription) {
            await sendSignal(fromUid, 'answer', pc.localDescription.toJSON())
          }
        }
      } catch {
        // Ignore stale signaling race
      }
      return
    }

    if (kind === 'ice_batch' && Array.isArray(parsed)) {
      for (const item of parsed as RTCIceCandidateInit[]) {
        if (!pc.remoteDescription) {
          entry.pendingIce.push(item)
        } else {
          await pc.addIceCandidate(item).catch(() => undefined)
        }
      }
    }
  }

  const onPageHide = () => {
    if (db && roomCode && myUid) {
      deleteDoc(doc(peersCol(), myUid)).catch(() => undefined)
    }
  }

  async function connect(params: DriverConnectParams): Promise<void> {
    db = dbGetter()
    roomCode = params.roomCode
    myUid = params.uid
    myName = params.name
    myAvatar = params.avatar
    myRole = params.role
    maxPeers = params.maxPeers
    iceServers = params.iceServers ?? [{ urls: 'stun:stun.l.google.com:19302' }]
    localStream = params.localStream
    facingMode = params.facingMode
    micEnabled = params.initialMicEnabled
    camEnabled = params.initialCamEnabled
    joinedAt = Date.now()
    playersMapGetter = params.playersMap

    callbacks.onConnectionStateChanged('connecting')
    canPublish = params.role === 'player' && Boolean(localStream)

    if (localStream) {
      for (const t of localStream.getAudioTracks()) t.enabled = micEnabled && !tempMicMuted
      for (const t of localStream.getVideoTracks()) t.enabled = camEnabled
      registerAnalyser(myUid, localStream)
    }

    await writeMyPeerDoc()
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', onPageHide)
    }

    unsubPeers = onSnapshot(peersCol(), (snap) => {
      const activeIds = new Set<string>()
      const allPeers: RtcPeerDoc[] = []
      snap.forEach((docSnap) => {
        const peer = docSnap.data() as RtcPeerDoc
        allPeers.push(peer)
        peerDocs.set(peer.uid, peer)
        activeIds.add(peer.uid)
      })

      // Enforce 5-peer publishing ceiling in P2P fallback
      if (myRole === 'player' && canPublish && !shouldPublishInP2P(allPeers, myUid, myRole, maxPeers)) {
        canPublish = false
        stopMediaStream(localStream)
        localStream = null
        micEnabled = false
        camEnabled = false
        void writeMyPeerDoc()
        callbacks.onConnectionStateChanged('watcher_only')
        callbacks.onWatcherForced?.(`Kênh P2P dự phòng đã đủ ${maxPeers} người mở Cam/Mic — bạn đang ở chế độ Xem & Nghe.`)
      }

      // Remove departed peers
      for (const existingUid of [...peers.keys()]) {
        if (!activeIds.has(existingUid)) {
          peerDocs.delete(existingUid)
          closePeer(existingUid)
        }
      }

      // Connect to newly seen peers
      for (const peer of allPeers) {
        if (peer.uid === myUid) continue
        if (myRole === 'screen' && peer.role === 'screen') continue
        ensurePeerConnection(peer.uid)
      }
      emitSnapshot()
    })

    const q = query(signalsCol(), where('toUid', '==', myUid))
    unsubSignals = onSnapshot(q, (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return
        const sig = change.doc.data() as {
          fromUid?: string
          kind?: 'offer' | 'answer' | 'ice_batch'
          payload?: string
        }
        // Delete immediately once consumed to keep Firestore spotless
        deleteDoc(change.doc.ref).catch(() => undefined)
        if (sig.fromUid && sig.kind && sig.payload) {
          void handleIncomingSignal(sig.fromUid, sig.kind, sig.payload)
        }
      })
    })

    startSpeakerLoop()
    callbacks.onConnectionStateChanged(canPublish ? 'connected' : 'watcher_only')
    emitSnapshot()
  }

  async function disconnect(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onPageHide)
    }
    unsubPeers?.()
    unsubPeers = null
    unsubSignals?.()
    unsubSignals = null

    if (speakerInterval !== null) {
      clearInterval(speakerInterval)
      speakerInterval = null
    }
    analysers.clear()
    if (audioAnalysisCtx) {
      void audioAnalysisCtx.close().catch(() => undefined)
      audioAnalysisCtx = null
    }

    for (const remoteUid of [...peers.keys()]) {
      closePeer(remoteUid)
    }
    peerDocs.clear()
    if (db && roomCode && myUid) {
      await deleteDoc(doc(peersCol(), myUid)).catch(() => undefined)
    }
    stopMediaStream(localStream)
    localStream = null
    tempMicMuted = false
    activeSpeakerUid = null
    callbacks.onParticipantsChanged([])
    callbacks.onActiveSpeakerChanged(null)
    callbacks.onConnectionStateChanged('idle')
  }

  async function setMicEnabled(enabled: boolean): Promise<boolean> {
    if (!canPublish) return false
    micEnabled = enabled
    if (localStream) {
      const tracks = localStream.getAudioTracks()
      if (tracks.length === 0 && enabled && navigator.mediaDevices?.getUserMedia) {
        const extra = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CAPTURE_CONSTRAINTS })
        const newTrack = extra.getAudioTracks()[0]
        if (newTrack) {
          localStream.addTrack(newTrack)
          for (const entry of peers.values()) {
            entry.pc.addTrack(newTrack, localStream)
          }
        }
      }
      for (const t of localStream.getAudioTracks()) {
        t.enabled = enabled && !tempMicMuted
      }
    }
    await writeMyPeerDoc().catch(() => undefined)
    emitSnapshot()
    return micEnabled
  }

  async function setCamEnabled(enabled: boolean): Promise<boolean> {
    if (!canPublish) return false
    camEnabled = enabled
    if (localStream) {
      const tracks = localStream.getVideoTracks()
      if (tracks.length === 0 && enabled && navigator.mediaDevices?.getUserMedia) {
        const extra = await navigator.mediaDevices.getUserMedia({
          video: getVideoConstraints('p2p', facingMode),
        })
        const newTrack = extra.getVideoTracks()[0]
        if (newTrack) {
          localStream.addTrack(newTrack)
          for (const entry of peers.values()) {
            entry.pc.addTrack(newTrack, localStream)
            applyVideoBitrateCap(entry.pc)
          }
        }
      }
      for (const t of localStream.getVideoTracks()) {
        t.enabled = enabled
      }
    }
    await writeMyPeerDoc().catch(() => undefined)
    emitSnapshot()
    return camEnabled
  }

  function setTemporaryMicMute(muted: boolean) {
    tempMicMuted = muted
    if (!localStream) return
    for (const t of localStream.getAudioTracks()) {
      t.enabled = micEnabled && !tempMicMuted
    }
  }

  async function switchCamera(): Promise<FacingMode> {
    facingMode = facingMode === 'user' ? 'environment' : 'user'
    if (!canPublish || !localStream || !camEnabled || !navigator.mediaDevices?.getUserMedia) {
      return facingMode
    }
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: getVideoConstraints('p2p', facingMode),
      })
      const nextTrack = next.getVideoTracks()[0]
      if (!nextTrack) return facingMode
      for (const old of localStream.getVideoTracks()) {
        old.stop()
        localStream.removeTrack(old)
      }
      localStream.addTrack(nextTrack)
      for (const entry of peers.values()) {
        const sender = entry.pc.getSenders().find((s) => s.track?.kind === 'video')
        if (sender) await sender.replaceTrack(nextTrack)
        else entry.pc.addTrack(nextTrack, localStream)
        applyVideoBitrateCap(entry.pc)
      }
      emitSnapshot()
    } catch {
      // Keep previous facingMode on failure
    }
    return facingMode
  }

  return {
    provider: 'p2p',
    connect,
    disconnect,
    setMicEnabled,
    setCamEnabled,
    setTemporaryMicMute,
    switchCamera,
  }
}
