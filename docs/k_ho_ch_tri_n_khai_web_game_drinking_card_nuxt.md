# Master Implementation Plan: LẬT KÈO — Web Game Drinking Card (Nuxt 4 + Vercel)

> **Trạng thái Kế hoạch:** **HOÀN CHỈNH 100% — SẴN SÀNG TRIỂN KHAI (READY FOR IMPLEMENTATION)**
> **Hạ tầng Firebase (`ai-hub-1f53a`):** Đã bật sẵn **Cloud Firestore** và **Authentication → Anonymous**.

---

## 1. Thương Hiệu Chính Thức & Tầm Nhìn Sản Phẩm

### 1.1. Định danh Thương Hiệu (Đã chốt)
* **Tên chính thức:** **LẬT KÈO**
* **Tagline:** *"Lật bài là tới — Không lối thoát!"*
* **Ý nghĩa & Nhận diện:** Ngắn gọn (2 âm tiết), đậm chất Việt Nam, mang trọn 2 tầng nghĩa: hành động **lật lá bài 3D** trên màn hình và những pha **lật ngược thế cờ** bất ngờ trên bàn tiệc (Kim bài miễn tử, Đảo chiều, Cạ cứng, Vote phạt phút chót). Phù hợp cho cả bàn nhậu lẫn nhóm bạn cafe/du lịch không uống cồn.

### 1.2. Triết lý Sản phẩm Cốt lõi
* **Zero-Friction + Silent Auth (Vào bàn trong 5 giây, 0 đăng ký):**
  * Chơi 1 máy lưu toàn bộ Hồ sơ, Hội nhóm quen, Lịch sử bài đã rút, Luật King's Cup tùy chỉnh và Bộ bài tự tạo (Custom Deck) trong `localStorage`.
  * Khi chơi Multiplayer, hệ thống tự chạy ngầm **Firebase Anonymous Auth (`signInAnonymously()`)** 100% không hiện form đăng nhập: cấp `auth.uid` bền vững để **Reconnect đúng ghế ngồi khi F5/rớt mạng** và **khóa chặt bảo mật `firestore.rules`**.
* **3 Chế độ Hiển thị Đồng nhất:**
  1. **Chơi 1 máy (Pass & Play):** Chuyền tay hoặc đặt máy giữa bàn, chạy **100% Offline / PWA**.
  2. **Chơi nhiều máy (Multiplayer Realtime):** Mỗi người cầm điện thoại riêng, đồng bộ tức thì qua Firebase Firestore.
  3. **Màn hình chung (TV / Tabletop / Livestream View `/screen/[code]`):** Giao diện 16:9 kiểu Game Show chiếu lên TV/Laptop giữa bàn hoặc gắn vào OBS livestream TikTok/YouTube.
* **Ngôn ngữ & Văn hóa:** 100% Tiếng Việt tự nhiên, sắc sảo, hài hước, bắt đúng nhịp bàn tiệc của giới trẻ Việt Nam (tuyệt đối không dịch máy ngô nghê từ game tiếng Anh).

---

## 2. Tech Stack, Chuỗi AI Đa Tầng & Hạ tầng Free-Tier Fortress

### 2.1. Tech Stack & Danh sách Packages Chuẩn Hóa
* **Core:** **Nuxt 4 (`^4.7.1`)** + Vue 3.5+ + TypeScript Strict + Nitro preset `vercel`.
* **UI & Icons:** **`@nuxt/ui` v4** + **Tailwind CSS v4** + `@nuxt/icon` (`lucide` & `ph` icon sets). Chỉ dùng Nuxt UI cho Modal/Drawer/Toast nền tảng; toàn bộ Bàn chơi, Thẻ bài 3D và Nút bấm thiết kế **Custom Game UI** chuẩn Neon Tabletop.
* **State & Persistence:** **`@pinia/nuxt`** + **`pinia`** + **`pinia-plugin-persistedstate`**.
* **Animation & Gesture (60fps):** **`gsap`** + **`@vueuse/core`** + **`@vueuse/gesture`** + **`canvas-confetti`**.
* **Âm thanh, QR & Xuất ảnh:**
  * **Hybrid Sound Engine (`howler` + Web Audio API Procedural Synth):** Tách độc lập 2 kênh **SFX** và **BGM** (xem mục 4.2), độ trễ `< 10ms`, **0 phụ thuộc CDN ngoài**.
  * **`qrcode`** (vẽ QR mời phòng & chia sẻ bộ bài tại client) + **`modern-screenshot`** (xuất ảnh Story 9:16 PNG sắc nét trên cả iOS Safari & Android).
* **Backend, AI & Validation:** **`firebase`** (Client Auth + Firestore) + **`firebase-admin`** (Server Nitro) + **`@google/genai`** (hỗ trợ key `AQ.*`) + **`zod`**.
* **Analytics & Testing:** **`nuxt-gtag`** + **`vitest`** + **`@vue/test-utils`**.

