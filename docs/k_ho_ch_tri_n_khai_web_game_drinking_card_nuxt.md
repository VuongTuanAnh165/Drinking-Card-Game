# Master Implementation Plan: Web Game Drinking Card (Nuxt 4 + Vercel)

## 1. Đề xuất Tên Thương Hiệu & Tầm nhìn Sản phẩm

### 1.1. Đề xuất Tên Game (Tiếng Việt, ngắn gọn, dễ nhớ, bắt trend)
Bạn có thể chọn 1 trong 4 cái tên sau (mình tạm dùng **LẬT KÈO** làm tên đại diện trong bản thiết kế):
1. **LẬT KÈO** *(Khuyên dùng)* — Ngắn, cực chất, mang 2 nghĩa: vừa là hành động lật lá bài, vừa là tình huống "lật kèo" kịch tính trên bàn tiệc.
2. **ZÔ! DECK** — Hiện đại, nghe phát biết ngay game bài tiệc tùng.
3. **SAY HAY KHAI** — Đánh thẳng vào tâm lý Truth or Drink, cực hợp hội bạn thân & cặp đôi.
4. **CẠN!** — Tối giản, mạnh mẽ, dễ làm logo và nhận diện thương hiệu.

### 1.2. Định vị & Triết lý Thiết kế
* **Zero-Friction (Không cần đăng nhập):** Vào web là chơi ngay trong 5 giây. Tự động lưu Tên, Avatar, Lịch sử bài đã chơi và Bộ bài tự tạo (Custom Deck) vào `localStorage` (kết hợp UUID định danh phiên để hỗ trợ Reconnect phòng Multiplayer).
* **3 Chế độ Hiển thị Đồng nhất:**
  1. **Chơi 1 máy (Pass & Play):** Chuyền tay hoặc đặt giữa bàn.
  2. **Chơi nhiều máy (Multiplayer Realtime):** Mỗi người dùng điện thoại riêng đồng bộ tức thì qua Firebase Firestore.
  3. **Màn hình chung (TV / Tabletop / Livestream View):** Giao diện 16:9 chuẩn Game Show để chiếu lên Laptop/TV giữa bàn hoặc đưa lên OBS/TikTok/YouTube.
* **Ngôn ngữ:** 100% Tiếng Việt tự nhiên, dí dỏm, sát văn hóa tiệc tùng Việt Nam.

---

## 2. Tech Stack & Hạ tầng Free-Tier Fortress (Nuxt 4 + Vercel)

* **Framework:** **Nuxt 4** (`compatibilityVersion: 4`, Vue 3.5+, TypeScript Strict, Nitro preset `vercel`).
* **UI & Styling:** **Tailwind CSS v4** + **Nuxt UI v3** (tối ưu Dark Mode & vùng chạm ngón cái).
* **State & Persistence:** **Pinia** + `pinia-plugin-persistedstate`.
* **Animation & Physics (Chuẩn 60fps):**
  * **GSAP:** Lật bài 3D (`rotateY`), xào bài, rung màn hình (`screen shake`), hiệu ứng đồng hồ nhịp tim.
  * **@vueuse/gesture:** Kéo/vuốt lá bài mượt mà theo ngón tay (velocity, tilt, spring-back).
  * **canvas-confetti:** Pháo giấy giới hạn số hạt tối ưu cho GPU mobile.
* **Âm thanh & Rung:** **Howler.js** (Audio Sprite nén `< 300KB`) + Web Vibration API + **Screen Wake Lock API** (chống tắt màn hình).
* **Realtime Database:** **Firebase Firestore** (Client SDK) + **Firebase Admin SDK** (Server Nitro API).
* **AI Engine (Chuỗi 4 tầng bất tử):** `Gemini` (ưu tiên model Flash nhanh/rộng hạn mức hoặc model cấu hình) → `Groq` (Llama 3.3 70B siêu tốc `< 1s`) → `OpenRouter` (model free) → **Kho dự phòng tĩnh** (không bao giờ lỗi ván chơi).
* **Bảo mật & Đo lường:** **Cloudflare Turnstile** (chống bot) + **Google Analytics 4 (`nuxt-gtag`)**.

