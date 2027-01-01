export type CallProvider = 'livekit' | 'p2p'
export type CallRole = 'player' | 'screen'
export type CallConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'watcher_only'
  | 'error'

export interface RtcIceServer {
  urls: string | string[]
  username?: string
  credential?: string
}

export interface CallTokenResponse {
  provider: CallProvider
  maxPeers: number
  wsUrl?: string
  token?: string
  iceServers?: RtcIceServer[]
  fallbackReason?: string | null
}

export interface RtcPeerDoc {
  uid: string
  name: string
  avatar: string
  role: CallRole
  micEnabled: boolean
  camEnabled: boolean
  joinedAt: number
  updatedAt: number
  expiresAt: Date
}

export interface RtcSignalDoc {
  fromUid: string
  toUid: string
  kind: 'offer' | 'answer' | 'ice_batch'
  payload: string
  createdAt: number
  expiresAt: Date
}
