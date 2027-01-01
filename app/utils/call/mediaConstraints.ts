import type { CallProvider } from '~~/shared/types/call'
import type { FacingMode } from './types'

export const AUDIO_CAPTURE_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

export function getVideoConstraints(provider: CallProvider, facingMode: FacingMode): MediaTrackConstraints {
  if (provider === 'p2p') {
    return {
      width: { ideal: 360, max: 480 },
      height: { ideal: 270, max: 360 },
      frameRate: { ideal: 15, max: 15 },
      facingMode,
    }
  }
  return {
    width: { ideal: 640, max: 720 },
    height: { ideal: 480, max: 540 },
    frameRate: { ideal: 20, max: 24 },
    facingMode,
  }
}

export interface LocalMediaResult {
  stream: MediaStream | null
  micGranted: boolean
  camGranted: boolean
  errorCode: 'unsupported' | 'permission_denied' | 'not_found' | 'unknown' | null
}

function mapMediaError(err: unknown): LocalMediaResult['errorCode'] {
  const name = typeof err === 'object' && err !== null && 'name' in err ? String(err.name) : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'permission_denied'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return 'not_found'
  }
  return 'unknown'
}

/**
 * Safely acquires local camera/mic stream with automatic fallback to audio-only when a webcam is absent.
 * Never throws: returns `stream: null` so caller smoothly degrades into Watcher Mode.
 */
export async function requestLocalMedia(opts: {
  wantAudio: boolean
  wantVideo: boolean
  provider: CallProvider
  facingMode: FacingMode
}): Promise<LocalMediaResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { stream: null, micGranted: false, camGranted: false, errorCode: 'unsupported' }
  }
  if (!opts.wantAudio && !opts.wantVideo) {
    return { stream: null, micGranted: false, camGranted: false, errorCode: null }
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: opts.wantAudio ? AUDIO_CAPTURE_CONSTRAINTS : false,
      video: opts.wantVideo ? getVideoConstraints(opts.provider, opts.facingMode) : false,
    })
    return {
      stream,
      micGranted: stream.getAudioTracks().length > 0,
      camGranted: stream.getVideoTracks().length > 0,
      errorCode: null,
    }
  } catch (err) {
    // If both were requested and webcam failed (e.g. desktop without cam), retry audio-only
    if (opts.wantAudio && opts.wantVideo) {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_CAPTURE_CONSTRAINTS,
          video: false,
        })
        return {
          stream: audioOnly,
          micGranted: audioOnly.getAudioTracks().length > 0,
          camGranted: false,
          errorCode: mapMediaError(err),
        }
      } catch (audioErr) {
        return { stream: null, micGranted: false, camGranted: false, errorCode: mapMediaError(audioErr) }
      }
    }
    return { stream: null, micGranted: false, camGranted: false, errorCode: mapMediaError(err) }
  }
}

/** Stops every audio and video track so mobile camera LED & OS mic indicator turn off immediately. */
export function stopMediaStream(stream: MediaStream | null | undefined) {
  if (!stream) return
  for (const track of stream.getTracks()) {
    try {
      track.stop()
    } catch {
      // Track already stopped
    }
  }
}