### Bảng Bảo vệ Hạn mức Miễn phí (Free Tier Safe 100%)
| Dịch vụ | Cách sử dụng tối ưu | Cơ chế chống vượt Quota |
| :--- | :--- | :--- |
| **Static Data (TS/JSON)** | 300+ lá bài gốc, luật King's Cup, hình phạt không cồn. | **0 chi phí DB**, chơi 1 máy 100% offline/PWA. |
| **Firebase Firestore** | Đồng bộ phòng Multiplayer & TV Screen. | **1 Document / 1 Phòng**. Dùng `deckSeed` để các máy tự xào bài giống nhau thay vì lưu mảng bài lên DB. Bật **Firestore TTL Policy** tự xóa phòng sau 6 giờ. |
| **AI (Gemini/Groq/OpenRouter)** | Sinh bài đầu ván (10-12 lá), nút *AI Chế Kèo Nóng*, và *Custom Deck Studio*. | Bắt buộc qua **Cloudflare Turnstile**. Rate Limit bằng **Signed Cookie** (VD: tối đa 5 lượt gọi AI/ngày/thiết bị + Cooldown 60s cho nút chế kèo giữa ván). |
| **Vercel Serverless** | Hosting SSR/SPA & Nitro API routes. | Không giữ state trong RAM; mọi API AI/Create Room đều nhẹ và có timeout rõ ràng (`8s`). |

---

## 3. Hệ thống Kịch bản & Cơ chế Gameplay Hoàn Hảo

### 3.1. Cơ chế "Không Uống Cồn" 2 Tầng (Thực tế & Linh hoạt)
* **Tầng 1 — Luật chung của Phòng (Room Default):** Khi tạo bàn, Host chọn đồ uống/hình phạt mặc định cho cả nhóm:
  * `🍻 Có cồn` (Nhấp môi 25% / Nửa ly 50% / Cạn ly 100%).
  * `🧋 Không cồn` (Nước ngọt, trà sữa, nước lọc, nước chanh).
  * `🏋️ Thử thách vận động / Troll` (Hít đất, squat, hát chay 1 câu, làm mặt xấu).
* **Tầng 2 — Tùy chỉnh từng Cá nhân (Player Override):** Ngay trong danh sách người chơi, bất kỳ ai cũng có thể gạt nút **"Tôi không uống cồn"** và chọn/gõ nhanh hình phạt riêng (VD: *"Uống nước lọc"* hoặc *"Hít đất 5 cái"*).
* **Hiển thị thông minh:** Khi tới lượt người đó bị phạt, giao diện lá bài tự động thay chữ *"Uống 50%"* thành *"Uống 1 ngụm nước lọc"* (hoặc hình phạt họ đã chọn), kèm icon `🥤` thay vì `🍻`, trong khi các thành viên khác vẫn chơi có cồn bình thường.

### 3.2. Phân cấp Kịch bản (Tiếng Việt chuẩn gu) & Định chuẩn 18+
1. **Làm quen (Chill):** Vui vẻ, phá băng, phù hợp đồng nghiệp, nhóm mới quen.
2. **Hội bạn thân (Lầy lội):** Bóc phốt, nhắn tin troll, thử thách khó đỡ, đấu trí.
3. **Cặp đôi (Lãng mạn & Sâu sắc):** Rung động, thấu hiểu, bí mật dễ thương, skinship nhẹ nhàng (nhìn vào mắt 15s, nắm tay, khen thật lòng, kể lần ghen nhất).
4. **18+ (Táo bạo tinh tế — Spicy):** Có hộp thoại xác nhận trước khi bật. Khai thác chuyện tình trường, gu người yêu, bí mật "đỏ mặt", skinship lịch sự có chừng mực (hôn má/trán/tay, thì thầm vào tai). **Tuyệt đối không thô tục, không nội dung tình dục.** Cài cứng bộ lọc an toàn trong System Prompt của AI.

