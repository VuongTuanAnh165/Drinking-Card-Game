import type { CallProvider } from '~~/shared/types/call'
import type { FacingMode } from './types'

export const AUDIO_CAPTURE_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

/**
 * Uses `ideal` constraints ONLY (no hard `max`/`exact` caps).
 * iOS Safari cameras (30/60fps hardware sensors) and 720p-only desktop webcams throw OverconstrainedError
 * when given hard `max` ceilings like `frameRate: { max: 24 }` or `height: { max: 540 }`.
 * Bandwidth/FPS ceilings are enforced safely at the WebRTC encoder layer (`maxBitrate` / `maxFramerate`).
 */
export function getVideoConstraints(provider: CallProvider, facingMode: FacingMode): MediaTrackConstraints {
  if (provider === 'p2p') {
    return {
      width: { ideal: 360 },
      height: { ideal: 270 },
      frameRate: { ideal: 15 },
      facingMode: { ideal: facingMode },
    }
  }
  return {
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 20 },
    facingMode: { ideal: facingMode },
  }
}

export type LocalMediaErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'device_busy'
  | 'not_found'
  | 'unknown'

export interface LocalMediaResult {
  stream: MediaStream | null
  micGranted: boolean
  camGranted: boolean
  errorCode: LocalMediaErrorCode | null
  rawErrorName?: string
}

function getErrorName(err: unknown): string {
  return typeof err === 'object' && err !== null && 'name' in err ? String(err.name) : ''
}

function mapMediaError(err: unknown): LocalMediaErrorCode {
  const name = getErrorName(err)
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'permission_denied'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return 'device_busy'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return 'not_found'
  }
  return 'unknown'
}

/**
 * Safely acquires local camera/mic stream with progressive fallbacks:
 * 1) Ideal constraints -> 2) Relaxed boolean constraints -> 3) Audio-only (no webcam PC) -> 4) Video-only (no mic PC).
 * Never throws: returns `stream: null` so caller smoothly degrades into Watcher Mode.
 */
export async function requestLocalMedia(opts: {
  wantAudio: boolean
  wantVideo: boolean
  provider?: CallProvider
  facingMode: FacingMode
}): Promise<LocalMediaResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { stream: null, micGranted: false, camGranted: false, errorCode: 'unsupported' }
  }
  if (!opts.wantAudio && !opts.wantVideo) {
    return { stream: null, micGranted: false, camGranted: false, errorCode: null }
  }

  const gum = (constraints: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(constraints)
  const provider = opts.provider ?? 'livekit'

  let firstErr: unknown = null
  try {
    const stream = await gum({
      audio: opts.wantAudio ? AUDIO_CAPTURE_CONSTRAINTS : false,
      video: opts.wantVideo ? getVideoConstraints(provider, opts.facingMode) : false,
    })
    return {
      stream,
      micGranted: stream.getAudioTracks().length > 0,
      camGranted: stream.getVideoTracks().length > 0,
      errorCode: null,
    }
  } catch (err) {
    firstErr = err
    const mapped = mapMediaError(err)
    // User explicitly denied permission or Permissions-Policy blocked it: retrying cannot succeed
    if (mapped === 'permission_denied') {
      return {
        stream: null,
        micGranted: false,
        camGranted: false,
        errorCode: 'permission_denied',
        rawErrorName: getErrorName(err),
      }
    }
  }

  // Step 2: Retry with completely relaxed boolean constraints (rescues quirky iOS/webcam drivers)
  try {
    const relaxed = await gum({ audio: opts.wantAudio, video: opts.wantVideo })
    return {
      stream: relaxed,
      micGranted: relaxed.getAudioTracks().length > 0,
      camGranted: relaxed.getVideoTracks().length > 0,
      errorCode: null,
    }
  } catch (relaxedErr) {
    const mapped = mapMediaError(relaxedErr)
    if (mapped === 'permission_denied') {
      return {
        stream: null,
        micGranted: false,
        camGranted: false,
        errorCode: 'permission_denied',
        rawErrorName: getErrorName(relaxedErr),
      }
    }
  }

  // Step 3 & 4: When both were requested, fall back cleanly to audio-only (no webcam) or video-only (no mic)
  if (opts.wantAudio && opts.wantVideo) {
    try {
      const audioOnly = await gum({ audio: true, video: false })
      return {
        stream: audioOnly,
        micGranted: audioOnly.getAudioTracks().length > 0,
        camGranted: false,
        errorCode: mapMediaError(firstErr),
        rawErrorName: getErrorName(firstErr),
      }
    } catch {
      // No mic either — try video-only before giving up
      try {
        const videoOnly = await gum({ audio: false, video: true })
        return {
          stream: videoOnly,
          micGranted: false,
          camGranted: videoOnly.getVideoTracks().length > 0,
          errorCode: mapMediaError(firstErr),
          rawErrorName: getErrorName(firstErr),
        }
      } catch (finalErr) {
        return {
          stream: null,
          micGranted: false,
          camGranted: false,
          errorCode: mapMediaError(finalErr),
          rawErrorName: getErrorName(finalErr),
        }
      }
    }
  }

  return {
    stream: null,
    micGranted: false,
    camGranted: false,
    errorCode: mapMediaError(firstErr),
    rawErrorName: getErrorName(firstErr),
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
