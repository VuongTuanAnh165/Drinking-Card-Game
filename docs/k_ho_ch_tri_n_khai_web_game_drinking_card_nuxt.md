# Master Implementation Plan: LẬT KÈO — Web Game Drinking Card (Nuxt 4 + Vercel)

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

### 2.1. Tech Stack Chuẩn Hóa
* **Framework:** **Nuxt 4 (`^4.7.1`)** (Vue 3.5+, TypeScript Strict, Nitro preset `vercel`).
* **UI & Styling:** **Tailwind CSS v4** + **`@nuxt/ui` v4** (chỉ dùng cho Modal/Drawer/Toast nền tảng; toàn bộ Bàn chơi, Thẻ bài 3D, Nút bấm xúc giác thiết kế **Custom Game UI** chuẩn Neon Tabletop, tối ưu Dark Mode, `safe-area-inset` & vùng chạm ngón cái).
* **State & Persistence:** **Pinia** + `pinia-plugin-persistedstate`.
* **Animation & Physics (Chuẩn 60fps):**
  * **GSAP:** Lật bài 3D (`rotateY`), xào bài, rung chấn màn hình (`screen shake`), hiệu ứng đồng hồ nhịp tim.
  * **@vueuse/gesture:** Kéo/vuốt lá bài mượt theo ngón tay (velocity, tilt nghiêng 3D, lực đàn hồi spring-back khi chưa đủ ngưỡng lật).
  * **canvas-confetti:** Pháo giấy giới hạn hạt (`particleCount <= 60`, `disableForReducedMotion: true`) tối ưu GPU mobile.
* **Âm thanh, Rung & Tiện ích:**
  * **Hybrid Sound Engine (`Howler.js` + Web Audio API Synthesizer):** Kết hợp âm thanh đóng gói nội bộ nhẹ (`< 200KB`) và bộ tổng hợp âm thanh Web Audio dự phòng cho 7 SFX cốt lõi (`flip`, `swipe`, `tick`, `heartbeat`, `alarm-boom`, `clink`, `fanfare`) — độ trễ `< 10ms`, **0 phụ thuộc link CDN ngoài**.
  * **Web Vibration API** + **Screen Wake Lock API** (chống tắt màn hình).
  * **`qrcode`** (vẽ QR mời vào phòng ngay tại trình duyệt) + **`modern-screenshot`** (xuất ảnh Story 9:16 PNG sắc nét trên cả iOS Safari & Android).
* **Realtime & Auth:** **Firebase JS SDK** (`firebase/auth` Anonymous + `firebase/firestore`) + **`firebase-admin`** (Server Nitro API).
* **Bảo mật, Kiểm thử & Đo lường:** **Cloudflare Turnstile** + **Google Analytics 4 (`nuxt-gtag`)** + **Vitest** + **`zod`**.