### 3.3. Động cơ Kịch tính (Pacing Engine + Dynamic Variables)
* **Đường cong kịch tính 3 giai đoạn:** Thuật toán tự chia bộ bài theo `intensity`: *20% Khởi động (Lv1)* → *50% Tăng nhiệt (Lv2)* → *30% Bùng nổ (Lv3)*.
* **Điền tên động (Dynamic Variables):** Nội dung thẻ hỗ trợ `{player}`, `{randomPlayer}`, `{nextPlayer}`, `{oppositeGender}` (nếu người chơi có chọn giới tính). Ví dụ: *"Nhìn thẳng vào mắt **{randomPlayer}** 10 giây không cười — ai cười trước chịu phạt!"*.
* **Chống lặp bài giữa các buổi tụ tập:** Lưu ID các thẻ đã rút vào `localStorage` để lần sau chơi không bị gặp lại ngay các lá cũ (có nút "Làm mới lịch sử bài").
* **6 Loại Thẻ Bài:** `TRUTH` (Thật), `DARE` (Thách), `FUNCTION` (Miễn tử, Đảo chiều, Cạ cứng), `GLOBAL_RULE` (Luật ngầm kéo dài 3–5 lượt, ghim trên **Active Rules Bar** đầu màn hình), `GROUP` (Cả bàn), `DUEL / TIME_BOMB` (Đấu tay đôi / Bom hẹn giờ).

### 3.4. Luồng Chơi 1 Máy (Pass & Play)
* **Nhập tên nhanh:** Nhập tên + chọn Avatar + tùy chọn Giới tính + gạt nút *Không uống cồn*. Tự lưu danh sách nhóm quen để lần sau bấm chọn lại trong 1 giây.
* **Màn hình chờ chuyền máy (Turn Interstitial):** Giữa mỗi lượt, khóa màn hình bài cũ và hiện lớn: **"Đến lượt [Tên] — Chuyền máy cho [Tên] và chạm để rút bài"** (tránh bấm nhầm/lộ bài).
* **Quản lý người chơi giữa ván (Drawer góc màn hình):**
  * **Thêm người đến muộn** ngay lập tức.
  * **Tạm nghỉ (AFK):** Tạm bỏ qua lượt khi đi vệ sinh/nghe điện thoại.
  * **Đầu hàng / Rời bàn:** Xóa khỏi vòng quay, tự đẩy lượt nếu đang đúng lượt họ, tự gỡ các hiệu ứng liên kết (*Cạ cứng*), vẫn giữ lịch sử trong Bảng tổng kết cuối ván với danh hiệu troll (*"Rút lui chiến thuật"*). Còn dưới 2 người → tự chuyển sang Tổng kết.

### 3.5. Luồng Chơi Nhiều Máy (Multiplayer Realtime)
* **Vào phòng:** Host tạo phòng → nhận **Mã 6 ký tự + QR Code**. Mọi người quét QR, nhập tên/avatar/chế độ không cồn và vào sảnh chờ.
* **Báo lượt đa thiết bị:** Máy người tới lượt sáng viền + rung + hiện **"LƯỢT CỦA BẠN!"** để tự tay vuốt lật bài. Máy những người còn lại hiện *"Đang chờ [Tên] rút bài..."* và **đồng bộ lật bài 3D cùng lúc** khi người kia vuốt.
* **Cơ chế Xác nhận "Đạt hay Phạt" (Vote 8 giây + Hòa là Uống):**
  * Chỉ bật Vote cho các lá *Thật / Thách* cần kiểm chứng (các lá tự động đi thẳng sang lượt kế để giữ nhịp nhanh).
  * Người chơi bấm **"Xong rồi, chấm điểm!"** → Máy mọi người bật 2 nút lớn **✅ Duyệt** / **🍻 Phạt** trong **8 giây**.
  * Hết 8 giây tự chốt theo số người đã bấm; **nếu hòa phiếu → tính là Phạt**. Hiển thị công khai ai vừa bấm "Phạt" để cả bàn trêu nhau. Host luôn có nút **Chốt nhanh** nếu cả bàn đã đồng thuận miệng.
* **3 Lớp chống vỡ trận (Edge Cases):**
  1. *Chủ động rời phòng:* Thông báo toàn bàn, gỡ hiệu ứng liên kết, tự đẩy lượt.
  2. *Rớt mạng / Tắt màn hình:* Firebase Presence đánh dấu *"Mất kết nối"*; mở lại web tự động **Reconnect** đúng vị trí cũ.
  3. *AFK & Rớt Host:* Host có nút **"Bỏ qua lượt / Mời rời bàn"**. Nếu Host thoát/mất mạng lâu → tự động **Chuyển quyền Host (Host Migration)** cho người vào phòng sớm thứ 2.

