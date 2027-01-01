import type { Card, Player } from '~~/shared/types/game'

/** Sent when the host only relies on mood chips and tips, without typing a story. */
export const DEFAULT_SCENARIO_BRIEF = 'Khuấy động bàn tiệc theo đúng tâm trạng, mối quan hệ và mật báo của từng người.'

/** Exactly the fields the AI API accepts (its schema is strict). */
export function toAiPlayers(players: readonly Player[]) {
  return players.slice(0, 16).map(({ name, gender, isNonAlcohol, personaTags, secretNote }) => ({
    name,
    isNonAlcohol,
    ...(gender ? { gender } : {}),
    ...(personaTags?.length ? { personaTags } : {}),
    ...(secretNote ? { secretNote } : {}),
  }))
}

/** Cards per act, for a spoiler-free summary. */
export function countActs(cards: readonly Card[]): [number, number, number] {
  const count = (act: 1 | 2 | 3) => cards.filter((c) => c.intensity === act).length
  return [count(1), count(2), count(3)]
}
