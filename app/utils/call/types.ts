import type { CallConnectionState, CallProvider, CallRole, RtcIceServer } from '~~/shared/types/call'
import type { Player } from '~~/shared/types/game'

export type FacingMode = 'user' | 'environment'

export interface CallParticipantView {
  uid: string
  name: string
  avatar: string
  isLocal: boolean
  isSpeaking: boolean
  micEnabled: boolean
  camEnabled: boolean
  videoStream: MediaStream | null
  audioStream: MediaStream | null
}

export interface CallDriverCallbacks {
  onParticipantsChanged: (participants: CallParticipantView[]) => void
  onActiveSpeakerChanged: (uid: string | null) => void
  onConnectionStateChanged: (state: CallConnectionState) => void
  onProviderFailure: (reason: string) => void
  onWatcherForced?: (reason: string) => void
}

export interface DriverConnectParams {
  roomCode: string
  uid: string
  name: string
  avatar: string
  role: CallRole
  maxPeers: number
  wsUrl?: string
  token?: string
  iceServers?: RtcIceServer[]
  localStream: MediaStream | null
  initialMicEnabled: boolean
  initialCamEnabled: boolean
  facingMode: FacingMode
  playersMap: () => Record<string, Player>
}

export interface CallDriver {
  readonly provider: CallProvider
  connect: (params: DriverConnectParams) => Promise<void>
  disconnect: () => Promise<void>
  setMicEnabled: (enabled: boolean) => Promise<boolean>
  setCamEnabled: (enabled: boolean) => Promise<boolean>
  setTemporaryMicMute: (muted: boolean) => void
  switchCamera: () => Promise<FacingMode>
}