### 3.6. Đồng hồ Đếm ngược (Timer Chủ động)
* Các thẻ tính giờ có nút **"Bắt đầu bấm giờ (VD: 10s)"** (không tự chạy khi chưa kịp đọc đề).
* **Hiệu ứng 3 giây cuối:** Viền màn hình chớp đỏ theo nhịp tim, tiếng tích tắc tăng tốc, số phóng to rung nhẹ. Về 0 → còi báo động + rung máy → tự chốt **Chịu phạt**.
* Host có thêm nút **Timer tự do (5s / 10s / 15s)** trên thanh công cụ để ép giờ bất kỳ ai câu giờ.

### 3.7. Custom Deck Studio (Tự soạn Bộ bài + AI Hỗ trợ)
* Giao diện riêng `/studio` cho phép người chơi tự xây dựng bộ bài nội bộ của nhóm:
  1. **Tạo bằng AI (AI Draft):** Nhập chủ đề (VD: *"Team Marketing đi Đà Lạt, có sếp Huy hay đi muộn"*) → AI sinh nháp 10–15 lá bài JSON.
  2. **Chỉnh sửa trực tiếp (Visual Editor):** Sửa tiêu đề, nội dung, loại thẻ (`Thật/Thách/Luật`), độ khó (`Lv1-3`), xóa lá không ưng hoặc tự bấm "+ Thêm lá mới".
  3. **Lưu & Tái sử dụng:** Lưu thành nhiều bộ bài riêng trong `localStorage` (có nút Xuất/Nhập file JSON để chia sẻ cho bạn bè) và bật chọn trực tiếp khi tạo phòng.
* Ngoài ra, trong lúc đang chơi, Host vẫn có nút **"⚡ AI Chế Kèo Nóng"** (nhập 1 dòng tình huống vừa xảy ra trên bàn để AI đẻ ngay 1 lá bài troll, cooldown 60s).

---

## 4. Thiết kế UI/UX, Màn hình TV/Livestream & Hiệu ứng 60fps

### 4.1. Dynamic Theme (Tự đổi Vibe theo Chế độ)
* **Party (Hội bạn):** Nền `#09090B`, điểm nhấn Neon Cyan (`#06B6D4`) & Magenta (`#EC4899`).
* **Couple (Cặp đôi):** Nền đỏ rượu sâu (`#1A050A`), điểm nhấn Rose Gold (`#F43F5E` & `#FBBF24`).
* **Spicy 18+:** Nền tím đen (`#0F0518`), điểm nhấn Crimson (`#E11D48`) & Vàng kim ánh kim loại.
* **King's Cup:** Nền xanh bàn bài Casino (`#041C15`), điểm nhấn Vàng Gold (`#EAB308`).

### 4.2. Tối ưu Thực chiến trên Mobile & WebView (Zalo/Messenger)
* **Thumb-Zone First:** Toàn bộ nút thao tác chính (Rút bài, Hoàn thành / Chịu phạt, Vote, Reaction) đặt ở 1/3 dưới màn hình.
* **Đơn vị `100dvh` & Chặn Pull-to-Refresh:** Dùng `overscroll-behavior: none` để vuốt lá bài không bị lỡ tay reload trang.
* **iOS Safari Audio Unlock:** Tự động mở khóa `AudioContext` ngay cú chạm đầu tiên *"Vào bàn"*.
* **Tối ưu GPU 60fps:** Chỉ animate `transform` và `opacity`; không dùng `backdrop-filter: blur` động trên các lá bài đang bay để tránh giật lag trên điện thoại tầm trung.
* **Hiệu ứng đa giác quan (Juice):** Ánh kim Holographic (Foil Shimmer) cho lá hiếm/18+; rung máy + screen shake cho lá Bom/K thứ 4; pháo giấy khi hoàn thành kèo khó.