### 2.2. Chuỗi AI Bất Tử 7 Bước (Multi-Provider & Multi-Model Cascade)
Để tận dụng tối đa 3 API Key trong `.env` (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`) và đảm bảo phản hồi nhanh `< 3s` trên bàn tiệc mà không bao giờ chết tính năng AI khi 1 model chạm giới hạn Rate Limit (`429`) hoặc bảo trì (`503`):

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
 │  (Mọi JSON trả về từ bước 1->5 đều đi qua bước [6])
 ▼
[6] Zod Schema Validator & Safety Sanitizer (Kiểm tra cấu trúc thẻ, chuẩn hóa biến {player}, lọc từ cấm)
 │  (Nếu tất cả mạng ngoài đứt hoặc JSON không hợp lệ)
 ▼
[7] Static Smart Matcher (Lọc thông minh 10-12 lá từ kho 320+ bài tĩnh theo Vibe -> 100% không bao giờ báo lỗi!)
```

*Lưu ý kỹ thuật:* `GEMINI_API_KEY` định dạng mới `AQ.*` bắt buộc gọi qua SDK chính thức **`@google/genai`** với cấu hình `responseMimeType: 'application/json'` và tắt suy luận rườm rà để trả kết quả tức thì.

### 2.3. Chuẩn Hóa Biến Môi Trường (`.env` → `nuxt.config.ts`)
| Nhóm | Biến trong `.env` | Vai trò & Lưu ý |
| :--- | :--- | :--- |
| **AI Engine (Server)** | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Chỉ nạp vào phần private của `runtimeConfig` trên Nitro Server; tuyệt đối không lộ xuống client bundle. |
| **Firebase Client (Public)** | `NUXT_PUBLIC_FIREBASE_API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `APP_ID` | Dùng cho Anonymous Auth & Firestore Realtime Listener ở client. |
| **Firebase Admin (Server)** | `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Tự động `.replace(/\\n/g, '\n')` khi khởi tạo Singleton Admin SDK để tạo phòng & quản lý IP Quota AI. |
| **Bảo mật & SEO** | `NUXT_PUBLIC_SITE_URL`, `NUXT_PUBLIC_TURNSTILE_SITE_KEY`, `NUXT_TURNSTILE_SECRET_KEY`, `HMAC_SECRET_KEY`, `NUXT_PUBLIC_GTAG_ID` | **Lưu ý:** Key Turnstile `1x0000...AA` hiện là Dummy Test Key của Cloudflare cho Local Dev; khi lên Vercel Production phải thay bằng key thật. |

### 2.4. Bảng Bảo vệ Hạn mức Miễn phí (Free-Tier Fortress)
| Dịch vụ | Kiến trúc tối ưu thực chiến | Cơ chế chống vượt Quota & chống phá hoại |
| :--- | :--- | :--- |
| **Static Data (TS)** | **320+ lá bài độc bản**, bộ 52 lá King's Cup (13 luật), 45+ biến thể hình phạt. | **0 chi phí DB**, chơi 1 máy 100% offline / PWA. |
| **Firebase Firestore** (20k writes / 50k reads/ngày) | **1 Document / 1 Phòng (`rooms/{code}`)** dùng `playersMap` (Object theo `uid`) + `playerOrder` để update bằng dot-notation không đụng độ. Dùng `deckSeed` để các máy tự xào bài khớp nhau 100%. | **0 polling heartbeat Presence** (tránh đốt hàng vạn writes/giờ); thay bằng `visibilitychange`/`pagehide` (1 write khi ẩn app) + nút **Host Skip AFK (20s)** & **Host Takeover (30s)**. Throttle Reaction `1.5s/lần`. Bật **Firestore TTL Policy** trên trường `expiresAt` (+6 giờ) tự dọn phòng rác miễn phí. |
| **AI APIs** | Sinh bài đầu ván (10–12 lá), nút *AI Chế Kèo Nóng*, và *Custom Deck Studio*. | **Bảo vệ 3 lớp:** (1) Token **Cloudflare Turnstile** dùng 1 lần + (2) **HMAC Signed Cookie** giới hạn 5 lượt/ngày/trình duyệt & Cooldown 60s + (3) **Firestore Daily IP-Hash Quota** (`ai_quotas/{YYYY-MM-DD}_{ipHash}`, tối đa 15 lượt/IP/ngày — chặn triệt để `curl`/xóa cookie). |
| **Vercel Serverless** | Hosting SSR/SPA & Nitro API routes (`/api/rooms/create`, `/api/ai/generate-deck`). | Stateless 100%; validate body bằng `zod` (prompt `<= 200 ký tự`); tổng thời gian xử lý API luôn `< 8s`. |

---

## 3. Hệ thống Kịch bản & Cơ chế Gameplay Hoàn Chỉnh

### 3.1. Cơ chế "Không Uống Cồn" 2 Tầng (Thực tế & Linh hoạt)
* **Tầng 1 — Luật chung của Phòng (Room Default):** Khi tạo bàn, Host chọn hình phạt mặc định:
  * `🍻 Có cồn` (Nhấp môi 25% / Nửa ly 50% / Cạn ly 100%).
  * `🧋 Không cồn` (Nước ngọt, trà sữa, nước lọc, nước chanh).
  * `🏋️ Thử thách vận động / Troll` (Hít đất, squat, hát chay 1 câu, làm mặt xấu).
* **Tầng 2 — Tùy chỉnh từng Cá nhân (Player Override):** Mỗi người chơi có thể gạt nút **"Tôi không uống cồn"** và chọn/gõ nhanh hình phạt riêng (VD: *"Uống 1 ngụm nước lọc"* hoặc *"Squat 5 cái"*).
* **Hiển thị thông minh:** Khi người đó bị phạt (kể cả phạt liên đới do *Cạ cứng* hay *Cả bàn*), giao diện tự động đổi chữ và icon sang `🥤` / `🏋️` đúng theo cài đặt cá nhân của họ, trong khi người khác vẫn hiện mức cồn bình thường.

### 3.2. Hai Kiểu Bàn Chơi Độc Lập (`TableType`)

#### Kiểu 1 — Bàn Thẻ Tiệc (`deck`: 320+ Lá Bài Tiếng Việt Độc Bản)
* **Bộ lọc lối chơi (`DeckFilter`):** `Tổng hợp (Classic - Đủ 7 loại thẻ)` | `Thật hay Uống (Truth Focus)` | `Thách hay Uống (Dare Focus)`.
* **Độ dài ván chơi (`deckSize`):** `Nhanh (25 lá ~ 15p)` | `Tiêu chuẩn (40 lá ~ 30p)` | `Tới bến (60 lá ~ 45p+)`.
* **4 Cấp độ Vibe & Chỉ tiêu Nội dung Tối thiểu (Không trùng lặp):**
  1. **Làm quen (`chill` — >= 80 lá):** Phá băng vui vẻ, câu chuyện đời thường hài hước, phù hợp đồng nghiệp & bạn mới.
  2. **Hội bạn thân (`party` — >= 90 lá):** Cà khịa, bóc phốt vui, gọi điện/nhắn tin thử thách, phản xạ lầy lội.
  3. **Cặp đôi (`couple` — >= 75 lá):** Kết nối cảm xúc, kỷ niệm, thấu hiểu, skinship nhẹ nhàng (nhìn mắt 15s, nắm tay, khen thật lòng). Hỗ trợ tốt cho cả 2 người lẫn nhóm nhiều cặp đôi (Double Date).
  4. **18+ Tinh tế (`spicy_18` — >= 75 lá):** Có popup xác nhận đủ 18 tuổi trước khi mở. Khai thác chuyện tình trường, gu bí mật, rung động "đỏ mặt", skinship lịch sự có chừng mực (hôn má/trán/tay, thì thầm vào tai). **Tuyệt đối không thô tục, không khiêu dâm.**

#### Kiểu 2 — Bàn Cốc Vua (`kings_cup`: 52 Lá Bài Tây + Tích Hợp Hệ Thống Tự Động)
Phương án tối ưu nhất cho bàn tiệc Việt Nam: **Mặc định vào chơi ngay với Bộ Luật 13 Lá Chuẩn Việt Nam** (được tự động hóa trạng thái trong Engine chứ không chỉ hiện chữ suông), đồng thời ở màn hình Setup có nút thu gọn **"⚙️ Xem / Đổi luật 13 lá"** cho phép nhóm có "luật làng" riêng sửa nhanh từng lá và lưu vào `localStorage`:

| Lá bài | Tên Luật Chuẩn VN | Nội dung & Cơ chế Tương tác Hệ thống trên UI |
| :---: | :--- | :--- |
| **A** | **Thác Đổ (Waterfall)** | Cả bàn cùng uống nối đuôi bắt đầu từ người rút; người trước chưa dừng thì người sau chưa được hạ ly! *(UI cộng thống kê cả bàn)*. |
| **2** | **Chỉ Định (For You)** | Chỉ định 1 người bất kỳ trên bàn chịu phạt. *(UI mở chọn nhanh 1 avatar để ghi nhận phạt)*. |
| **3** | **Tự Phạt (For Me)** | Người rút lá này tự chịu 1 hình phạt. *(UI cộng phạt trực tiếp cho người rút)*. |
| **4** | **Chạm Bàn (Floor)** | Ai đặt tay xuống mặt bàn chậm nhất chịu phạt! *(UI chọn nhanh người chậm nhất)*. |
| **5** | **Anh Em (Guys)** | Toàn bộ con trai trên bàn cùng chịu phạt! *(UI tự lọc người chơi `gender === 'male'` để cộng phạt, hoặc chọn tay nếu chưa khai giới tính)*. |
| **6** | **Chị Em (Girls)** | Toàn bộ con gái trên bàn cùng chịu phạt! *(UI tự lọc `gender === 'female'` hoặc chọn tay)*. |
| **7** | **Bầu Trời (Heaven)** | Tất cả giơ tay chỉ lên trời — ai giơ chậm nhất chịu phạt! *(UI chọn nhanh người thua)*. |
| **8** | **Cạ Cứng (Mate)** | **Tích hợp Engine:** Chọn 1 người làm Cạ cứng trong 4 lượt (`linkedPairs`) — người này bị phạt thì người kia tự động chịu phạt theo! |
| **9** | **Nối Từ (Rhyme/Word)** | Người rút nói 1 từ 2 tiếng, xoay vòng nối chữ cuối — ai bí từ hoặc lặp từ quá 5s chịu phạt! *(Tích hợp nút bấm giờ 5s nhanh)*. |
| **10** | **Chủ Đề (Categories)** | Người rút hô 1 chủ đề (VD: *Hãng xe, Trà sữa, Tên người yêu cũ...*), xoay vòng kể tên — ai bí chịu phạt! |
| **J** | **Luật Vua (New Rule)** | **Tích hợp Engine:** Người rút đặt 1 luật mới (gõ tay hoặc chọn 1 chạm từ 10 luật gợi ý siêu bựa) → **ghim thẳng lên thanh `ActiveRulesBar`** suốt 5 lượt! |
| **Q** | **Thánh Hỏi (Question Master)** | Trong 3 lượt tới, ai lỡ trả lời câu hỏi của người này (thay vì hỏi ngược lại) thì bị phạt! *(Ghim biểu tượng `❓` cạnh tên người giữ Q trên `ActiveRulesBar`)*. |
| **K** | **Cốc Vua (King's Cup)** | **Tích hợp Engine:** Lá K thứ 1, 2, 3: pha thêm đồ uống vào Cốc Vua giữa bàn & tăng thanh cảnh báo `1/4 → 3/4`. **Lá K thứ 4:** Kích hoạt **NỔ CỐC VUA** (`screen shake` + còi báo động + hiệu ứng hoàng kim), người rút uống Cốc Vua (hoặc làm Đại Thử Thách Không Cồn) và khép ván vinh danh! |

### 3.3. Động cơ Kịch tính (Pacing Engine) & Biến Động Tất Định
* **Đường cong kịch tính theo `deckSize`:** Chia chuẩn **20% Khởi động (Lv1) → 50% Tăng nhiệt (Lv2) → 30% Bùng nổ (Lv3)**. Trong từng Tier, bài chưa chơi (`fresh`) luôn được xào và rút hết trước khi dùng lại bài cũ (`seen`).
* **Đồng bộ chống lặp bài 100% giữa các máy:** Chơi 1 máy đọc `playedIds` từ `localStorage`; chơi Multiplayer dùng `room.excludedCardIds` do Host chốt lúc mở ván để mọi máy tính ra cùng một mảng bài.
* **Biến động tất định (`{player}`, `{nextPlayer}`, `{randomPlayer}`, `{oppositeGender}`):** Giải bằng `mulberry32(deckSeed + currentCardIndex * 997)` đảm bảo mọi màn hình gọi đúng tên cùng 1 người; tự động fallback sang `{randomPlayer}` nếu bàn chơi chỉ có 1 giới tính.

### 3.4. Đặc tả 7 Loại Thẻ Bài & Máy Trạng Thái (`useGameEngine`)
1. `TRUTH` *(Thật)*: Trả lời thật hoặc chịu phạt (`requiresVote` tùy thẻ).
2. `DARE` *(Thách)*: Làm thử thách hoặc chịu phạt (`requiresVote`, `timerSeconds` tùy thẻ).
3. `GROUP` *(Cả bàn)*: Minigame cả bàn; chốt lượt bằng `GroupPenaltyPicker` (chọn 1 hoặc nhiều avatar thua cuộc).
4. `DUEL` *(Đấu tay đôi)*: Đối kháng trực tiếp giữa `{player}` và `{randomPlayer}`; chạm chọn người thua để cộng phạt.
5. `TIME_BOMB` *(Bom hẹn giờ)*: Đồng hồ ẩn thời gian nổ ngẫu nhiên (`15s–30s` tính từ seed), tiếng bíp tăng tốc dồn dập — nổ ở tay ai người đó chịu phạt.
6. `GLOBAL_RULE` *(Luật ngầm)*: Ghim lên `ActiveRulesBar` trong `durationTurns` (3–5 lượt), tự trừ lùi sau mỗi lượt.
7. `FUNCTION` *(Thẻ Chức năng)*:
   * `shield` *(Kim Bài Miễn Tử)*: Cộng `+1` khiên cho người rút; khi người đó sắp nhận phạt ở lượt bất kỳ, hiển thị nút **"🛡️ Dùng Kim Bài Miễn Tử"** để hóa giải.
   * `reverse` *(Đảo Chiều)*: Đảo `turnDirection` (`1` ↔ `-1`) kèm animation xoay vòng bàn chơi.
   * `soulmate` *(Cạ Cứng)*: Nối cặp `linkedPairs` trong 4 lượt; tự kích hoạt thông báo & cộng phạt liên đới khi 1 trong 2 người nhận phạt.

### 3.5. Luồng Chơi 1 Máy (Pass & Play)
* **Lưu Hội Nhóm Quen:** Tự động lưu danh sách người chơi gần nhất để buổi sau mở lên bấm 1 nút là vào bàn ngay.
* **Màn hình Chuyền máy (`TurnInterstitial`):** Khóa bài tiếp theo cho tới khi người tới lượt chạm xác nhận (có nút gạt tắt nếu đặt điện thoại cố định giữa bàn).
* **Quản lý bàn chơi linh hoạt (`PlayerDrawer`):** Thêm người đến muộn giữa ván; Tạm nghỉ (`paused`); Đầu hàng (`quit` — tự gỡ `linkedPairs`, tự chuyển lượt nếu đang ở lượt họ, trao danh hiệu *"Rút Lui Chiến Thuật"* cuối ván, tự kết thúc ván nếu còn `< 2` người active).

### 3.6. Luồng Chơi Nhiều Máy (Multiplayer Realtime)
* **Sảnh chờ QR:** Mã phòng 6 ký tự (loại bỏ `0/O/1/I/L` dễ đọc nhầm) + QR Code client-side.
* **Đồng bộ thao tác thật:** Máy người tới lượt rung + sáng viền cho phép vuốt lật thẻ; các máy khác và màn hình TV thấy lá bài lật 3D đồng thời.
* **Vote "Đạt hay Phạt" 8 giây (Chống lệch đồng hồ & Chống đè dữ liệu):**
  * Khi người chơi bấm **"Xong rồi, chấm điểm!"**, mỗi máy nhận `voteId` mới tự đếm ngược `8.0s` cục bộ.
  * Mỗi người bỏ phiếu ghi thẳng vào `activeVote.votes.${uid}`.
  * Hết 8s (hoặc đủ phiếu), máy Host tự chốt: **Phiếu Phạt >= Phiếu Duyệt (Hòa là Phạt) → Phạt**. Công khai avatar những người vừa bấm Phạt lên màn hình. Host có quyền bấm **Chốt nhanh** bất kỳ lúc nào.
* **Chống treo bàn:** Ẩn app/mất mạng đánh dấu qua `visibilitychange`/`pagehide`; F5 tự Reconnect bằng Anonymous Auth `uid`; quá 20s hiện nút **Host Skip AFK**; Host mất kết nối quá 30s mở nút **Host Takeover** cho người kế tiếp.

### 3.7. Đồng hồ Đếm ngược Chủ động & Custom Deck Studio
* **Timer chủ động:** Người chơi đọc xong thẻ mới bấm chạy giờ (3s cuối chớp viền nhịp tim + tiếng tích tắc gấp gáp); Host có thanh công cụ **Ép giờ nhanh (5s / 10s / 15s)**.
* **Custom Deck Studio (`/studio`) & `⚡ AI Chế Kèo Nóng`:**
  * Nhập câu chuyện riêng của nhóm → AI sinh nháp 12–15 thẻ → sửa trực tiếp bằng Visual Editor (có thanh chèn nhanh biến `{player}`, `{randomPlayer}`) → lưu `localStorage`, Xuất/Nhập file `.json`, và nạp trực tiếp vào cả bàn 1 máy lẫn phòng Multiplayer (`room.customCards`, tối đa 60 thẻ).
  * Giữa ván, Host có nút **⚡ AI Chế Kèo Nóng** (cooldown 60s) để biến sự cố vừa xảy ra tại bàn thành lá bài xuất hiện ngay ở lượt kế tiếp (`hotCardsQueue`).

---

## 4. Thiết kế UI/UX, Màn hình TV/Livestream & Hiệu ứng 60fps

### 4.1. Ngôn ngữ Thiết kế Neon Tabletop & Dynamic Theme
* **Custom Game Aesthetic:** Thẻ bài tỷ lệ chuẩn Poker/Tarot bo góc dày, mặt lưng có họa tiết thương hiệu **LẬT KÈO**, mặt trước phân màu rõ theo loại thẻ (`THẬT`, `THÁCH`, `CẢ BÀN`, `ĐẤU ĐÔI`, `BOM`, `LUẬT NGẦM`, `CHỨC NĂNG`), nút bấm lớn có độ lún vật lý (`active:translate-y-0.5`).
* **4 Bảng màu Vibe + King's Cup:**
  * *Chill & Party:* Nền `#09090B`, Neon Cyan `#06B6D4` & Magenta `#EC4899`.
  * *Couple:* Nền đỏ rượu `#1A050A`, Rose Gold `#F43F5E` & `#FBBF24`.
  * *Spicy 18+:* Nền tím đêm `#0F0518`, Crimson `#E11D48` & Gold kim loại.
  * *King's Cup:* Nền nỉ xanh Casino `#041C15`, Hoàng kim `#EAB308`.

### 4.2. Tối ưu Thực chiến Mobile & Zalo/Messenger WebView
* **Thumb-Zone & Safe Area:** Cụm nút điều khiển chính đặt ở 1/3 dưới màn hình, bọc `pb-[max(1rem,env(safe-area-inset-bottom))]` chống chạm nhầm thanh Home của iPhone, chiều cao nút `>= 48px`.
* **Khóa cuộn & Pull-to-Refresh:** `height: 100dvh; overscroll-behavior: none; user-select: none` trên bàn chơi.
* **Chuẩn mượt 60fps:** Chỉ animate `transform` và `opacity`; gắn `backface-visibility: hidden` và `transform-style: preserve-3d` chuẩn cho 2 mặt thẻ; không dùng `blur` động trên vật thể đang bay; tôn trọng `prefers-reduced-motion`.

### 4.3. Màn hình chung `/screen/[code]` (TV & Livestream 16:9)
* Hiển thị lá bài 3D đại cảnh, vòng avatar người chơi kèm trạng thái Khiên `🛡️` / Cạ cứng `🔗`, thanh `ActiveRulesBar`, đồng hồ Vote đối kháng và mưa biểu tượng Reaction bay theo đường cong Bézier.
* **Livestream Safe Overlay:** Nút gạt che Mã phòng & QR Code ngay trên màn hình chiếu OBS/TikTok.
* **Smart Audio Routing:** Khi TV bật tiếng (`hasScreenAudio: true`), điện thoại người chơi tự chuyển sang chế độ **Chỉ Rung** để chống vọng âm trên bàn tiệc.

### 4.4. Bảng Phong Thần & Xuất Ảnh Story 9:16
* Trao danh hiệu tổng kết tự động (*Chiến Thần Chịu Trận*, *Liều Ăn Nhiều*, *Bậc Thầy Né Đạn*, *Tâm Điểm Bàn Tiệc*, *Rút Lui Chiến Thuật*).
* Xuất thẻ vinh danh dọc `1080x1920` (9:16) mang thương hiệu **LẬT KÈO** bằng `modern-screenshot`, tích hợp Web Share API (`navigator.share`) chia sẻ 1 chạm hoặc tải ảnh PNG sắc nét.

---

## 5. Kiến trúc Code, Data Models, Thuật toán & Bảo mật Firestore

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
  intensity: 1 | 2 | 3        // 1: Khởi động (20%), 2: Tăng nhiệt (50%), 3: Bùng nổ (30%)
  title: string
  content: string             // Hỗ trợ: {player}, {nextPlayer}, {randomPlayer}, {oppositeGender}
  penaltyWeight?: 1 | 2 | 3   // 1: Nhẹ (25%), 2: Vừa (50%), 3: Nặng (100%)
  requiresVote?: boolean
  timerSeconds?: number
  durationTurns?: number
  functionEffect?: FunctionEffect
  isAiGenerated?: boolean
  // Dành cho Bàn Cốc Vua (King's Cup 52 lá)
  suit?: CardSuit
  rank?: CardRank
  kingsCupAction?: KingsCupAction
}

export interface CustomDeck {
  id: string
  name: string
  description: string
  vibe: VibeLevel
  cards: Card[]
  createdAt: number
}

export interface Player {
  id: string                  // Firebase Anonymous Auth UID (Multiplayer) hoặc UUID (Local)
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
  id: string                  // Mã phòng 6 ký tự sạch (VD: "K7M9PX")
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
  kingsCupDrawnKings: number  // 0 -> 4
  lastReaction: { id: string; emoji: string; senderName: string } | null
  turnUpdatedAt: number
  updatedAt: number
  expiresAt: Date             // TTL + 6 giờ để Firestore tự động xóa
}
```

### 5.2. Thuật toán Pacing Engine & Biến Động Tất Định (`app/composables/useSeededShuffle.ts`)
```ts
import type { Card, Player } from '~~/shared/types/game'

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return function () {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function seededShuffle<T>(items: readonly T[], rand: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

export function buildPacedDeck(
  cards: readonly Card[],
  seed: number,
  deckSize: 25 | 40 | 60 = 40,
  excludedIds: readonly string[] = []
): Card[] {
  const rand = mulberry32(seed)
  const excluded = new Set(excludedIds)

  const pickTier = (intensity: 1 | 2 | 3, quota: number): Card[] => {
    const tierCards = cards.filter((c) => c.intensity === intensity)
    const fresh = seededShuffle(tierCards.filter((c) => !excluded.has(c.id)), rand)
    const seen = seededShuffle(tierCards.filter((c) => excluded.has(c.id)), rand)
    return [...fresh, ...seen].slice(0, quota)
  }

  const q1 = Math.round(deckSize * 0.2)
  const q2 = Math.round(deckSize * 0.5)
  const q3 = deckSize - q1 - q2

  return [...pickTier(1, q1), ...pickTier(2, q2), ...pickTier(3, q3)]
}

export function resolveCardVariables(
  template: string,
  currentPlayer: Player,
  activePlayers: readonly Player[],
  nextPlayer: Player,
  seed: number,
  cardIndex: number
): string {
  const rand = mulberry32(seed + cardIndex * 997)
  const others = activePlayers.filter((p) => p.id !== currentPlayer.id)
  const pickRandom = (pool: readonly Player[]) =>
    pool.length > 0 ? pool[Math.floor(rand() * pool.length)]!.name : currentPlayer.name

  const oppositePool =
    currentPlayer.gender === 'male'
      ? others.filter((p) => p.gender === 'female')
      : currentPlayer.gender === 'female'
        ? others.filter((p) => p.gender === 'male')
        : []

  const randomOtherName = pickRandom(others)
  const oppositeName = oppositePool.length > 0 ? pickRandom(oppositePool) : randomOtherName

  return template
    .replaceAll('{player}', currentPlayer.name)
    .replaceAll('{nextPlayer}', nextPlayer.name)
    .replaceAll('{randomPlayer}', randomOtherName)
    .replaceAll('{oppositeGender}', oppositeName)
}
```

### 5.3. Quy Tắc Bảo Mật Firestore (`firestore.rules`)
```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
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

    match /ai_quotas/{docId} {
      allow read, write: if false;
    }
  }
}
```

*(Lưu ý bảo mật tinh tế: Đặt `allow list: if false` và chỉ mở `allow get` trên `/rooms/{roomCode}` giúp chặn hoàn toàn hành vi quét danh sách toàn bộ phòng đang mở trên hệ thống — chỉ ai có đúng mã phòng 6 ký tự mới truy cập được document phòng đó!).*

### 5.4. Cấu trúc Thư mục Dự án (Nuxt 4)
```text
Drinking-Card-Game/
├── app/
│   ├── assets/
│   │   ├── css/main.css                  # Tailwind v4 + @nuxt/ui + Dynamic Theme Variables
│   │   └── sounds/                       # Audio sprite nén nhẹ (< 200KB)
│   ├── components/
│   │   ├── game/
│   │   │   ├── PlayingCard.vue           # Thẻ 3D + Gesture Swipe + Holographic Shimmer
│   │   │   ├── TurnInterstitial.vue      # Màn hình chờ chuyền máy (1 máy)
│   │   │   ├── VoteModal.vue             # Bỏ phiếu 8s cục bộ + Hòa là Phạt + Host Override
│   │   │   ├── TimerOverlay.vue          # Đồng hồ chủ động & Time Bomb + Nhịp tim 3s cuối
│   │   │   ├── KingsCupRing.vue          # Vòng tròn 52 lá bài Tây + Cốc Vua + Đếm 4 lá K
│   │   │   ├── KingsCupRuleModal.vue     # Popup nhập Luật Vua (lá J) / Chọn Cạ cứng (lá 8)
│   │   │   ├── ActiveRulesBar.vue        # Thanh ghim Luật Ngầm, Thánh Hỏi (Q) & Cạ Cứng
│   │   │   ├── GroupPenaltyPicker.vue    # Chọn nhanh người chịu phạt cho thẻ GROUP/DUEL/King's Cup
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
│   │   └── ui/
│   │       ├── AmbientBackground.vue     # Nền ánh sáng tiệc đêm tối ưu GPU
│   │       └── AudioController.vue       # Âm thanh, Rung & Smart Audio Routing
│   ├── composables/
│   │   ├── useGameEngine.ts              # Máy trạng thái trung tâm cho cả Local & Multiplayer
│   │   ├── useFirebaseRoom.ts            # Silent Auth + Firestore Sync + AFK Skip + Host Takeover
│   │   ├── useSoundAndHaptics.ts         # Hybrid Sound Engine (Howler + Web Audio Synth) + Wake Lock
│   │   └── useSeededShuffle.ts           # Mulberry32 + Pacing Engine + Variable Parser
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
│   │   ├── studio.vue                    # Custom Deck Studio (AI Draft + Visual Editor + JSON I/O)
│   │   ├── play/local.vue                # Bàn chơi 1 máy (100% Offline)
│   │   ├── room/[code].vue               # Phòng chờ & Bàn chơi Multiplayer
│   │   └── screen/[code].vue             # Màn hình TV / Tabletop / Livestream 16:9
│   └── stores/
│       ├── gameStore.ts                  # Pinia store điều phối bàn chơi
│       └── userLocalStore.ts             # Hồ sơ, Hội nhóm quen, Lịch sử bài, Custom Decks, Luật King's Cup
├── shared/
│   ├── types/game.ts                     # TypeScript models dùng chung Client & Server
│   └── schemas/aiCard.ts                 # Zod schema kiểm định chặt output AI & file JSON nhập vào
├── server/
│   ├── api/
│   │   ├── ai/generate-deck.post.ts      # Turnstile + Cookie HMAC + IP Quota + 7-Step AI Cascade
│   │   └── rooms/create.post.ts          # Khởi tạo phòng chuẩn schema + TTL 6 giờ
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

## 6. Lộ Trình Triển Khai Thực Chiến 3 Phase (Có Cổng Kiểm Định)

### Phase 1: Core Game Engine, Kho 320+ Lá Bài, Chơi 1 Máy & King's Cup *(100% Offline)*
1. **Nền tảng & Design System:** Cài đặt dependencies, cấu hình `runtimeConfig` chuẩn Nuxt 4, xây dựng Dynamic Theme thương hiệu **LẬT KÈO**, `AmbientBackground.vue`, khung `100dvh` + `safe-area-inset`.
2. **Kho Nội Dung Độc Bản & Engine Trung Tâm:** Biên soạn đủ **320+ lá bài tiếng Việt chất lượng cao**, bộ **52 lá King's Cup (13 luật chuẩn VN)**, kho hình phạt Không Cồn 2 tầng; code `useSeededShuffle.ts` và `useGameEngine.ts` kèm đủ bộ unit test `vitest`.
3. **Vật Lý Thẻ 3D, Âm Thanh & Đồng Hồ:** Xây dựng `PlayingCard.vue` (GSAP 3D Flip + Gesture Swipe + Foil Shimmer), `TimerOverlay.vue` (chủ động bấm giờ + Bom hẹn giờ + Nhịp tim 3s cuối) và `useSoundAndHaptics.ts` (Hybrid Sound Engine + iOS Unlock + Wake Lock).
4. **Hoàn Thiện Chơi 1 Máy, King's Cup & Xuất Ảnh Story:** Ghép hoàn chỉnh `index.vue`, `setup.vue` (lưu nhóm bạn quen, chỉnh nhanh luật King's Cup, Age Gate 18+), `play/local.vue`, `KingsCupRing.vue`, `PlayerDrawer.vue`, `EndGameAwards.vue` (xuất ảnh 9:16).
   * **✅ Gate Phase 1:** Pass toàn bộ unit tests + `nuxt typecheck`; chơi trọn vẹn từ đầu tới cuối cả Bàn Thẻ Tiệc lẫn Bàn Cốc Vua trên mobile mượt 60fps khi tắt Wi-Fi.

