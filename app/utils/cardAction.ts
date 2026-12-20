import type { Card, Player } from '~~/shared/types/game'

/** How a revealed card is closed out. Shared by the 1-device table and the multiplayer room. */
export type ActionMode = 'task' | 'vote' | 'picker' | 'mate' | 'rule' | 'self' | 'king' | 'bomb' | 'info'

export function getCardActionMode(card: Card | undefined): ActionMode {
  if (!card) return 'info'
  switch (card.kingsCupAction) {
    case 'self':
      return 'self'
    case 'king_cup':
      return 'king'
    case 'mate':
      return 'mate'
    case 'new_rule':
      return 'rule'
    case 'question_master':
      return 'info'
    case 'everyone':
    case 'guys':
    case 'girls':
    case 'pick_one':
      return 'picker'
  }
  if (card.type === 'time_bomb') return 'bomb'
  if (card.type === 'group' || card.type === 'duel') return 'picker'
  if (card.functionEffect === 'soulmate') return 'mate'
  if (card.type === 'function' || card.type === 'global_rule') return 'info'
  return card.requiresVote ? 'vote' : 'task'
}

export function getPrimaryActionLabel(mode: ActionMode, isKingExplosion: boolean): string {
  switch (mode) {
    case 'task':
      return '✓ Hoàn thành kèo'
    case 'vote':
      return '🗳️ Cả bàn chấm điểm'
    case 'picker':
      return '👉 Chốt người chịu phạt'
    case 'mate':
      return '🔗 Chọn Cạ cứng'
    case 'rule':
      return '👑 Đặt Luật Vua'
    case 'self':
      return '🍻 Nhận phạt & qua lượt'
    case 'king':
      return isKingExplosion ? '💥 Uống cạn Cốc Vua!' : '🏆 Rót thêm vào Cốc Vua'
    case 'bomb':
      return '💣 Bom nổ ở tay ai?'
    default:
      return 'Đã rõ — Qua lượt ➜'
  }
}

export interface PickerSetup {
  singleSelect: boolean
  preselectedUids: string[]
  title: string
  description: string
}

/** GroupPenaltyPicker presets for the current card, or for the exploded Time Bomb. */
export function getPickerSetup(card: Card | undefined, activePlayers: readonly Player[], isBomb: boolean): PickerSetup {
  if (isBomb) {
    return {
      singleSelect: true,
      preselectedUids: [],
      title: '💣 Bom nổ ở tay ai?',
      description: 'Người đang cầm máy lúc bom nổ phải chịu phạt.',
    }
  }
  const action = card?.kingsCupAction
  const ids = (players: readonly Player[]) => players.map((p) => p.id)
  switch (action) {
    case 'everyone':
      return {
        singleSelect: false,
        preselectedUids: ids(activePlayers),
        title: '🌊 Thác Đổ — cả bàn cùng uống',
        description: 'Đã chọn sẵn cả bàn. Bỏ chọn ai được miễn rồi chốt.',
      }
    case 'guys':
    case 'girls':
      return {
        singleSelect: false,
        preselectedUids: ids(activePlayers.filter((p) => p.gender === (action === 'guys' ? 'male' : 'female'))),
        title: action === 'guys' ? '🧔 Anh Em chịu phạt' : '👩 Chị Em chịu phạt',
        description: 'Đã tự chọn theo giới tính. Chạm để thêm/bớt nếu cần.',
      }
    default:
      return {
        singleSelect: card?.type === 'duel' || action === 'pick_one',
        preselectedUids: [],
        title: '',
        description: '',
      }
  }
}