### 4.3. Giao diện Màn hình chung `/screen/[code]` (TV & Livestream Ready)
* **Bố cục 16:9 kiểu Game Show:**
  * *Trung tâm:* Lá bài 3D cỡ lớn, đồng hồ đếm ngược, thanh đối đầu Vote realtime.
  * *Cạnh bên:* Danh sách người chơi, lượt hiện tại, bộ đếm phạt (`🍺 x3` / `🥤 x2`), thanh **Active Rules Bar**.
  * *Hiệu ứng Reaction:* Biểu tượng (`😂 🔥 🍻 💀 😱`) người chơi bấm trên điện thoại bay lơ lửng theo đường cong lên màn hình lớn.
* **Livestream Safe Overlay:** Nút gạt ẩn Mã phòng & QR Code khi chiếu lên OBS/TikTok/YouTube để tránh người lạ phá phòng.
* **Smart Audio Routing (Chống vọng âm):** Khi có màn hình `/screen` kết nối, toàn bộ âm thanh SFX/nhạc căng thẳng tự động dồn về màn hình lớn; điện thoại người chơi mặc định chuyển sang **chỉ rung** (có nút bật tiếng thủ công).

### 4.4. Màn hình Tổng kết Cuối ván (Bảng Phong Thần)
* Tự động trao danh hiệu hài hước: 🏆 *Chiến Thần Tửu Lượng*, 🛡️ *Bậc Thầy Né Đạn*, 🔥 *Liều Ăn Nhiều*, 🏃 *Rút Lui Chiến Thuật*.
* Nút **"Lưu ảnh kỷ niệm"** (render thẻ tổng kết dạng ảnh dọc 9:16 đẹp mắt để đăng Story Facebook/Instagram/Zalo).

---

## 5. Kiến trúc Code & Data Models Chi tiết

### 5.1. TypeScript Data Models (`shared/types/game.ts`)
```ts
export type GameMode = 'classic' | 'truth_or_drink' | 'do_or_drink' | 'kings_cup'
export type VibeLevel = 'chill' | 'party' | 'couple' | 'spicy_18'
export type PenaltyType = 'alcohol_25' | 'alcohol_50' | 'alcohol_100' | 'non_alcohol' | 'dare_penalty'
export type CardType = 'truth' | 'dare' | 'function' | 'global_rule' | 'group' | 'duel' | 'time_bomb'

export interface Card {
  id: string
  type: CardType
  vibe: VibeLevel
  intensity: 1 | 2 | 3 // 1: Khởi động, 2: Tăng nhiệt, 3: Bùng nổ
  title: string
  content: string // Hỗ trợ biến động: {player}, {randomPlayer}, {nextPlayer}
  requiresVote?: boolean // True với Truth/Dare cần cả bàn chấm điểm
  timerSeconds?: number  // Dùng cho thẻ tính giờ / Bom hẹn giờ
  durationTurns?: number // Dùng cho Global Rule
  isAiGenerated?: boolean
}

export interface CustomDeck {
  id: string
  name: string
  description: string
  cards: Card[]
  createdAt: number
}

export interface Player {
  id: string               // UUID lưu ở localStorage (Reconnect)
  name: string
  avatar: string
  gender?: 'male' | 'female' | 'other'
  isNonAlcohol: boolean
  customPenaltyText?: string // VD: "Uống nước lọc" / "Hít đất 5 cái"
  status: 'active' | 'paused' | 'quit'
  isOnline: boolean
  stats: {
    penaltiesTaken: number
    tasksCompleted: number
    reactionsReceived: number
  }
  shields: number
}

export interface VoteSession {
  cardId: string
  targetPlayerId: string
  endsAt: number // Timestamp (hiện tại + 8000ms)
  votes: Record<string, 'pass' | 'fail'> // playerId -> vote
}

export interface GameRoom {
  id: string               // Mã phòng 6 ký tự
  hostId: string
  hasScreenConnected: boolean // Smart Audio Routing cho TV View
  status: 'lobby' | 'playing' | 'finished'
  config: {
    modes: GameMode[]
    vibe: VibeLevel
    defaultPenalty: PenaltyType
  }
  players: Player[]
  deckSeed: number         // Seed cho Mulberry32 xào bài đồng bộ
  aiCards: Card[]          // Bài AI tạo đầu ván + chế kèo nóng
  customCards: Card[]      // Bài từ Custom Deck Studio
  currentTurnIndex: number
  currentCardIndex: number
  isCardFlipped: boolean
  activeVote: VoteSession | null
  activeRules: { cardId: string; text: string; remainingTurns: number }[]
  kingsCupDrawnKings: number
  lastReaction?: { emoji: string; senderName: string; id: string }
  updatedAt: number
  expiresAt: number        // TTL + 6 giờ để Firestore tự xóa
}
```