### 2.2. Chuỗi AI Bất Tử 7 Bước (Multi-Provider & Multi-Model Cascade)
Tận dụng tối đa 3 API Key trong `.env` (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`), phản hồi nhanh `< 3s` trên bàn tiệc và tự động trượt mượt khi bất kỳ model/key nào chạm giới hạn `429` hoặc bảo trì `503`:

```text
[1] Gemini Primary (GEMINI_API_KEY -> env.GEMINI_MODEL: gemini-3.8-flash, timeout 4.5s)
 │  (Nếu lỗi 429 / 404 / 5xx / timeout)
 ▼
[2] Gemini Lite Fallback (GEMINI_API_KEY -> gemini-3.5-flash-lite, quota cực rộng, < 1.2s)
 │  (Nếu toàn bộ key Gemini hết hạn mức ngày)
 ▼
[3] Groq Primary (GROQ_API_KEY -> openai/gpt-oss-120b, ~500 tok/s, timeout 3.5s)
 │  (Nếu model 120B quá tải)
 ▼
[4] Groq Fast Fallback (GROQ_API_KEY -> openai/gpt-oss-20b, ~1000 tok/s, timeout 2.5s)
 │  (Nếu key Groq chạm Rate Limit)
 ▼
[5] OpenRouter Dynamic Free Router (OPENROUTER_API_KEY -> openrouter/free, tự chọn model free đang khỏe nhất)
 │  (Mọi JSON trả về từ bước 1->5 đều bắt buộc đi qua bước [6])
 ▼
[6] Zod Schema Validator & Safety Sanitizer (Chuẩn hóa cấu trúc thẻ, biến {player}, lọc từ cấm thô tục)
 │  (Nếu cả 3 mạng ngoài đứt hoặc JSON sai định dạng)
 ▼
[7] Static Smart Matcher (Lọc thông minh 10-12 lá từ kho 320+ bài tĩnh theo Vibe -> 100% không bao giờ lỗi ván chơi!)
```

### 2.3. Ánh xạ Biến Môi Trường Chuẩn (`nuxt.config.ts`)
```ts
// Cấu hình runtimeConfig chuẩn trong nuxt.config.ts để hoạt động ổn định trên Vercel
runtimeConfig: {
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  groqApiKey: process.env.GROQ_API_KEY || '',
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY || '',
  turnstileSecretKey: process.env.NUXT_TURNSTILE_SECRET_KEY || '',
  hmacSecretKey: process.env.HMAC_SECRET_KEY || '',
  public: {
    siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    firebaseApiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY || '',
    firebaseAuthDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    firebaseProjectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    firebaseAppId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID || '',
    turnstileSiteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || '',
    gtagId: process.env.NUXT_PUBLIC_GTAG_ID || '',
  },
}
```
*(Lưu ý trước khi Deploy Production: Thay 2 key Turnstile test `1x0000...AA` trong Vercel Environment Variables bằng Site Key & Secret Key thật từ Cloudflare Dashboard).*

### 2.4. Bảng Bảo vệ Hạn mức Miễn phí (Free-Tier Fortress)
| Dịch vụ | Kiến trúc tối ưu thực chiến | Cơ chế chống vượt Quota & chống phá hoại |
| :--- | :--- | :--- |
| **Static Data (TS)** | **320+ lá bài độc bản**, bộ 52 lá King's Cup (13 luật), 45+ biến thể hình phạt. | **0 chi phí DB**, chơi 1 máy 100% offline / PWA. |
| **Firestore Rooms (`rooms/{code}`)** | **1 Document / 1 Phòng** dùng `playersMap` (Object theo `uid`) + `playerOrder` để update dot-notation không đụng độ. Dùng `deckSeed` để các máy tự xào bài khớp nhau 100%. | **0 polling heartbeat Presence** (thay bằng `visibilitychange`/`pagehide` + nút **Host Skip AFK 20s** & **Host Takeover 30s**). Throttle Reaction `1.5s/lần`. Tự xóa sau **6 giờ** qua Firestore TTL Policy (`expiresAt`). |
| **Firestore Shared Decks (`shared_decks/{code}`)** | Chia sẻ bộ bài Custom Deck qua Link/Mã 6 ký tự trên Zalo chỉ tốn **1 write khi tạo** & **1 read khi bạn bè tải về** (sau đó lưu hẳn vào `localStorage` máy bạn). | Bắt buộc qua **Turnstile + IP Rate Limit (tối đa 5 lần tạo mã/IP/ngày)**, giới hạn `<= 60 lá` (`< 20KB`), tự xóa sau **30 ngày** qua Firestore TTL Policy (`expiresAt`). |
| **AI APIs** | Sinh bài đầu ván (10–12 lá), nút *AI Chế Kèo Nóng*, và *Custom Deck Studio*. | **Bảo vệ 3 lớp:** (1) Token **Cloudflare Turnstile** 1 lần + (2) **HMAC Signed Cookie** (5 lượt/ngày/thiết bị & Cooldown 60s) + (3) **Firestore Daily IP-Hash Quota** (`ai_quotas/{YYYY-MM-DD}_{ipHash}`, tối đa 15 lượt/IP/ngày + `expiresAt` 48h). |
| **Vercel Serverless** | Hosting SSR/SPA & 3 nhóm Nitro API mỏng (`/api/rooms`, `/api/ai`, `/api/decks`). | Stateless 100%; validate toàn bộ request bằng `zod`; tổng thời gian xử lý API luôn `< 8s`. |

---

## 3. Hệ thống Kịch bản & Cơ chế Gameplay Hoàn Chỉnh

### 3.1. Cơ chế "Không Uống Cồn" 2 Tầng (Thực tế & Linh hoạt)
* **Tầng 1 — Luật chung của Phòng (Room Default):** Host chọn hình phạt mặc định cho bàn:
  * `🍻 Có cồn` (Nhấp môi 25% / Nửa ly 50% / Cạn ly 100%).
  * `🧋 Không cồn` (Nước ngọt, trà sữa, nước lọc, nước chanh).
  * `🏋️ Thử thách vận động / Troll` (Hít đất, squat, hát chay 1 câu, làm mặt xấu).
* **Tầng 2 — Tùy chỉnh từng Cá nhân (Player Override):** Bất kỳ người chơi nào cũng gạt được nút **"Tôi không uống cồn"** và chọn/nhập hình phạt riêng (VD: *"Uống 1 ngụm nước lọc"* / *"Squat 5 cái"*).
* **Hiển thị thông minh:** Khi người đó chịu phạt (kể cả phạt liên đới do *Cạ cứng* hay *Cả bàn*), thẻ và thông báo tự động hiển thị hình phạt cá nhân kèm icon `🥤` / `🏋️`.

### 3.2. Hai Kiểu Bàn Chơi Độc Lập (`TableType`)

#### Kiểu 1 — Bàn Thẻ Tiệc (`deck`: >= 320 Lá Bài Tiếng Việt Độc Bản)
* **Bộ lọc lối chơi (`DeckFilter`):** `Tổng hợp (Classic - Đủ 7 loại thẻ)` | `Thật hay Uống (Truth Focus)` | `Thách hay Uống (Dare Focus)`.
* **Độ dài ván chơi (`deckSize`):** `Nhanh (25 lá ~ 15p)` | `Tiêu chuẩn (40 lá ~ 30p)` | `Tới bến (60 lá ~ 45p+)`.
* **4 Cấp độ Vibe & Chỉ tiêu Nội dung Tối thiểu (Không trùng lặp):**
  1. **Làm quen (`chill` — >= 80 lá):** Phá băng vui vẻ, câu chuyện đời thường hài hước, phù hợp đồng nghiệp & bạn mới.
  2. **Hội bạn thân (`party` — >= 90 lá):** Cà khịa, bóc phốt vui, gọi điện/nhắn tin thử thách, phản xạ lầy lội.
  3. **Cặp đôi (`couple` — >= 75 lá):** Kết nối cảm xúc, kỷ niệm, thấu hiểu, skinship nhẹ nhàng (hỗ trợ cả 2 người 1-1 lẫn nhóm Double Date).
  4. **18+ Tinh tế (`spicy_18` — >= 75 lá):** Có popup xác nhận 18+ (`AgeGateModal`). Khai thác chuyện tình trường, gu bí mật, rung động "đỏ mặt", skinship lịch sự có chừng mực (hôn má/trán/tay, thì thầm vào tai). **Tuyệt đối không thô tục, không khiêu dâm.**

#### Kiểu 2 — Bàn Cốc Vua (`kings_cup`: 52 Lá Bài Tây + Tích Hợp Hệ Thống Tự Động)
Mặc định vào bàn chơi ngay với **Bộ Luật 13 Lá Chuẩn Việt Nam** được tự động hóa trạng thái trong Engine, kèm nút thu gọn **"⚙️ Xem / Đổi luật 13 lá"** ở màn Setup (lưu `localStorage` cho nhóm có "luật làng" riêng):

| Lá | Tên Luật Chuẩn VN | Nội dung & Cơ chế Tương tác Hệ thống trên UI |
| :---: | :--- | :--- |
| **A** | **Thác Đổ (Waterfall)** | Cả bàn cùng uống nối đuôi bắt đầu từ người rút; người trước chưa hạ ly thì người sau chưa được dừng! *(UI cộng thống kê cả bàn)*. |
| **2** | **Chỉ Định (For You)** | Chỉ định 1 người bất kỳ trên bàn chịu phạt. *(UI mở chọn nhanh 1 avatar)*. |
| **3** | **Tự Phạt (For Me)** | Người rút lá này tự chịu 1 hình phạt. *(UI cộng phạt trực tiếp cho người rút)*. |
| **4** | **Chạm Bàn (Floor)** | Ai đặt tay xuống mặt bàn chậm nhất chịu phạt! *(UI chọn nhanh người thua)*. |
| **5** | **Anh Em (Guys)** | Toàn bộ con trai trên bàn cùng chịu phạt! *(UI tự lọc `gender === 'male'` hoặc chọn tay)*. |
| **6** | **Chị Em (Girls)** | Toàn bộ con gái trên bàn cùng chịu phạt! *(UI tự lọc `gender === 'female'` hoặc chọn tay)*. |
| **7** | **Bầu Trời (Heaven)** | Tất cả giơ tay chỉ lên trời — ai chậm nhất chịu phạt! *(UI chọn nhanh người thua)*. |
| **8** | **Cạ Cứng (Mate)** | **Tích hợp Engine:** Chọn 1 người làm Cạ cứng trong 4 lượt (`linkedPairs`) — 1 người bị phạt thì người kia tự động chịu phạt theo! |
| **9** | **Nối Từ (Word Chain)** | Người rút hô 1 từ 2 tiếng, xoay vòng nối chữ cuối — ai bí quá 5s chịu phạt! *(Tích hợp nút bấm giờ 5s nhanh)*. |
| **10** | **Chủ Đề (Categories)** | Người rút hô 1 chủ đề (VD: *Hãng xe, Trà sữa, Lý do chia tay...*), xoay vòng kể tên — ai bí chịu phạt! |
| **J** | **Luật Vua (New Rule)** | **Tích hợp Engine:** Đặt 1 luật mới (gõ tay hoặc chọn 1 chạm từ 10 luật gợi ý siêu bựa) → **ghim thẳng lên thanh `ActiveRulesBar`** suốt 5 lượt! |
| **Q** | **Thánh Hỏi (Question Master)** | Trong 3 lượt tới, ai lỡ trả lời câu hỏi của người này (thay vì hỏi ngược lại) thì bị phạt! *(Ghim huy hiệu `❓` lên `ActiveRulesBar`)*. |
| **K** | **Cốc Vua (King's Cup)** | **Tích hợp Engine:** Lá K thứ 1–3: rót thêm vào Cốc Vua & tăng thanh cảnh báo `1/4 → 3/4`. **Lá K thứ 4:** Kích hoạt **NỔ CỐC VUA** (`screen shake` + còi báo động + ánh kim), người rút uống Cốc Vua (hoặc Đại Thử Thách Không Cồn) và khép ván vinh danh! |

### 3.3. Động cơ Kịch tính (Pacing Engine) & Biến Động Tất Định
* **Đường cong kịch tính theo `deckSize`:** Chia chính xác **20% Khởi động (Lv1) → 50% Tăng nhiệt (Lv2) → 30% Bùng nổ (Lv3)**. Trong từng Tier, bài chưa chơi (`fresh`) luôn được rút hết trước khi dùng lại bài cũ (`seen`).
* **Đồng bộ chống lặp bài 100% giữa các máy:** Chơi 1 máy đọc `playedIds` từ `localStorage`; Multiplayer dùng `room.excludedCardIds` do Host truyền lên đầu ván.
* **Biến động tất định (`{player}`, `{nextPlayer}`, `{randomPlayer}`, `{oppositeGender}`):** Giải bằng `mulberry32(deckSeed + currentCardIndex * 997)` để mọi thiết bị gọi tên đúng 1 người; tự động fallback sang `{randomPlayer}` nếu bàn chỉ có 1 giới tính.

### 3.4. Đặc tả 7 Loại Thẻ Bài & Máy Trạng Thái (`useGameEngine`)
1. `TRUTH` *(Thật)* & 2. `DARE` *(Thách)*: Hỗ trợ `requiresVote` và `timerSeconds`.
3. `GROUP` *(Cả bàn)* & 4. `DUEL` *(Đấu tay đôi)*: Chốt lượt bằng `GroupPenaltyPicker` chọn nhanh avatar người thua.
5. `TIME_BOMB` *(Bom hẹn giờ)*: Đồng hồ ẩn thời gian nổ ngẫu nhiên (`15s–30s` tính từ seed), tiếng bíp dồn dập dần — nổ ở tay ai người đó chịu phạt.
6. `GLOBAL_RULE` *(Luật ngầm)*: Ghim lên `ActiveRulesBar` trong `durationTurns` (3–5 lượt), tự trừ lùi sau mỗi lượt.
7. `FUNCTION` *(Thẻ Chức năng)*:
   * `shield` *(Kim Bài Miễn Tử)*: Cộng `+1` khiên; khi người đó sắp nhận phạt ở lượt sau, bật `ShieldPromptModal` hỏi dùng Khiên để miễn phạt.
   * `reverse` *(Đảo Chiều)*: Đảo `turnDirection` (`1` ↔ `-1`) kèm hiệu ứng đảo vòng mũi tên.
   * `soulmate` *(Cạ Cứng)*: Nối cặp `linkedPairs` trong 4 lượt; tự động thông báo & cộng phạt liên đới.

### 3.5. Luồng Chơi 1 Máy, Multiplayer & Custom Deck Studio Chia Sẻ 1 Chạm
* **Chơi 1 Máy (`play/local.vue`):** Lưu Hội nhóm quen 1 chạm; màn hình `TurnInterstitial` chống lộ bài khi chuyền máy; `PlayerDrawer` hỗ trợ Thêm người đến muộn, Tạm nghỉ (`paused`), Đầu hàng (`quit` — gỡ `linkedPairs`, tự đẩy lượt, trao danh hiệu *"Rút Lui Chiến Thuật"*).
* **Chơi Nhiều Máy (`room/[code].vue`):**
  * Mã phòng 6 ký tự sạch (bỏ `0/O/1/I/L`) + QR Code.
  * Báo lượt rung máy + đồng bộ lật bài 3D realtime.
  * **Vote 8 giây miễn nhiễm lệch đồng hồ:** Mỗi máy tự đếm ngược `8.0s` cục bộ khi nhận `voteId` mới; ghi phiếu bằng dot-notation `activeVote.votes.${uid}`; **Hòa là Phạt**; công khai avatar người bấm Phạt; Host có nút **Chốt nhanh**.
  * **Chống treo bàn:** Ẩn app đánh dấu qua `visibilitychange`/`pagehide`; F5 tự Reconnect bằng Anonymous Auth `uid`; quá 20s bật nút **Host Skip AFK**; Host mất kết nối quá 30s mở nút **Host Takeover**.
* **Custom Deck Studio (`/studio`) — Kết hợp Chia sẻ Link/Mã 1 Chạm & Backup JSON:**
  * Phương án tối ưu nhất cho mobile/Zalo Việt Nam: Ngoài việc lưu `localStorage` và **Xuất/Nhập file `.json` offline**, người chơi có nút **"🔗 Tạo Mã & Link Chia Sẻ (1 Chạm)"**:
    * Lưu bộ bài lên `shared_decks/{code}` (TTL 30 ngày) → sinh link `/studio?import=CODE` + Mã 6 ký tự + QR Code.
    * Bạn bè bấm link trong nhóm Zalo là bộ bài tự động tải thẳng về `localStorage` máy họ trong 1 giây (không cần thao tác tải/mở file `.json` phức tạp trên iPhone!).
  * Trong bàn chơi, Host có thêm nút **⚡ AI Chế Kèo Nóng** (cooldown 60s) đẻ ngay 1 thẻ troll từ tình huống vừa diễn ra tại bàn vào `hotCardsQueue`.

---

## 4. Thiết kế UI/UX, Kiến trúc Âm Thanh 2 Kênh & Màn hình TV/Livestream

### 4.1. Ngôn ngữ Thiết kế Neon Tabletop & Dynamic Theme
* **Custom Game Aesthetic:** Thẻ bài tỷ lệ Poker/Tarot bo góc dày, mặt lưng thương hiệu **LẬT KÈO**, mặt trước phân màu rõ theo 7 loại thẻ, hiệu ứng ánh kim Holographic Shimmer cho thẻ Lv3 / 18+ / AI, nút bấm có độ lún xúc giác.
* **4 Bảng màu Vibe + King's Cup:**
  * *Chill & Party:* Nền `#09090B`, Neon Cyan `#06B6D4` & Magenta `#EC4899`.
  * *Couple:* Nền đỏ rượu `#1A050A`, Rose Gold `#F43F5E` & `#FBBF24`.
  * *Spicy 18+:* Nền tím đêm `#0F0518`, Crimson `#E11D48` & Gold kim loại.
  * *King's Cup:* Nền nỉ xanh Casino `#041C15`, Hoàng kim `#EAB308`.

### 4.2. Kiến trúc Âm Thanh 2 Kênh Thông Minh (`SFX` + `DMCA-Safe BGM`)
Đây là thiết kế âm thanh tối ưu nhất cho thực tế bàn tiệc & Livestream:
1. **Kênh 1 — Hiệu ứng Âm thanh (`SFX`: BẬT mặc định trên mọi thiết bị):**
   * Gồm 7 hiệu ứng ngắn, giòn, độ trễ `< 10ms` (`flip`, `swipe`, `tick`, `heartbeat`, `alarm-boom`, `clink`, `fanfare`) qua Hybrid Sound Engine.
   * **Tôn trọng nhạc bàn tiệc:** Chỉ kích hoạt ngắn theo sự kiện chạm/đếm ngược nên **không cướp quyền phát nhạc nền** của Spotify / YouTube / Apple Music mà nhóm bạn đang phát ra loa Bluetooth ở quán!
2. **Kênh 2 — Nhạc nền Game Show (`BGM`: TẮT mặc định trên Mobile, gợi ý BẬT trên TV/Livestream):**
   * Tạo bằng **Web Audio Procedural Ambient Synth** (đổi nhịp điệu nhẹ theo Vibe: Chill Lo-fi pulse / Party Electro bass / Tension Drone).
   * **2 Lợi ích vượt trội:** Nặng **0KB** (không làm chậm tải trang 4G) và **100% Không Bản Quyền (Royalty-Free / DMCA-Safe)** — Streamer mở trên TikTok/YouTube/OBS thoải mái không bao giờ bị tắt tiếng hay đánh gậy bản quyền!
3. **Smart Audio Routing:** Khi có màn hình TV `/screen/[code]` kết nối và bật âm thanh (`hasScreenAudio: true`), điện thoại của các người chơi trong phòng tự động chuyển sang chế độ **Chỉ Rung** để chống vọng âm chói tai (vẫn có thể bật lại thủ công trong `AudioController`).

### 4.3. Mobile WebView (Zalo/Messenger), TV 16:9 & Xuất Ảnh Story 9:16
* **Mobile & WebView:** Vùng thao tác chính đặt trọn ở 1/3 dưới màn hình (`pb-[max(1rem,env(safe-area-inset-bottom))]`), nút cao `>= 48px`, `height: 100dvh; overscroll-behavior: none`, chỉ animate `transform` & `opacity` giữ 60fps ổn định.
* **TV / Livestream (`/screen/[code]`):** Bố cục 16:9 đại cảnh đọc rõ từ xa 3m + mưa Reaction đường cong Bézier + nút **Livestream Safe Overlay** che Mã phòng & QR Code trên sóng trực tiếp.
* **Bảng Phong Thần & Story 9:16:** Trao 5 danh hiệu hài hước cuối ván; dùng `modern-screenshot` xuất ảnh dọc `1080x1920` mang dấu ấn **LẬT KÈO**, hỗ trợ `navigator.share` đăng thẳng Story chỉ với 1 chạm.

---

## 5. Kiến trúc Code, Data Models, API Contracts & Bảo mật Firestore

### 5.1. TypeScript Data Models (`shared/types/game.ts`)
```ts
export type TableType = 'deck' | 'kings_cup'
export type DeckFilter = 'classic' | 'truth_or_drink' | 'do_or_drink'
export type VibeLevel = 'chill' | 'party' | 'couple' | 'spicy_18'
export type PenaltyType = 'alcohol_25' | 'alcohol_50' | 'alcohol_100' | 'non_alcohol' | 'dare_penalty'
export type CardType = 'truth' | 'dare' | 'function' | 'global_rule' | 'group' | 'duel' | 'time_bomb'
export type FunctionEffect = 'shield' | 'reverse' | 'soulmate'
export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs'
export type CardRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'
export type KingsCupAction = 'everyone' | 'pick_one' | 'self' | 'guys' | 'girls' | 'mate' | 'new_rule' | 'question_master' | 'king_cup'

export interface KingsCupRuleConfig {
  rank: CardRank
  title: string
  content: string
  action: KingsCupAction
}

export interface Card {
  id: string
  type: CardType
  vibe: VibeLevel
  intensity: 1 | 2 | 3
  title: string
  content: string             // Hỗ trợ: {player}, {nextPlayer}, {randomPlayer}, {oppositeGender}
  penaltyWeight?: 1 | 2 | 3
  requiresVote?: boolean
  timerSeconds?: number
  durationTurns?: number
  functionEffect?: FunctionEffect
  isAiGenerated?: boolean
  suit?: CardSuit
  rank?: CardRank
  kingsCupAction?: KingsCupAction
}

export interface CustomDeck {
  id: string
  shareCode?: string          // Mã 6 ký tự nếu đã xuất bản chia sẻ
  name: string
  description: string
  vibe: VibeLevel
  cards: Card[]
  createdAt: number
}

export interface SharedDeckDoc {
  code: string
  name: string
  description: string
  vibe: VibeLevel
  authorName: string
  cards: Card[]               // Tối đa 60 thẻ đã qua Zod sanitize
  createdAt: number
  expiresAt: Date             // TTL + 30 ngày
}

export interface Player {
  id: string
  name: string
  avatar: string
  gender?: 'male' | 'female' | 'other'
  isNonAlcohol: boolean
  customPenaltyText?: string
  status: 'active' | 'paused' | 'quit'
  isOnline: boolean
  joinedAt: number
  shields: number
  stats: {
    penaltiesTaken: number
    tasksCompleted: number
    shieldsUsed: number
    votesAgainstReceived: number
    reactionsReceived: number
  }
}

export interface LinkedPair {
  id: string
  playerIds: [string, string]
  remainingTurns: number
}

export interface ActiveRule {
  id: string
  cardId: string
  title: string
  text: string
  authorName?: string
  remainingTurns: number
}

export interface VoteSession {
  voteId: string
  cardId: string
  targetPlayerId: string
  durationMs: number          // 8000ms đếm ngược cục bộ tại mỗi client
  votes: Record<string, 'pass' | 'fail'>
}

export interface GameRoom {
  id: string
  hostId: string
  hasScreenAudio: boolean
  status: 'lobby' | 'playing' | 'finished'
  config: {
    tableType: TableType
    deckFilter: DeckFilter
    vibe: VibeLevel
    deckSize: 25 | 40 | 60
    defaultPenalty: PenaltyType
    kingsCupCustomRules?: Partial<Record<CardRank, Pick<KingsCupRuleConfig, 'title' | 'content'>>>
  }
  playersMap: Record<string, Player>
  playerOrder: string[]
  turnDirection: 1 | -1
  deckSeed: number
  excludedCardIds: string[]
  aiCards: Card[]
  customCards: Card[]
  hotCardsQueue: Card[]
  currentTurnUid: string
  currentCardIndex: number
  isCardFlipped: boolean
  activeTimer: { id: string; seconds: number; startedByUid: string } | null
  activeVote: VoteSession | null
  activeRules: ActiveRule[]
  linkedPairs: LinkedPair[]
  kingsCupDrawnKings: number
  lastReaction: { id: string; emoji: string; senderName: string } | null
  turnUpdatedAt: number
  updatedAt: number
  expiresAt: Date             // TTL + 6 giờ
}
```

### 5.2. Hợp Đồng Server API (`server/api/*`)
| Endpoint | Input (`zod` validated) | Bảo mật & Xử lý | Output |
| :--- | :--- | :--- | :--- |
| `POST /api/rooms/create` | `{ hostUid, hostProfile, config, customCards? }` | Kiểm tra `hostUid`, giới hạn `customCards <= 60`, sinh mã 6 ký tự từ `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (retry tối đa 3 lần nếu trùng), gắn `expiresAt = now + 6h`. | `{ roomCode: string }` |
| `POST /api/ai/generate-deck` | `{ purpose: 'opening' \| 'hot_card' \| 'studio', vibe, prompt, playerNames?, count, turnstileToken }` | Xác thực Turnstile + HMAC Cookie (5 lượt/ngày, cooldown 60s cho `hot_card`) + Firestore IP Quota (15 lượt/IP/ngày) → Chạy chuỗi AI 7 bước. | `{ cards: Card[], source: 'gemini' \| 'groq' \| 'openrouter' \| 'static', remainingQuota: number }` |
| `POST /api/decks/share` | `{ name, description, vibe, authorName, cards, turnstileToken }` | Xác thực Turnstile + IP Quota (5 mã/IP/ngày) + Zod sanitize `cards` (`1..60` thẻ) → Lưu `shared_decks/{code}` với `expiresAt = now + 30d`. | `{ shareCode: string, shareUrl: string }` |

*(Khi bạn bè mở `/studio?import=CODE`, client chỉ cần gọi `getDoc(doc(db, 'shared_decks', CODE))` trực tiếp qua Firestore SDK sau khi Silent Anonymous Auth — nhanh tức thì và không tốn tài nguyên Vercel Serverless!).*

### 5.3. Quy Tắc Bảo Mật Firestore (`firestore.rules`)
```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // 1. Phòng chơi Multiplayer: Chặn quét danh sách phòng (list: false), chỉ cho get đúng mã
    match /rooms/{roomCode} {
      allow get: if request.auth != null;
      allow list, create, delete: if false;

      allow update: if request.auth != null && (
        request.auth.uid == resource.data.hostId ||
        (resource.data.status == 'lobby' && resource.data.playerOrder.size() < 16) ||
        (request.auth.uid in resource.data.playersMap)
      ) && request.resource.data.hostId == (
        request.auth.uid == resource.data.hostId
          ? request.resource.data.hostId
          : (resource.data.playersMap[resource.data.hostId].isOnline == false
              ? request.auth.uid
              : resource.data.hostId)
      );
    }

    // 2. Bộ bài chia sẻ 1 chạm: Ai biết đúng mã 6 ký tự được đọc về máy; chỉ Server API được tạo
    match /shared_decks/{shareCode} {
      allow get: if request.auth != null;
      allow list, create, update, delete: if false;
    }

    // 3. Bảng đếm Quota AI & Share theo IP: Đóng hoàn toàn với client, chỉ Firebase Admin SDK đọc/ghi
    match /ai_quotas/{docId} {
      allow read, write: if false;
    }
  }
}
```

### 5.4. Cấu trúc Thư mục Dự án (Nuxt 4)
```text
Drinking-Card-Game/
├── app/
│   ├── assets/
│   │   ├── css/main.css                  # Tailwind v4 + @nuxt/ui + Dynamic Theme Variables
│   │   └── sounds/                       # Audio sprite SFX nén nhẹ (< 200KB)
│   ├── components/
│   │   ├── game/
│   │   │   ├── PlayingCard.vue           # Thẻ 3D + Gesture Swipe + Holographic Shimmer
│   │   │   ├── TurnInterstitial.vue      # Màn hình chờ chuyền máy (1 máy)
│   │   │   ├── VoteModal.vue             # Bỏ phiếu 8s cục bộ + Hòa là Phạt + Host Override
│   │   │   ├── TimerOverlay.vue          # Đồng hồ chủ động & Time Bomb + Nhịp tim 3s cuối
│   │   │   ├── KingsCupRing.vue          # Vòng tròn 52 lá bài Tây + Cốc Vua + Đếm 4 lá K
│   │   │   ├── KingsCupRuleModal.vue     # Popup nhập Luật Vua (lá J) / Chọn Cạ cứng (lá 8)
│   │   │   ├── ActiveRulesBar.vue        # Thanh ghim Luật Ngầm, Thánh Hỏi (Q) & Cạ Cứng
│   │   │   ├── GroupPenaltyPicker.vue    # Chọn nhanh người chịu phạt cho GROUP/DUEL/King's Cup
│   │   │   ├── ShieldPromptModal.vue     # Hỏi dùng Kim Bài Miễn Tử trước khi nhận phạt
│   │   │   ├── PlayerDrawer.vue          # Thêm người / Tạm nghỉ / Đầu hàng / Chỉnh Không cồn
│   │   │   ├── ReactionOverlay.vue       # Icon bay đường cong Bézier (throttled 1.5s)
│   │   │   └── EndGameAwards.vue         # Bảng Phong Thần + Xuất ảnh Story 9:16
│   │   ├── lobby/
│   │   │   ├── ModeSelector.vue          # Chọn Bàn Thẻ Tiệc / King's Cup, Vibe, DeckSize, Không Cồn
│   │   │   ├── KingsCupRulesEditor.vue   # Xem / Tùy chỉnh nhanh luật 13 lá A->K (lưu localStorage)
│   │   │   ├── AgeGateModal.vue          # Xác nhận đủ 18 tuổi cho chế độ Spicy 18+
│   │   │   ├── PlayerSetup.vue           # Nhập tên, Avatar, Giới tính, Không cồn + Hội nhóm quen
│   │   │   ├── AiPromptModal.vue         # AI chế bài đầu ván / Chế kèo nóng + Turnstile
│   │   │   └── QrInviteModal.vue         # Mã phòng + QR client-side + Link mở TV Screen
│   │   ├── studio/
│   │   │   ├── CardVisualEditor.vue      # Form sửa thẻ + thanh chèn nhanh biến {player}
│   │   │   └── DeckShareModal.vue        # Tạo Link/QR/Mã 6 ký tự gửi Zalo + Xuất/Nhập JSON
│   │   └── ui/
│   │       ├── AmbientBackground.vue     # Nền ánh sáng tiệc đêm tối ưu GPU
│   │       └── AudioController.vue       # Tách riêng nút SFX, nút BGM (DMCA-safe) & Smart Routing
│   ├── composables/
│   │   ├── useGameEngine.ts              # Máy trạng thái trung tâm cho cả Local & Multiplayer
│   │   ├── useFirebaseRoom.ts            # Silent Auth + Firestore Sync + AFK Skip + Host Takeover
│   │   ├── useSoundAndHaptics.ts         # Kênh SFX + Kênh Procedural BGM + Vibration + Wake Lock
│   │   └── useSeededShuffle.ts           # Mulberry32 + Pacing Engine + Deterministic Variable Parser
│   ├── data/
│   │   ├── decks/
│   │   │   ├── chill.ts                  # >= 80 lá độc bản
│   │   │   ├── party.ts                  # >= 90 lá độc bản
│   │   │   ├── couple.ts                 # >= 75 lá độc bản
│   │   │   ├── spicy-18.ts               # >= 75 lá độc bản
│   │   │   └── kings-cup.ts              # 13 luật chuẩn VN (A->K) + hàm sinh đủ 52 lá 4 chất
│   │   └── penalties.ts                  # >= 45 biến thể hình phạt (Có cồn / Không cồn / Vận động)
│   ├── pages/
│   │   ├── index.vue                     # Landing Page thương hiệu LẬT KÈO
│   │   ├── setup.vue                     # Thiết lập bàn chơi 1 máy / tạo phòng Multiplayer
│   │   ├── studio.vue                    # Custom Deck Studio + Tự động nhận link ?import=CODE
│   │   ├── play/local.vue                # Bàn chơi 1 máy (100% Offline)
│   │   ├── room/[code].vue               # Phòng chờ & Bàn chơi Multiplayer
│   │   └── screen/[code].vue             # Màn hình TV / Tabletop / Livestream 16:9
│   └── stores/
│       ├── gameStore.ts                  # Pinia store điều phối bàn chơi
│       └── userLocalStore.ts             # Hồ sơ, Hội nhóm quen, Lịch sử bài, Custom Decks, Luật King's Cup
├── shared/
│   ├── types/game.ts                     # TypeScript models dùng chung Client & Server
│   └── schemas/gameSchemas.ts            # Zod schemas cho AI Output, Custom Deck Import & Server APIs
├── server/
│   ├── api/
│   │   ├── ai/generate-deck.post.ts      # Turnstile + Cookie HMAC + IP Quota + 7-Step AI Cascade
│   │   ├── decks/share.post.ts           # Xuất bản bộ bài chia sẻ 1 chạm (TTL 30 ngày)
│   │   └── rooms/create.post.ts          # Khởi tạo phòng chuẩn schema (TTL 6 giờ)
│   └── utils/
│       ├── firebaseAdmin.ts              # Singleton Firebase Admin SDK
│       ├── rateLimit.ts                  # HMAC Signed Cookie + Firestore Daily IP-Hash Quota
│       ├── turnstile.ts                  # Xác thực Cloudflare Turnstile token
│       └── aiFallback.ts                 # Gemini (3.8 -> 3.5-lite) -> Groq (120b -> 20b) -> OpenRouter -> Static
├── tests/
│   ├── deckContent.test.ts               # Kiểm định >= 320 lá độc bản, 0 trùng lặp, đúng cú pháp tag
│   ├── useSeededShuffle.test.ts          # Kiểm định tỷ lệ 20/50/30, chống lặp bài & đồng bộ đa máy
│   ├── useGameEngine.test.ts             # Kiểm định Đảo chiều, Cạ cứng, Khiên, King's Cup, Rời bàn
│   └── aiSchemaAndRateLimit.test.ts      # Kiểm định Zod sanitizer, lọc từ cấm & chữ ký HMAC
├── nuxt.config.ts
├── firestore.rules
└── vercel.json
```

---

## 6. Lộ Trình Triển Khai Chi Tiết Từng Task (3 Phases — Checklist Thực Thi)

### Phase 1: Core Engine, Kho 320+ Lá Bài, Chơi 1 Máy & King's Cup *(100% Offline)*
- [ ] **Task 1 — Khởi tạo Nền tảng, Cấu hình Nuxt 4 & Design System LẬT KÈO:**
  * Cài đặt đầy đủ dependencies (`@nuxt/ui`, `tailwindcss`, `@pinia/nuxt`, `pinia-plugin-persistedstate`, `gsap`, `@vueuse/core`, `@vueuse/gesture`, `canvas-confetti`, `howler`, `qrcode`, `modern-screenshot`, `firebase`, `firebase-admin`, `@google/genai`, `zod`, `nuxt-gtag`, `vitest`).
  * Cấu hình `nuxt.config.ts` (`runtimeConfig`, font tiếng Việt *Be Vietnam Pro*, SEO meta **LẬT KÈO**, `100dvh` viewport) và `app/assets/css/main.css` (Dynamic Theme CSS variables cho 4 Vibe + King's Cup, khóa pull-to-refresh, `safe-area-inset`).
  * Xây dựng `AmbientBackground.vue` và `shared/types/game.ts` + `shared/schemas/gameSchemas.ts`.
- [ ] **Task 2 — Thuật toán Pacing Shuffle & Kho Nội Dung 320+ Lá Bài Độc Bản:**
  * Xây dựng `useSeededShuffle.ts` (`mulberry32`, `buildPacedDeck` chuẩn `20/50/30` ưu tiên bài `fresh`, `resolveCardVariables` tất định kèm fallback giới tính).
  * Biên soạn hoàn chỉnh `chill.ts` (`>= 80 lá`), `party.ts` (`>= 90 lá`), `couple.ts` (`>= 75 lá`), `spicy-18.ts` (`>= 75 lá`), `kings-cup.ts` (`13 luật chuẩn VN` + bộ sinh 52 lá 4 chất) và `penalties.ts` (`>= 45` mẫu câu phạt Có cồn / Không cồn / Vận động).
  * Viết và chạy pass `tests/useSeededShuffle.test.ts` & `tests/deckContent.test.ts`.
- [ ] **Task 3 — Máy Trạng Thái Ván Chơi (`useGameEngine`, `gameStore`, `userLocalStore`):**
  * Cài đặt toàn bộ luật xử lý vòng lượt, `turnDirection` (Đảo chiều), `shields` (Kim bài miễn tử), `linkedPairs` (Cạ cứng phạt liên đới & tự gỡ khi rời bàn), `activeRules` (Luật ngầm & Luật Vua đếm lùi), `kingsCupDrawnKings` (Nổ Cốc Vua ở lá K thứ 4), Thêm người / AFK / Đầu hàng giữa ván, tính toán 5 danh hiệu Bảng Phong Thần và khóa chống bấm đúp `isProcessing`.
  * Viết và chạy pass `tests/useGameEngine.test.ts`.
- [ ] **Task 4 — Hệ thống Âm thanh 2 Kênh (`SFX` + `DMCA-Safe BGM`), Vật lý Thẻ 3D & Timer:**
  * Xây dựng `useSoundAndHaptics.ts` (7 hiệu ứng SFX + Procedural Ambient BGM tắt mặc định trên mobile + iOS Audio Unlock + Web Vibration + Screen Wake Lock) và `AudioController.vue`.
  * Xây dựng `PlayingCard.vue` (GSAP 3D Flip + Drag/Swipe Physics + Holographic Shimmer), `TimerOverlay.vue` (chủ động bấm giờ, ép giờ 5/10/15s, Bom hẹn giờ, nhịp tim 3s cuối) và `KingsCupRing.vue`.
- [ ] **Task 5 — Đóng gói Luồng Chơi 1 Máy, King's Cup & Xuất Ảnh Story 9:16:**
  * Xây dựng `index.vue`, `setup.vue` (`ModeSelector`, `AgeGateModal`, `KingsCupRulesEditor`, `PlayerSetup` lưu Hội nhóm quen), `play/local.vue`, `TurnInterstitial.vue`, `ActiveRulesBar.vue`, `KingsCupRuleModal.vue`, `GroupPenaltyPicker.vue`, `ShieldPromptModal.vue`, `PlayerDrawer.vue` và `EndGameAwards.vue` (xuất/chia sẻ ảnh PNG `1080x1920`).
  * **🎯 Cổng kiểm định Phase 1:** `npx vitest run` & `npx nuxt typecheck` PASS 100%; chơi mượt 60fps cả 2 kiểu bàn khi ngắt mạng.

### Phase 2: Multiplayer Realtime (Firebase) & Màn Hình TV / Livestream 16:9
- [ ] **Task 6 — Hạ tầng Firebase Admin, Tạo Phòng & Quy tắc Bảo mật `firestore.rules`:**
  * Xây dựng `server/utils/firebaseAdmin.ts`, `POST /api/rooms/create` và file `firestore.rules` (chặn `list` quét phòng, bảo vệ quyền Host và mở đọc `shared_decks/{code}`).
  * Xây dựng plugin/composable Firebase Client chạy ngầm `signInAnonymously()` + `useFirebaseRoom.ts` (cập nhật `playersMap` bằng dot-notation, Reconnect bằng `auth.uid`, `visibilitychange` status, **Host Skip AFK 20s** & **Host Takeover 30s**).
- [ ] **Task 7 — Phòng Chờ QR, Đồng bộ Bàn chơi Đa thiết bị, Vote 8s & Reaction:**
  * Xây dựng `QrInviteModal.vue`, `/room/[code].vue`, đồng bộ lật thẻ 3D & Timer đa máy, `VoteModal.vue` (8s đếm ngược cục bộ + Hòa là Phạt + công khai người bấm Phạt + Host chốt nhanh) và `ReactionOverlay.vue` (throttle `1.5s`).
- [ ] **Task 8 — Màn hình Chung TV / Livestream `/screen/[code]`:**
  * Xây dựng giao diện 16:9 Game Show đại cảnh, tích hợp **Livestream Safe Overlay** che Mã phòng/QR, gợi ý bật kênh **BGM không bản quyền** và kích hoạt **Smart Audio Routing** tự động chuyển điện thoại người chơi sang chế độ Chỉ Rung.
  * **🎯 Cổng kiểm định Phase 2:** Mô phỏng 4 người chơi + 1 màn hình TV; kiểm tra F5 giữa ván, 4 người bấm Vote đồng thời, Cạ cứng rời bàn và Host mất mạng chuyển quyền chủ phòng.

### Phase 3: AI 7 Bước Bất Tử, Custom Deck Studio Chia Sẻ 1 Chạm & Build Production
- [ ] **Task 9 — Lá chắn Rate Limit 3 Lớp & AI Engine 7 Bước:**
  * Xây dựng `turnstile.ts`, `rateLimit.ts` (HMAC Signed Cookie + Firestore Daily IP-Hash Quota), `aiFallback.ts` (Gemini 3.8 → Gemini 3.5 Lite → Groq 120B → Groq 20B → OpenRouter Free → Zod Sanitizer → Static Smart Matcher) và `POST /api/ai/generate-deck`.
  * Tích hợp `AiPromptModal.vue` cho cả **Sinh bài đầu ván** lẫn nút **⚡ AI Chế Kèo Nóng** ngay trong bàn chơi.
  * Viết và chạy pass `tests/aiSchemaAndRateLimit.test.ts`.
- [ ] **Task 10 — Custom Deck Studio (`/studio`) & Chia sẻ Link/Mã 1 Chạm qua Zalo:**
  * Xây dựng `POST /api/decks/share`, trang `/studio.vue`, `CardVisualEditor.vue` và `DeckShareModal.vue`.
  * Hoàn thiện trọn bộ: AI sinh nháp bộ bài theo câu chuyện nhóm → sửa trực tiếp từng thẻ → Lưu `localStorage` → **Tạo Link/QR/Mã 6 ký tự (`/studio?import=CODE`) mở 1 chạm từ Zalo** + **Xuất/Nhập file `.json` offline** → Nạp thẳng vào bàn 1 máy và phòng Multiplayer.
- [ ] **Task 11 — Tổng kiểm tra Chất lượng, SEO/OG, PWA & Production Build:**
  * Cấu hình Web App Manifest & Icons thương hiệu **LẬT KÈO**, OG Meta chia sẻ mạng xã hội, `nuxt-gtag`, `vercel.json`.
  * Rà soát toàn bộ responsive mobile, Zalo/Messenger WebView, Empty/Error states và chạy cổng nghiệm thu cuối: `npx vitest run` + `npx nuxt typecheck` + `npm run build`.

---

## 7. Tiêu Chuẩn Chất Lượng Code & Cam Kết Nghiệm Thu (Anti-Sloppy Definition of Done)

Toàn bộ quá trình code bắt buộc tuân thủ 6 tiêu chuẩn cứng sau — không có ngoại lệ:

1. **Không Placeholder — Không Tính Năng Giả:**
   * Tuyệt đối không để lại `TODO`, dữ liệu mẫu sơ sài, nút bấm trang trí không có sự kiện, hoặc `alert()` tạm bợ. Mọi luồng (Khiên miễn tử, Đảo chiều, Cạ cứng, Đổi luật King's Cup, Link chia sẻ bộ bài 1 chạm, Xuất/Nhập JSON, Xuất ảnh Story 9:16, Chế kèo nóng) đều hoạt động trọn vẹn đầu–cuối.
2. **Chất Lượng Nội Dung >= 320 Lá Bài Được Kiểm Chứng Tự Động:**
   * `tests/deckContent.test.ts` kiểm tra cứng: tổng thẻ gốc `>= 320`, **0 thẻ trùng nội dung**, phân bổ đủ 4 Vibe & 3 bậc `intensity`, mọi biến `{...}` đúng cú pháp 100%, câu chữ tiếng Việt tự nhiên, sắc sảo, không phản cảm.
3. **TypeScript Strict 100% & Xác Thực Biên Dữ Liệu (`zod`):**
   * Pass `npx nuxt typecheck` với **0 lỗi**; cấm dùng `any` / `@ts-ignore` che giấu lỗi.
   * Mọi dữ liệu từ bên ngoài (output AI, file `.json` người dùng tải lên, dữ liệu `shared_decks`, body gọi Server API) đều phải đi qua `zod` schema kèm thông báo tiếng Việt thân thiện.
4. **Chống Lỗi Thao Tác Lúc Say (Drunk-Proof UX):**
   * Khóa chống bấm đúp (`isProcessing` lock) trên mọi nút lật bài, chuyển lượt, bỏ phiếu và gọi AI.
   * Đầy đủ trạng thái Loading, Empty và Error (VD: nhập sai mã phòng / phòng đã hết hạn 6h / mã chia sẻ bộ bài không tồn tại đều có màn hình thông báo đẹp và nút điều hướng rõ ràng).
5. **Âm Thanh 2 Kênh & Hiệu Ứng Hoạt Động Thật 100%:**
   * Không trỏ link âm thanh/ảnh ra CDN ngoài dễ chết link; kênh SFX không cắt nhạc Spotify của điện thoại, kênh BGM 100% không dính bản quyền Livestream.
6. **Cổng Nghiệm Thu Cuối Cùng (Final Build Gate):**
   * Chỉ coi là hoàn thành khi cả 3 lệnh `npx vitest run`, `npx nuxt typecheck` và `npm run build` đều **PASS 100%**.