### Phase 2: Multiplayer Realtime (Firebase) & Màn Hình TV / Livestream 16:9
5. **Hạ tầng Phòng & Bảo mật:** Xây dựng `firebaseAdmin.ts`, API `/api/rooms/create.post.ts`, `firestore.rules` (chặn `list` quét phòng, phân quyền theo Anonymous Auth `uid`) và `useFirebaseRoom.ts` (QR Invite, Reconnect khi F5, Host Skip AFK 20s, Host Takeover 30s).
6. **Đồng bộ Bàn chơi Đa thiết bị & Vote 8 giây:** Xây dựng `/room/[code].vue`, đồng bộ lật thẻ 3D, đồng bộ Timer, `VoteModal.vue` (8s cục bộ + Hòa là Phạt + Host chốt nhanh) và `ReactionOverlay.vue`.
7. **Màn hình TV / Livestream `/screen/[code]`:** Giao diện 16:9 đại cảnh, tích hợp **Livestream Safe Overlay** ẩn mã phòng/QR và **Smart Audio Routing** chống vọng âm.
   * **✅ Gate Phase 2:** Chạy đồng thời 4 phiên người chơi + 1 màn hình TV; kiểm thử thành công các ca khó: F5 giữa lượt, 4 máy bấm Vote cùng lúc, người có Cạ cứng rời phòng, Host mất kết nối chuyển quyền chủ phòng.