### 5.2. Thuật toán Xào bài Đồng bộ & Pacing Engine (`app/composables/useSeededShuffle.ts`)
```ts
export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function buildPacedDeck(cards: Card[], seed: number, playedIds: string[] = []): Card[] {
  const rand = mulberry32(seed)
  const shuffle = (arr: Card[]) => {
    const copy = [...arr]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
  // Ưu tiên bài chưa chơi lên trước, đẩy bài đã chơi gần đây xuống cuối
  const fresh = cards.filter((c) => !playedIds.includes(c.id))
  const seen = cards.filter((c) => playedIds.includes(c.id))
  const pool = [...fresh, ...seen]

  const tier1 = shuffle(pool.filter((c) => c.intensity === 1))
  const tier2 = shuffle(pool.filter((c) => c.intensity === 2))
  const tier3 = shuffle(pool.filter((c) => c.intensity === 3))
  return [...tier1, ...tier2, ...tier3]
}
```

### 5.3. Cấu trúc Thư mục Dự án (Nuxt 4)
```text
lat-keo-game/
├── app/
│   ├── assets/
│   │   ├── css/main.css              # Tailwind v4 + Dynamic Theme + 100dvh + GPU rules
│   │   └── sounds/                   # Audio sprite (flip, shuffle, tick, boom, clink)
│   ├── components/
│   │   ├── game/
│   │   │   ├── PlayingCard.vue       # Thẻ 3D + Gesture Swipe + Holographic Shimmer
│   │   │   ├── TurnInterstitial.vue  # Màn hình chờ chuyền máy (1 máy)
│   │   │   ├── VoteModal.vue         # Bỏ phiếu nhanh 8s + Hòa là Uống
│   │   │   ├── TimerOverlay.vue      # Đồng hồ chủ động + Nhịp tim 3s cuối
│   │   │   ├── KingsCupRing.vue      # Vòng tròn 52 lá bài Tây + Cốc Vua
│   │   │   ├── ActiveRulesBar.vue    # Thanh ghim Luật Ngầm đang hiệu lực
│   │   │   ├── PlayerDrawer.vue      # Thêm người / Tạm nghỉ / Đầu hàng giữa ván
│   │   │   ├── ReactionOverlay.vue   # Icon bay đường cong Bézier
│   │   │   └── EndGameAwards.vue     # Bảng Phong Thần + Xuất ảnh Story 9:16
│   │   ├── lobby/
│   │   │   ├── ModeSelector.vue      # Chọn Chế độ, Vibe, Luật Không Cồn
│   │   │   ├── PlayerSetup.vue       # Nhập tên, Avatar, Giới tính, Không cồn
│   │   │   ├── AiPromptModal.vue     # AI chế bài đầu ván / Chế kèo nóng + Turnstile
│   │   │   └── QrInviteModal.vue     # Mã phòng + QR + Link TV Screen
│   │   └── ui/
│   │       ├── AmbientBackground.vue # Nền phát sáng động tối ưu GPU
│   │       └── AudioController.vue   # Bật/tắt âm thanh, rung & Smart Routing
│   ├── composables/
│   │   ├── useGameEngine.ts          # Điều phối chung + Dynamic Variables Parser
│   │   ├── useFirebaseRoom.ts        # Realtime + Presence + Reconnect + Host Migration
│   │   ├── useSoundAndHaptics.ts     # Howler.js + iOS Unlock + Wake Lock API
│   │   └── useSeededShuffle.ts       # Mulberry32 + Pacing Engine
│   ├── data/
│   │   ├── decks/                    # chill.ts, party.ts, couple.ts, spicy-18.ts, kings-cup.ts
│   │   └── penalties.ts              # Hình phạt có cồn & không cồn
│   ├── pages/
│   │   ├── index.vue                 # Landing Page (1 máy / Tạo phòng / Vào phòng / Studio)
│   │   ├── setup.vue                 # Cấu hình ván chơi
│   │   ├── studio.vue                # Custom Deck Studio (AI Draft + Visual Editor)
│   │   ├── play/local.vue            # Bàn chơi 1 máy
│   │   ├── room/[code].vue           # Phòng chờ & Bàn chơi Multiplayer
│   │   └── screen/[code].vue         # Giao diện TV / Tabletop / Livestream 16:9
│   └── stores/
│       ├── gameStore.ts              # Pinia store ván chơi
│       └── userLocalStore.ts         # Lưu tên, lịch sử bài, Custom Decks ở localStorage
├── shared/
│   └── types/game.ts                 # TypeScript models dùng chung
├── server/
│   ├── api/
│   │   ├── ai/generate-deck.post.ts  # Turnstile + Signed Cookie Rate Limit + 4-Tier Fallback
│   │   └── rooms/create.post.ts      # Tạo phòng an toàn
│   └── utils/
│       ├── firebaseAdmin.ts
│       ├── turnstile.ts
│       └── aiFallback.ts             # Gemini -> Groq -> OpenRouter + Zod validation
├── nuxt.config.ts
├── firestore.rules
└── vercel.json
```

