import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IceCandidateBatcher, isPolitePeer, shouldPublishInP2P } from '~/utils/call/p2pDriver'
import { stopMediaStream } from '~/utils/call/mediaConstraints'
import { resolveSpotlightParticipant } from '~/composables/useVideoCall'
import type { CallParticipantView } from '~/utils/call/types'

function makeParticipant(uid: string, overrides: Partial<CallParticipantView> = {}): CallParticipantView {
  return {
    uid,
    name: uid,
    avatar: '🍻',
    isLocal: false,
    isSpeaking: false,
    micEnabled: true,
    camEnabled: true,
    videoStream: null,
    audioStream: null,
    ...overrides,
  }
}

describe('P2P Perfect Negotiation & 5-peer cap', () => {
  it('isPolitePeer đối xứng tuyệt đối cho mọi cặp UID khác nhau', () => {
    expect(isPolitePeer('alice', 'bob')).toBe(true)
    expect(isPolitePeer('bob', 'alice')).toBe(false)
    expect(isPolitePeer('uid-100', 'uid-200')).not.toBe(isPolitePeer('uid-200', 'uid-100'))
  })

  it('shouldPublishInP2P chỉ cho tối đa 5 player đầu tiên phát, người thứ 6 và TV thành Watcher', () => {
    const peers = [
      { uid: 'u1', role: 'player' as const, joinedAt: 10 },
      { uid: 'u2', role: 'player' as const, joinedAt: 20 },
      { uid: 'u3', role: 'player' as const, joinedAt: 30 },
      { uid: 'u4', role: 'player' as const, joinedAt: 40 },
      { uid: 'u5', role: 'player' as const, joinedAt: 50 },
      { uid: 'u6', role: 'player' as const, joinedAt: 60 },
      { uid: 'tv', role: 'screen' as const, joinedAt: 15 },
    ]
    expect(shouldPublishInP2P(peers, 'u1', 'player', 5)).toBe(true)
    expect(shouldPublishInP2P(peers, 'u5', 'player', 5)).toBe(true)
    expect(shouldPublishInP2P(peers, 'u6', 'player', 5)).toBe(false)
    expect(shouldPublishInP2P(peers, 'tv', 'screen', 5)).toBe(false)
  })
})

describe('IceCandidateBatcher (giảm ~90% Firestore writes)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('gom 10 ICE candidates liên tiếp trong 180ms thành duy nhất 1 lần flush', () => {
    const flushed: RTCIceCandidateInit[][] = []
    const batcher = new IceCandidateBatcher((batch) => flushed.push(batch), 180)

    for (let i = 0; i < 10; i++) {
      batcher.push({ candidate: `candidate:${i}`, sdpMid: '0', sdpMLineIndex: 0 })
    }
    expect(flushed).toHaveLength(0)

    vi.advanceTimersByTime(180)
    expect(flushed).toHaveLength(1)
    expect(flushed[0]).toHaveLength(10)
    batcher.dispose()
  })
})

describe('resolveSpotlightParticipant & stopMediaStream', () => {
  it('ưu tiên đúng thứ tự: pinnedUid > currentTurnUid > activeSpeakerUid > remote có cam', () => {
    const list = [
      makeParticipant('me', { isLocal: true }),
      makeParticipant('p2', { camEnabled: false }),
      makeParticipant('p3', { isSpeaking: true, camEnabled: true }),
      makeParticipant('p4', { camEnabled: true }),
    ]

    expect(
      resolveSpotlightParticipant(list, { pinnedUid: 'p2', currentTurnUid: 'p4', activeSpeakerUid: 'p3' })?.uid,
    ).toBe('p2')
    expect(
      resolveSpotlightParticipant(list, { pinnedUid: null, currentTurnUid: 'p4', activeSpeakerUid: 'p3' })?.uid,
    ).toBe('p4')
    expect(
      resolveSpotlightParticipant(list, { pinnedUid: null, currentTurnUid: 'missing', activeSpeakerUid: 'p3' })?.uid,
    ).toBe('p3')
    expect(
      resolveSpotlightParticipant(list, { pinnedUid: null, currentTurnUid: null, activeSpeakerUid: null })?.uid,
    ).toBe('p3')
  })

  it('stopMediaStream dừng toàn bộ audio/video tracks để tắt đèn camera sạch sẽ', () => {
    const stopA = vi.fn()
    const stopV = vi.fn()
    const fakeStream = {
      getTracks: () => [{ stop: stopA }, { stop: stopV }],
    } as unknown as MediaStream

    stopMediaStream(fakeStream)
    expect(stopA).toHaveBeenCalledTimes(1)
    expect(stopV).toHaveBeenCalledTimes(1)
  })
})