### Phase 3: AI 7 Bước Bất Tử, Custom Deck Studio & Chuẩn Bị Production
8. **AI Engine Đa Tầng & Bảo vệ Free Tier:** Xây dựng `rateLimit.ts` (HMAC Cookie + Firestore IP Quota), `turnstile.ts`, `aiFallback.ts` (7 bước cascade qua Gemini → Groq → OpenRouter → Zod → Static) và API `/api/ai/generate-deck.post.ts` phục vụ cả tạo bài đầu ván lẫn nút **⚡ AI Chế Kèo Nóng**.
9. **Custom Deck Studio (`/studio`):** Giao diện AI sinh nháp + Visual Editor sửa từng thẻ + Xuất/Nhập `.json` (có `zod` kiểm định file tải lên chống lỗi crash app) + nạp trực tiếp vào bàn 1 máy & Multiplayer.
10. **Hoàn Thiện PWA, SEO/OG & Build Production:** Cấu hình PWA manifest/icons **LẬT KÈO**, OG Meta & Google Analytics 4 (`nuxt-gtag`), kiểm tra toàn diện responsive & WebView Zalo/Messenger, xác nhận `npm run build` sạch lỗi 100%.

---

## 7. Tiêu Chuẩn Chất Lượng Code & Cam Kết Nghiệm Thu (Anti-Sloppy Definition of Done)