---

## 6. Lộ trình Triển khai Chi tiết (10 Ngày)

* **Ngày 1 – Khởi tạo & Design System:** Setup Nuxt 4, Tailwind v4, Nuxt UI v3, Pinia, `nuxt-gtag`. Xây dựng Dynamic Theme 4 vibe, `AmbientBackground.vue`, cấu hình `100dvh` và Wake Lock.
* **Ngày 2 – Kho Kịch bản Tiếng Việt & Dynamic Parser:** Biên soạn 300+ lá bài gốc chia đủ 4 cấp độ (Chill, Hội bạn, Cặp đôi, 18+ tinh tế), luật King's Cup 52 lá, hình phạt không cồn và bộ điền biến động (`{player}`, `{randomPlayer}`).
* **Ngày 3 – Vật lý Thẻ bài 3D, Timer & Audio:** Xây dựng `PlayingCard.vue` (GSAP 3D Flip + Swipe Gesture + Foil Shimmer), `TimerOverlay.vue` (nhịp tim 3s cuối), `useSoundAndHaptics.ts` (iOS Audio Unlock).
* **Ngày 4 – Hoàn thiện Chế độ 1 Máy & King's Cup:** Ghép `setup.vue`, `play/local.vue`, `TurnInterstitial.vue`, `PlayerDrawer.vue` (Thêm người / Tạm nghỉ / Bỏ cuộc), `KingsCupRing.vue`, `ActiveRulesBar.vue` và `EndGameAwards.vue` (xuất ảnh Story).
* **Ngày 5 – Hạ tầng Firebase Multiplayer:** Cấu hình Firestore, `firestore.rules`, TTL Policy 6 giờ. Xây dựng `useFirebaseRoom.ts` hỗ trợ `deckSeed`, QR Code, Presence, Reconnect và Host Migration.
* **Ngày 6 – Tương tác Realtime & Hệ thống Vote:** Hoàn thiện `/room/[code].vue`, đồng bộ lật bài 3D, `VoteModal.vue` (8 giây + Hòa là Uống + Host Override) và `ReactionOverlay.vue`.
* **Ngày 7 – Màn hình chung TV / Livestream:** Xây dựng `/screen/[code].vue` chuẩn 16:9, tích hợp Livestream Safe Overlay và Smart Audio Routing chống vọng âm.
* **Ngày 8 – AI 4 Tầng & Bảo mật Free Tier:** Xây dựng `/api/ai/generate-deck.post.ts` (Turnstile + Signed Cookie Rate Limit + Gemini → Groq → OpenRouter → Static Fallback + Zod) và nút *AI Chế Kèo Nóng*.
* **Ngày 9 – Custom Deck Studio:** Xây dựng `/studio.vue` cho phép gọi AI sinh nháp bộ bài, chỉnh sửa trực tiếp từng lá, lưu/xuất/nhập JSON và nạp vào phòng chơi.
* **Ngày 10 – Kiểm thử thực tế, PWA & Deploy Vercel:** Test thực tế trên iOS Safari, Android Chrome, WebView Zalo/Messenger; tối ưu OG Image; cấu hình Environment Variables trên Vercel và Deploy Production.