Để đảm bảo code xuất xưởng đạt độ hoàn thiện sản phẩm thật (Production-Grade), toàn bộ quá trình triển khai bắt buộc tuân thủ 6 nguyên tắc cứng sau:

1. **Không Placeholder — Không Tính Năng Giả:**
   * Tuyệt đối không để lại `TODO`, dữ liệu mẫu sơ sài, nút bấm trang trí không có sự kiện, hoặc `alert()` tạm bợ. Mọi luồng (Khiên miễn tử, Đảo chiều, Cạ cứng, Đổi luật King's Cup, Nhập/Xuất JSON, Xuất ảnh Story 9:16, Chế kèo nóng) đều phải hoạt động trọn vẹn đầu–cuối.
2. **Chất Lượng Nội Dung 320+ Lá Bài Được Kiểm Chứng Tự Động:**
   * File test `tests/deckContent.test.ts` kiểm tra cứng: tổng số thẻ gốc `>= 320`, **0 thẻ trùng nội dung**, phân bổ đủ 4 Vibe và 3 mức `intensity`, mọi biến động `{...}` viết đúng chính tả 100%. Câu chữ tiếng Việt biên soạn tự nhiên, duyên dáng, đúng không khí bàn tiệc.
3. **TypeScript Strict 100% & Xác Thực Biên Dữ Liệu (Boundary Validation):**
   * Bắt buộc pass `npx nuxt typecheck` với **0 lỗi**; không dùng `any` hoặc `@ts-ignore` để che giấu lỗi kiểu dữ liệu.
   * Toàn bộ dữ liệu bất định từ bên ngoài (JSON do AI sinh ra, file `.json` người dùng import vào Custom Deck Studio, body gửi lên Nitro Server API) đều phải parse qua **`zod` schema** kèm thông báo lỗi tiếng Việt rõ ràng, thân thiện.
4. **Chống Lỗi Thao Tác Thực Tế Trên Bàn Nhậu (Drunk-Proof UX):**
   * Khóa chống bấm đúp (`isProcessing` lock) trên mọi nút chuyển lượt, lật bài, bỏ phiếu và gọi AI (tránh lúc say bấm liên tục nhảy mất 2–3 lá bài!).
   * Xử lý đầy đủ 4 trạng thái cho mọi màn hình bất đồng bộ: *Loading mượt* → *Thành công* → *Trống (Empty state)* → *Lỗi mạng / Không tìm thấy mã phòng (kèm nút quay lại hoặc thử lại rõ ràng)*.
5. **Âm Thanh & Hiệu Ứng Hoạt Động Thật 100%:**
   * Không trỏ link âm thanh/ảnh ra CDN bên ngoài dễ chết link. Hybrid Sound Engine đảm bảo mọi hiệu ứng lật bài, đếm ngược, tim đập, nổ bom, cụng ly đều phát âm thanh thật và rung phản hồi mượt mà.
6. **Cổng Nghiệm Thu Cuối Cùng (Final Build Gate):**
   * Toàn bộ test suite (`npx vitest run`), kiểm tra kiểu (`npx nuxt typecheck`) và bản build sản phẩm (`npm run build`) đều phải **PASS 100%** trước khi bàn giao.
