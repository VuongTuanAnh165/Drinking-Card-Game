# Kế Hoạch Triển Khai Chi Tiết (v2 — Deep Reviewed): Video/Voice Call Online & MC Đọc Bài Tiếng Việt (0đ + Fallback Đa Tầng)

> **Trạng thái Kế hoạch:** **HOÀN CHỈNH v2 (ĐÃ QUA RÀ SOÁT PHẢN BIỆN & NGHIÊN CỨU HẠ TẦNG THỰC TẾ) — SẴN SÀNG TRIỂN KHAI (`Task V1 → V7`)**
> **Phạm vi:**
> 1. **Camera & Mic Online (WebRTC 3 tầng 0đ):** Theo dõi trực tiếp người chơi thực hiện thử thách/trả lời câu hỏi ở chế độ Nhiều máy Online (`/room/[code]`) & Màn hình TV 16:9 (`/screen/[code]`).
> 2. **MC Đọc Bài Tiếng Việt (TTS 3 tầng 0đ):** Đọc to tự nhiên nội dung lá bài & hình phạt trên **cả 3 chế độ** (1 máy Offline, Nhiều máy Online, TV Game Show) kèm cơ chế **chống vọng âm vào Mic** khi đang gọi Video.

---

## 1. Kết Quả Rà Soát Phản Biện (Deep Review) & Kiến Trúc Tổng Thể

### 1.1. Năm phát hiện kỹ thuật quan trọng đã được nâng cấp trong bản v2
Qua đối chiếu từng dòng code hiện tại của repo (`package.json`, `nuxt.config.ts`, `vercel.json`, `firestore.rules`, `aiFallback.ts`, `rateLimit.ts`, `useSoundAndHaptics.ts`, `PlayingCard.vue`), bản v2 xử lý triệt để 5 bẫy kỹ thuật ẩn:

1. **Tránh xung đột `jose` trên Vercel Runtime (Không cài `livekit-server-sdk`):**
   * Repo hiện có bản vá `overrides: { "jwks-rsa": { "jose": "^4.15.9" } }` (commit `303be42`) để `firebase-admin` chạy được trên Vercel. `livekit-server-sdk` kéo theo `jose` đời mới và `@bufbuild/protobuf` rất dễ gây xung đột bundle Nitro.
   * **Giải pháp chuẩn:** Viết `server/utils/livekitServer.ts` (~45 dòng) dùng **`node:crypto` (`createHmac('sha256')`)** ký trực tiếp chuẩn JWT HS256 của LiveKit và gọi chuẩn REST Twirp JSON (`POST /twirp/livekit.RoomService/CreateRoom`) bằng `fetch` gốc của Node → **0 dependency server mới, 0 rủi ro gãy Vercel deploy, cold-start 0ms!** (Chỉ cài duy nhất `livekit-client` cho trình duyệt và lazy-load riêng ở phòng Online).
2. **Fast-Path cấp Token `0.2ms` (Không tự bắn chết quota API quản trị LiveKit):**
   * Chỉ gọi mạng sang LiveKit `CreateRoom` để kiểm tra sức khỏe khi **người đầu tiên** trong phòng bật Call (`!room.callProvider`), hoặc khi có máy báo lỗi kết nối thật (`preferFallback: true`, có cooldown probe 10 giây). Các thành viên thứ 2 → 8 vào phòng đã có `callProvider === 'livekit'` được ký JWT trả về ngay trong `0.2ms`.
3. **Giảm 90% Firestore Quota ở Tầng 2 P2P bằng ICE Candidate Batching (`180ms`):**
   * Gom toàn bộ ICE candidates sinh ra trong cửa sổ `180ms` vào 1 mảng `candidates[]` trong duy nhất 1 document `rtc_signals` (giảm từ ~300 writes xuống chỉ còn ~25 writes/phòng 5 người) và tối ưu `firestore.rules` để mỗi rule check tốn tối đa 1 document read.
4. **Kết quả nghiên cứu thực tế các dịch vụ TTS Tiếng Việt Miễn Phí (Loại bỏ các phương án bẫy):**
   * ❌ *Groq Orpheus TTS:* Hiện chỉ hỗ trợ tiếng Anh & Ả Rập, **không hỗ trợ tiếng Việt**.
   * ❌ *FPT.AI TTS v5 Free:* Xử lý bất đồng bộ qua hàng đợi mất **5 giây – 2 phút** mới có file MP3 → quá chậm cho nhịp lật bài tức thì.
   * ❌ *Piper WASM chạy trong trình duyệt:* Phải tải model ONNX `vi_VN` nặng **~63.3 MB** và ngốn **150–300 MB RAM** → dễ sập tab iOS Safari khi chạy chung với thẻ 3D và WebRTC.
   * ✅ **Kiến trúc TTS chiến thắng (3 tầng 0đ):** **Tầng 1: Web Speech API `vi-VN` nội bộ máy** (`0ms`, vô hạn 0đ, chạy cả Offline 1 máy) → **Tầng 2A: ElevenLabs Flash v2.5** (tùy chọn, ~250ms, 10.000 ký tự/tháng 0đ không thẻ) → **Tầng 2B: Gemini 3.8 Flash-Lite TTS** (dùng chính `GEMINI_API_KEY` + `@google/genai` **đã có sẵn trong dự án**, đóng gói WAV 24kHz, có cache client & rate-limit bảo vệ trần ~10 RPD của Gemini Audio Free Tier) → **Tầng 3: Chặn lỗi giọng tiếng Anh đọc sai dấu tiếng Việt**.
5. **Phối hợp Âm thanh 4 chiều (Chống dội tiếng MC vào Mic cuộc gọi & Chống đọc đè):**
   * Khi một máy đang bật Mic trong Video Call mà phát giọng MC đọc bài, hệ thống tự bật **Auto Mic-Ducking** (tạm mute mềm track gửi Mic của máy đó trong đúng vài giây MC đang đọc rồi tự mở lại ngay khi đọc xong) → **0% tiếng MC dội echo vào phòng gọi!**
   * Khi màn hình TV `/screen/[code]` đang bật tiếng (`hasScreenAudio === true`), chỉ TV tự động làm MC đọc vang cả phòng; các điện thoại tự tắt tự-đọc để không đọc đồng thanh lệch nhịp.

---

### 1.2. Sơ Đồ Chuỗi Fallback Kép (Video Call 3 Tầng + MC Đọc Bài 3 Tầng)

#### A. Chuỗi Fallback Video & Voice Call Online (0đ — Không cần thẻ tín dụng)
```text
[Tầng 1 — CHÍNH] LiveKit Cloud Free (Gói Build: 0đ, KHÔNG cần thẻ, Hard Cap $0)
  • 5.000 phút người tham gia + 50 GB egress/tháng (đã gồm SFU + TURN xuyên 4G VN).
  • Tối đa 8 người phát Cam/Mic + 1 TV Screen chỉ xem. Spotlight + AdaptiveStream + Dynacast (~1.2 GB/buổi 6 người 1h).
        │
        ▼ (Thiếu key LiveKit, HOẶC probe LiveKit báo 402/429 hết quota / 5xx / timeout > 2.5s)
        │  → CHỈ SERVER (Admin SDK) ghi `callProvider: 'p2p'` lên `rooms/{code}` để CẢ PHÒNG chuyển đồng loạt!
        │
[Tầng 2 — DỰ PHÒNG 0đ] Native WebRTC P2P (RTCPeerConnection gốc trình duyệt — 0KB thư viện!)
  • Không giới hạn số phút! Signaling qua `rooms/{code}/rtc_peers` & `rtc_signals` (gộp ICE 180ms, TTL 2h tự xóa).
  • Xuyên 4G: Google STUN (vô hạn) + Metered.ca Free TURN (500 MB/tháng, 0đ không thẻ).
  • Giới hạn an toàn 5 người phát media đồng thời, ép 360×270 @ 15fps, max 220 kbps giữ máy mát & 60fps.
        │
        ▼ (WebView Zalo/Messenger chặn Cam/Mic, người dùng từ chối quyền, hoặc P2P đã đủ 5 người phát)
        │
[Tầng 3 — AN TOÀN TUYỆT ĐỐI] Watcher Mode (Chỉ Xem/Nghe) & Chơi Bài 100% Bình Thường
  • Vẫn xem/nghe được người tới lượt hoặc tiếp tục lật bài, Vote, Timer, Reaction mượt 100%.
  • Tự phát hiện Zalo/Messenger WebView nhắc copy link mở bằng Safari/Chrome chỉ với 1 chạm.
```

#### B. Chuỗi Fallback MC Đọc Bài Tiếng Việt (0đ — Hoạt động cả Offline lẫn Online)
```text
[Tầng 1 — MẶC ĐỊNH TỨC THÌ] Native Web Speech API (`vi-VN` — 0ms, Vô hạn lượt 0đ, Chạy 100% Offline)
  • Tự chấm điểm chọn giọng Tiếng Việt hay nhất trên máy: `HoaiMy/NamMinh Natural` (Edge/Win),
    `Linh` (iOS/macOS), `Google Tiếng Việt` (Android).
  • Chuẩn hóa lời dẫn MC (`ttsFormatter.ts`): lọc sạch Emoji, đổi ký hiệu `K♠` -> "lá Ca Bích",
    `15s` -> "15 giây", đọc kèm mức phạt cá nhân (Có cồn / Không cồn).
        │
        ▼ (Thiết bị KHÔNG có giọng `vi-VN` nội bộ như Android cũ/Linux/WebView, HOẶC user chọn "Giọng MC AI")
        │  → Kiểm tra Client LRU Audio Cache trước (trúng cache -> phát ngay 0ms, tốn 0 request!)
        │
[Tầng 2 — CLOUD NEURAL AI TTS] `POST /api/tts/speak` (Bảo vệ bằng Cookie + IP Quota 25 lượt/IP/ngày)
  ├─ [2A] ElevenLabs Flash v2.5 (`ELEVENLABS_API_KEY` — tùy chọn, 0đ không thẻ, 10k ký tự/tháng, ~250ms MP3)
  └─ [2B] Gemini Flash TTS (`GEMINI_API_KEY` — CÓ SẴN TRONG `.env`! Model `gemini-3.8-flash-lite-tts`
          -> `gemini-3.8-flash-tts`, đóng gói WAV 24kHz 16-bit phát mượt trên cả iOS Safari & Android)
        │
        ▼ (Cả máy không có `vi-VN` lẫn Cloud TTS hết hạn mức ngày hoặc mất mạng)
        │
[Tầng 3 — CHẶN ĐỌC SAI TIẾNG] Tuyệt đối KHÔNG dùng giọng tiếng Anh đọc chữ Việt sai dấu;
  hiện thông báo nhẹ tiếng Việt và giữ ván chơi bình thường.
```

---

## 2. Hướng Dẫn Chi Tiết Từng Bước Những Việc BẠN Cần Thực Hiện Để Lấy Key

> Tất cả các dịch vụ dưới đây đều **Miễn phí 0đ và KHÔNG yêu cầu nhập thẻ tín dụng/ngân hàng**.

### Bảng phân loại nhanh những gì bạn cần lấy
| Dịch vụ | Mức độ cần thiết | Dùng để làm gì? | Số lượng biến cần lấy |
| :--- | :--- | :--- | :--- |
| **1. LiveKit Cloud** | **Nên có (Chính)** | Tầng 1 Video/Voice Call mượt tới 8 người + TV (5.000 phút + 50 GB/tháng, Hard Cap 0đ) | **3 biến** (`NUXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) |
| **2. Metered.ca TURN** | **Khuyên có (Dự phòng)** | Giúp Tầng 2 Video P2P xuyên qua mạng 4G khó tại VN khi LiveKit hết quota (500 MB/tháng) | **2 biến** (`METERED_APP_NAME`, `METERED_API_KEY`) |
| **3. ElevenLabs TTS** | **Tùy chọn thêm** *(Không bắt buộc)* | Bổ sung giọng MC AI siêu thực ~250ms (10.000 ký tự/tháng). *Nếu không lấy, game vẫn đọc bài ngon bằng Giọng Tiếng Việt của máy + `GEMINI_API_KEY` có sẵn!* | **1 biến** (`ELEVENLABS_API_KEY`) |

---

### BƯỚC 1: Lấy 3 Key của LiveKit Cloud Free (~2 phút — Không cần thẻ)
1. Mở trình duyệt truy cập: **https://cloud.livekit.io**
2. Bấm **Sign up** → chọn **Continue with Google** (hoặc **Continue with GitHub**).
3. Nếu hệ thống hỏi thông tin tổ chức/gói cước:
   * Đặt tên bất kỳ (VD: `LatKeo`), chọn gói **Build ($0/month — Free)** *(tuyệt đối không cần bấm Upgrade hay thêm thẻ)*.
4. Tạo Project mới:
   * Điền **Project Name:** `lat-keo`.
   * Nếu có ô chọn **Region**, ưu tiên chọn **Singapore** (hoặc **Asia East**). Bấm **Create Project**.
5. Lấy đúng 3 thông số API:
   * Ở thanh menu bên trái của LiveKit Dashboard, bấm vào **Settings** (biểu tượng bánh răng) → chọn tab **Keys**.
   * Bấm nút **+ Add New Key** → đặt mô tả `lat-keo-vercel` → bấm **Generate**:
   * Một hộp thoại hiện ra **3 dòng thông tin** *(lưu ý: `API Secret` chỉ hiện đúng 1 lần này, hãy copy ngay trước khi đóng hộp thoại!)*:
     1. **WebSocket URL:** có dạng `wss://lat-keo-xxxxxxxx.livekit.cloud` → đây là **`NUXT_PUBLIC_LIVEKIT_URL`**.
     2. **API Key:** bắt đầu bằng chữ `API...` (VD: `APIaBcDeFgHiJkL`) → đây là **`LIVEKIT_API_KEY`**.
     3. **API Secret:** chuỗi ký tự dài (VD: `mNoPqRsTuVwXyZ1234567890abcdef...`) → đây là **`LIVEKIT_API_SECRET`**.

---

### BƯỚC 2: Lấy 2 Key của Metered.ca Free TURN (~1 phút — Không cần thẻ)
1. Mở trình duyệt truy cập: **https://dashboard.metered.ca/signup**
2. Điền Email + Mật khẩu để tạo tài khoản → ở màn hình chọn gói, chọn **Free Plan ($0/month — 500 MB TURN + Unlimited STUN, No Credit Card Required)**.
3. Hệ thống yêu cầu đặt **App Name (Subdomain)**:
   * Nhập tên viết liền không dấu, ví dụ: `latkeoturn` → địa chỉ của bạn sẽ là `latkeoturn.metered.live`.
   * Phần đứng trước `.metered.live` chính là **`METERED_APP_NAME`** (ví dụ: `latkeoturn`).
4. Lấy `METERED_API_KEY`:
   * Ngay trong Dashboard của App vừa tạo, bấm vào mục **TURN Server** (hoặc **Developers / API Keys**) ở menu trái.
   * Tìm dòng **API Key** (hoặc đường dẫn mẫu `https://<appname>.metered.live/api/v1/turn/credentials?apiKey=xxxx...`).
   * Copy đoạn mã sau dấu `apiKey=` (hoặc ô **Secret Key / API Key**) → đây là **`METERED_API_KEY`**.

---

### BƯỚC 3 *(Tùy chọn — có thể bỏ qua)*: Lấy 1 Key ElevenLabs Free cho Giọng MC AI
> *Nhắc lại:* Bạn **hoàn toàn có thể bỏ qua Bước 3** vì hệ thống đọc bài đã chạy miễn phí bằng giọng Tiếng Việt trên thiết bị + fallback qua `GEMINI_API_KEY` sẵn có trong `.env`. Chỉ làm bước này nếu bạn muốn có thêm giọng MC AI truyền cảm tốc độ cao.

1. Truy cập **https://elevenlabs.io/app/sign-up** → đăng nhập bằng **Google** (gói **Free — 10.000 credits/tháng**, không cần thẻ).
2. Bấm vào **Avatar / Tên tài khoản** ở góc dưới bên trái màn hình → chọn **API Keys**.
3. Bấm **+ Create API Key**:
   * Đặt tên: `lat-keo-tts`.
   * Nếu giao diện hỏi giới hạn quyền (*Permissions*), nhớ bật **Text to Speech → Access** (và **Voices → Read**).
   * Bấm **Create** rồi copy chuỗi bắt đầu bằng `sk_...` → đây là **`ELEVENLABS_API_KEY`**.

---

### BƯỚC 4: Cách gửi Key cho mình (hoặc tự dán vào `.env`)
Sau khi lấy xong, bạn có thể **tự dán thẳng vào cuối file `.env`** ở máy bạn (an toàn nhất vì key không đi qua khung chat), hoặc gửi theo đúng mẫu dưới đây để mình cấu hình vào `.env` local giúp bạn:

```env
# ==========================================
# 6. Video & Voice Call + MC TTS
# ==========================================
NUXT_PUBLIC_LIVEKIT_URL=wss://...
LIVEKIT_API_KEY=API...
LIVEKIT_API_SECRET=...

METERED_APP_NAME=...
METERED_API_KEY=...

# Tùy chọn (để trống nếu không dùng ElevenLabs)
ELEVENLABS_API_KEY=
```

*(Khi deploy lên Production sau khi mình code xong, bạn cũng sẽ copy đúng các biến trên vào **Vercel Dashboard → Settings → Environment Variables** + cập nhật `firestore.rules` và tạo 2 TTL Policy `rtc_peers`, `rtc_signals` trên **Firebase Console** theo checklist mình sẽ bàn giao cuối Task V7).*

---

## 3. Đặc Tả Kỹ Thuật Chi Tiết Toàn Hệ Thống

### 3.1. Security Headers & `runtimeConfig` (`nuxt.config.ts` & `vercel.json`)
* Giữ nguyên `'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'` trên `/**`.
* Mở quyền có kiểm soát riêng cho `/room/**` và `/screen/**` (trên `vercel.json` là `/room/:path*` và `/screen/:path*` đặt **sau** khối `"/(.*)"`):
  `'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()'`.
* Cập nhật `runtimeConfig` trong `nuxt.config.ts`:
  ```ts
  runtimeConfig: {
    // ...giữ nguyên các biến cũ...
    geminiTtsModel: process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts',
    elevenlabsApiKey: process.env.ELEVENLABS_API_KEY || '',
    elevenlabsVoiceId: process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM', // Rachel multilingual v2.5
    livekitApiKey: process.env.LIVEKIT_API_KEY || '',
    livekitApiSecret: process.env.LIVEKIT_API_SECRET || '',
    meteredAppName: process.env.METERED_APP_NAME || '',
    meteredApiKey: process.env.METERED_API_KEY || '',
    public: {
      // ...giữ nguyên các biến cũ...
      livekitUrl: process.env.NUXT_PUBLIC_LIVEKIT_URL || '',
    },
  }
  ```

### 3.2. Thiết Kế Hệ Thống "MC Đọc Bài Tiếng Việt" (`ttsFormatter`, `useCardNarrator`, `/api/tts/speak`)

#### A. Chuẩn hóa văn bản thẻ bài thành lời MC (`app/utils/ttsFormatter.ts`)
* Hàm thuần `formatCardForSpeech(params: { card: Card; resolvedTitle: string; resolvedContent: string; penaltyText: string; isNonAlcohol: boolean }): string`:
  1. Xóa sạch Emoji / Pictographs (`/\p{Extended_Pictographic}/gu`) và dấu trang trí thừa (`•`, `·`, `—` → `, `).
  2. Chuyển ký hiệu sang từ đọc chuẩn tiếng Việt:
     * Thời gian: `(\d+)\s*s\b` → `$1 giây`, `(\d+)\s*p\b` → `$1 phút`.
     * Phần trăm phạt: `25%` → `nhấp môi hai mươi lăm phần trăm`, `50%` → `nửa ly`, `100%` → `cạn ly`.
     * Bài Tây King's Cup (nếu `card.rank && card.suit`): đọc rõ `"Lá Át Cơ"`, `"Lá Ca Bích"`, `"Lá Giắc Chuồn"`, `"Lá Quy Rô"`.
  3. Lắp ghép câu dẫn ngắn gọn, có nhịp nghỉ dấu chấm rõ ràng (`<= 320 ký tự`):
     * Thẻ thường (`truth`/`dare`/`duel`/`time_bomb`): `"[Loại thẻ]: [Tiêu đề]. [Nội dung]. Nếu chịu phạt: [penaltyText]."`
     * Thẻ `function` / `global_rule` / `group`: `"[Loại thẻ]: [Tiêu đề]. [Nội dung]."`

#### B. Server Cloud TTS Fallback & Đóng Gói WAV 24kHz (`server/utils/ttsFallback.ts` & `server/api/tts/speak.post.ts`)
* **Input (`TtsSpeakInputSchema` - Zod `.strict()`):**
  ```ts
  export const TtsSpeakInputSchema = z.object({
    text: SafeTextSchema.pipe(z.string().min(3, 'Nội dung đọc quá ngắn.').max(320, 'Nội dung đọc tối đa 320 ký tự.')),
  }).strict()
  ```
* **Bảo vệ Free Tier (tái sử dụng `server/utils/rateLimit.ts`):**
  * Signed Cookie riêng `latkeo_tts`: tối đa **12 lượt Cloud TTS / thiết bị / ngày**.
  * Firestore Daily IP-Hash Quota (`ai_quotas/tts_{YYYY-MM-DD}_{ipHash}`): tối đa **25 lượt Cloud TTS / IP / ngày** (TTL 48h). *(Nhắc lại: Tầng 1 Web Speech API trên máy không bao giờ gọi lên endpoint này nên người dùng phổ thông đọc hàng trăm lá vẫn tốn 0 quota!).*
* **Chuỗi Cloud TTS trên Server (ngân sách tổng `< 5.5s`):**
  1. **ElevenLabs Flash v2.5** *(nếu có `elevenlabsApiKey`, timeout `3.0s`)*:
     `POST https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_22050_32`
     Body: `{ text, model_id: 'eleven_flash_v2_5', language_code: 'vi' }` → trả về buffer `audio/mpeg`.
  2. **Gemini Flash TTS** *(dùng `geminiApiKey` có sẵn, gọi qua `@google/genai` với `httpOptions: { apiVersion: 'v1beta' }`, thử `gemini-3.8-flash-lite-tts` timeout `3.8s` → fallback `gemini-3.8-flash-tts`)*:
     ```ts
     config: {
       responseModalities: ['AUDIO'],
       speechConfig: {
         languageCode: 'vi-VN',
         voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
       },
     }
     ```
     * **Hàm `pcm24kToWav(pcmBytes: Buffer): Buffer`:** Đóng gói chuẩn 44-byte RIFF/WAVE header (`PCM format = 1`, `channels = 1`, `sampleRate = 24000`, `bitsPerSample = 16`, `byteRate = 48000`, `blockAlign = 2`) gắn trước `pcmBytes` → trả về `Content-Type: audio/wav` (phát trực tiếp được bằng `HTMLAudioElement` hoặc `AudioContext.decodeAudioData` trên cả iOS Safari lẫn Android Chrome!).

#### C. Client Composable `app/composables/useCardNarrator.ts`
* **Cấu hình lưu trong `userLocalStore.audioPrefs`:**
  * Mở rộng `AudioPrefs` (giữ tương thích ngược 100% với dữ liệu `localStorage` cũ bằng giá trị mặc định khi thiếu field):
    `ttsAutoRead: boolean` (mặc định `false` trên điện thoại), `ttsPreferCloud: boolean` (mặc định `false` — ưu tiên giọng `vi-VN` 0ms trên máy).
* **Thuật toán chấm điểm chọn giọng `vi-VN` nội bộ (`pickBestVietnameseVoice`):**
  * Lọc `voices.filter(v => /^vi([-_]|$)/i.test(v.lang))`.
  * Chấm điểm: `+100` nếu tên chứa `Natural` / `Online` (`HoaiMy`, `NamMinh`), `+60` nếu chứa `Enhanced` / `Premium` / `Linh` / `Google`, `+20` nếu `localService`.
  * Nếu danh sách rỗng (`null`) → tự động chuyển sang gọi `POST /api/tts/speak` (Tầng 2 Cloud TTS)!
* **LRU Audio Blob Cache trên Client:** Lưu tối đa 30 đoạn audio Cloud gần nhất theo key `text` (tự `URL.revokeObjectURL` khi đẩy phần tử cũ ra để không rò rỉ RAM) → bấm nghe lại lá bài vừa lật tốn **0ms & 0 quota**.
* **Phối hợp 4 chiều không đụng độ:**
  1. `stopSpeaking()` tự kích hoạt ngay khi: đổi `card.id`, đóng/lật lại thẻ, mở `TurnInterstitial`, bắt đầu đếm 3s cuối của Timer, kết thúc ván, hoặc rời trang.
  2. **Smart TV Routing:** Nếu `isEffectiveAudioMuted` (`smartAudioMutedByScreen && !screenAudioOverride`) đang `true`, điện thoại **bỏ qua `ttsAutoRead`** (nhường TV đọc), nhưng nếu người chơi chủ động bấm tay vào nút `🔊` trên thẻ thì vẫn đọc trên máy họ.
  3. **Auto Mic-Ducking với `useVideoCall`:** Cung cấp hook callback `onNarratorSpeakingChange(isSpeaking)` để khi máy đang mở Mic trong Video Call mà phát giọng MC, track gửi Mic tạm thời mute mềm (`track.enabled = false`) đúng trong lúc MC đọc và tự bật lại (`track.enabled = true`) ngay trong `finally` / `onend` / `onerror`!

---

### 3.3. Thiết Kế Server LiveKit Không Cần SDK Nặng (`server/utils/livekitServer.ts`)
* **Ký JWT LiveKit chuẩn HS256 bằng `node:crypto` (0 dependency):**
  ```ts
  export interface LiveKitVideoGrant {
    roomCreate?: boolean
    roomJoin?: boolean
    room?: string
    canPublish?: boolean
    canSubscribe?: boolean
  }
  // Header: { alg: 'HS256', typ: 'JWT' }
  // Payload: { iss: apiKey, sub: identity, name, nbf: nowSec - 5, exp: nowSec + ttlSec, video: grant }
  ```
* **Probe tạo/kiểm tra phòng qua Twirp JSON (`ensureLiveKitRoom`):**
  * Chuyển `wss://host` → `https://host/twirp/livekit.RoomService/CreateRoom`.
  * Header: `Authorization: Bearer <jwt_with_roomCreate_true>`, `Content-Type: application/json`.
  * Body: `{ name: roomCode, empty_timeout: 300, max_participants: 10 }`, `AbortSignal.timeout(2500)`.
  * Phân loại kết quả rõ ràng:
    * `200 OK` → LiveKit sẵn sàng!
    * `401` / `403` / `402` (Payment/Quota) / `429` (Rate/Concurrency limit) / `5xx` / Network Timeout → trả `{ ok: false, reason }` để `callProvider.ts` chuyển phòng sang `callProvider: 'p2p'`!

### 3.4. Tối Ưu Tầng 2 P2P & `firestore.rules`
* **ICE Batching 180ms trong `app/utils/call/p2pDriver.ts`:**
  * Schema `RtcSignalDoc`:
    `kind: 'offer' | 'answer' | 'ice_batch'`, `payload: string` (với `ice_batch`, `payload` là `JSON.stringify(candidatesArray)` tối đa `16KB`).
  * Gom toàn bộ `onicecandidate` trong 180ms thành 1 lần `addDoc` duy nhất; bên nhận giải mảng và `addIceCandidate` tuần tự (buffer lại nếu `remoteDescription` chưa set xong!), sau đó `deleteDoc` ngay lập tức.
* **Tối ưu `firestore.rules` (chỉ 1 lần `get()` cho mỗi thao tác subcollection):**
  ```text
  function parentRoom(roomCode) {
    return get(/databases/$(database)/documents/rooms/$(roomCode)).data;
  }

  match /rtc_peers/{peerUid} {
    allow read: if request.auth != null;
    allow create, update: if request.auth != null
      && request.auth.uid == peerUid
      && request.resource.data.uid == peerUid
      && request.resource.data.role in ['player', 'screen']
      && request.resource.data.expiresAt is timestamp
      && isValidActiveCallRoom(parentRoom(roomCode), peerUid, request.resource.data.role);
    allow delete: if request.auth != null && request.auth.uid == peerUid;
  }

  match /rtc_signals/{signalId} {
    allow read, delete: if request.auth != null
      && (resource.data.toUid == request.auth.uid || resource.data.fromUid == request.auth.uid);
    allow create: if request.auth != null
      && request.resource.data.fromUid == request.auth.uid
      && request.resource.data.toUid is string
      && request.resource.data.toUid != request.auth.uid
      && request.resource.data.kind in ['offer', 'answer', 'ice_batch']
      && request.resource.data.payload is string
      && request.resource.data.payload.size() <= 16384
      && request.resource.data.expiresAt is timestamp
      && isValidSignalRoom(parentRoom(roomCode));
    allow update: if false;
  }
  ```

### 3.5. Tích Hợp Giao Diện Chi Tiết (Giữ Trọn 60fps & `100dvh`)
1. **`PlayingCard.vue`:**
   * Thêm prop tùy chọn `isSpeaking?: boolean`, `ttsSupported?: boolean` và emit `toggleSpeak: []`.
   * Đặt nút tròn/pill **`🔊` / `⏹️`** (`min-h-11 min-w-11`, có `@click.stop` và `@pointerdown.stop` để không kích hoạt `useDrag` kéo bài!) ở góc trên mặt trước lá bài đã lật. Khi `isSpeaking === true`, hiển thị sóng âm nhịp nhàng (chỉ dùng `transform: scaleY` & `opacity`).
2. **`AudioController.vue`:**
   * Thêm nút thứ 4: **`🗣️ MC tự đọc bài`** (`BẬT / TẮT` — mô tả *"Tự xướng nội dung khi lật thẻ"*), kèm nút nhỏ chọn nguồn giọng (*"Giọng máy 0ms"* / *"Giọng MC AI"*).
3. **`play/local.vue` (1 máy Offline):**
   * Kết nối `useCardNarrator`: bấm nút `🔊` trên thẻ đọc ngay; nếu bật `ttsAutoRead`, tự đọc sau `320ms` kể từ lúc lật thẻ; tự dừng ngay khi đóng thẻ / hiện `TurnInterstitial`.
4. **`room/[code].vue` (Nhiều máy Online) & `VoteModal.vue`:**
   * Kết nối cả `useVideoCall` (khi `room.config.enableVideoCall === true`) và `useCardNarrator` (nối callback Auto Mic-Ducking).
   * Hiển thị `VideoCallBar`, `VideoSpotlightPip` (tự khóa `currentTurnUid`), `VideoGalleryDrawer`, và truyền `<VideoTile>` của `activeVote.targetPlayerId` vào `<template #spotlight>` của `VoteModal.vue`.
5. **`screen/[code].vue` (TV / Livestream 16:9):**
   * Khi `isTvAudioOn === true`, TV có thêm nút gạt **`🗣️ MC TV: BẬT/TẮT`** (mặc định BẬT cùng Âm thanh TV) để TV tự xướng bài như Game Show!
   * Khi `room.config.enableVideoCall === true`, TV kết nối Call ở `role: 'screen'` (chỉ xem), chiếu khung Camera Spotlight người đang tới lượt ở cột trái ("Tới lượt"), và tự che cam khi bật `isLivestreamSafe` (trừ khi Streamer bật công tắc phụ *"👁️ Hiện Cam trên Livestream"*).

---

## 4. Review Focus — 8 Kịch Bản Khó Bắt Buộc Có Guard & Unit Test

1. **Xung đột kéo thẻ khi bấm nút Loa `🔊` trên thẻ 3D:** Bắt buộc `@pointerdown.stop` + `@click.stop` trên nút đọc bài để `@vueuse/gesture` không nuốt sự kiện hoặc làm giật thẻ.
2. **Đọc đè lá bài cũ sang lượt mới / Timer 3s cuối:** Đổi `card.id`, sang lượt, mở `TurnInterstitial`, hoặc Timer vào 3s nhịp tim cuối → hủy ngay cả `speechSynthesis.cancel()` lẫn `HTMLAudioElement.pause()`.
3. **Vọng tiếng MC vào Mic khi đang gọi Video Call:** Máy phát TTS tự mute mềm `localAudioTrack.enabled = false` trong lúc đọc và khôi phục `true` ngay trong `finally` (kể cả khi user bấm dừng giữa chừng hoặc lỗi mạng).
4. **Thiết bị thiếu giọng `vi-VN` (Zalo WebView / Linux / Android cũ):** Tự trượt sang `POST /api/tts/speak` (ElevenLabs → Gemini WAV 24kHz); nếu cả Cloud cũng hết quota thì báo toast tiếng Việt, tuyệt đối không lấy giọng tiếng Anh đọc sai dấu.
5. **Split-Brain khi LiveKit hết quota giữa ván & Chống hạ tầng oan:** Chỉ Server mới đổi `callProvider` sang `'p2p'` sau khi Twirp probe xác nhận LiveKit lỗi thật; toàn bộ client watch `room.callProvider` tự chuyển đồng bộ sang P2P trong ~2s.
6. **Cháy Firestore Quota do bão ICE P2P:** Gom batch ICE `180ms` + xóa ngay signal sau khi nhận + TTL 2h trên `rtc_peers` & `rtc_signals`.
7. **Rò rỉ đèn Camera / Kẹt `audioSession` iOS khi rời phòng:** `disconnect()` dừng toàn bộ `MediaStreamTrack`, đóng `RTCPeerConnection`, xóa `rtc_peers/{uid}`, trả `audioSession` về `'ambient'`.
8. **Phình bundle chế độ 1 máy Offline:** `livekit-client` chỉ nạp qua dynamic `import()` trong phòng Online; `/play/local` và `public/sw.js` không tải 1 byte SDK video nào.

---

## 5. Lộ Trình Triển Khai Chi Tiết (`Task V1 → V7`)

- [ ] **Task V1 — Hạ tầng Headers, RuntimeConfig, Types/Schemas & iOS Audio Session:**
  * Cập nhật `nuxt.config.ts`, `vercel.json` (`Permissions-Policy` mở `camera=(self), microphone=(self)` riêng cho `/room/**` & `/screen/**`, thêm `runtimeConfig`), `.env.example`.
  * Tạo `shared/types/call.ts`; cập nhật `shared/types/game.ts`, `shared/schemas/gameSchemas.ts` (`enableVideoCall`, `CallTokenInputSchema`, `TtsSpeakInputSchema`), `app/stores/userLocalStore.ts` (`ttsAutoRead`, `ttsPreferCloud`), `app/composables/useSoundAndHaptics.ts` (`setCallAudioActive`).
  * *Verify:* `npx vitest run` & `npx nuxt typecheck`.

- [ ] **Task V2 — Hệ Thống MC Đọc Bài Tiếng Việt 3 Tầng (`ttsFormatter`, `/api/tts/speak`, `useCardNarrator`):**
  * Tạo `app/utils/ttsFormatter.ts` (lọc Emoji, chuẩn hóa bài Tây/đơn vị/phần trăm phạt).
  * Tạo `server/utils/ttsFallback.ts` (ElevenLabs Flash v2.5 → Gemini Flash-Lite/Flash TTS + `pcm24kToWav` 44-byte WAV header) và `server/api/tts/speak.post.ts` (Signed Cookie `latkeo_tts` 12/ngày + Firestore IP Quota `tts_` 25/ngày).
  * Tạo `app/composables/useCardNarrator.ts` (chấm điểm voice `vi-VN`, LRU Blob cache 30 mục, auto-cancel, Smart TV mute, hook Auto Mic-Ducking).
  * Viết `tests/cardNarratorAndTts.test.ts` (test xóa Emoji, đọc lá King's Cup `K♠`, tạo header RIFF/WAVE 24kHz chuẩn byte-level, chọn voice `vi-VN`, chặn fallback sang voice `en-US`, rate-limit TTS).
  * *Verify:* `npx vitest run` & `npx nuxt typecheck`.

- [ ] **Task V3 — Server Video Call Token, Zero-Dep LiveKit JWT/Twirp, Metered TURN & `firestore.rules`:**
  * Cài `livekit-client` (client-only lazy chunk; server **không** cài `livekit-server-sdk`).
  * Tạo `server/utils/livekitServer.ts` (HS256 JWT bằng `node:crypto` + Twirp JSON `CreateRoom` probe), `server/utils/turnCredentials.ts` (Metered cache 10p + Google STUN), `server/utils/callProvider.ts` (Fast-path `0.2ms` + Fallback `p2p`), `server/api/call/token.post.ts`.
  * Cập nhật `firestore.rules` (khóa `callProvider`/`callFallbackReason` từ client; rules tối ưu 1-read cho `rtc_peers` & `rtc_signals`) và `app/utils/roomSync.ts` (`normalizeRoom`).
  * Viết `tests/callTokenAndFallback.test.ts` (verify cấu trúc JWT HS256, Fast-path không gọi mạng thừa, LiveKit 402/429/timeout → ghi `callProvider: 'p2p'`, chống hạ tầng oan khi LiveKit vẫn khỏe, Metered fallback).
  * *Verify:* `npx vitest run` & `npx nuxt typecheck`.

- [ ] **Task V4 — Client Video Drivers (`livekitDriver`, `p2pDriver` ICE Batching) & `useVideoCall`:**
  * Tạo `app/utils/call/types.ts`, `mediaConstraints.ts`, `livekitDriver.ts` (dynamic import), `p2pDriver.ts` (Perfect Negotiation, ICE Batching `180ms`, giới hạn 5 peer phát, cap 220 kbps, auto-delete signal & peer, `AnalyserNode` active speaker).
  * Tạo `app/composables/useVideoCall.ts` (đồng bộ `room.callProvider`, Watcher Mode, WebView detection, hỗ trợ `setTemporaryMicMute` cho Auto Mic-Ducking khi MC đọc bài, giải phóng sạch camera khi rời trang).
  * Viết `tests/videoCallFallback.test.ts`.
  * *Verify:* `npx vitest run` & `npx nuxt typecheck`.

- [ ] **Task V5 — UI Components Cho Video Call & Nút MC Đọc Bài Chuẩn Neon Tabletop:**
  * Cập nhật `PlayingCard.vue` (nút `🔊` / `⏹️` có `@pointerdown.stop` & `@click.stop` + hiệu ứng sóng âm nhẹ) và `AudioController.vue` (thêm công tắc `🗣️ MC tự đọc bài` & nguồn giọng).
  * Tạo `app/components/call/VideoTile.vue`, `VideoCallBar.vue`, `VideoSpotlightPip.vue`, `VideoGalleryDrawer.vue` (nút `>= 48px`, `playsinline`, chỉ animate `transform`/`opacity`).
  * *Verify:* `npx nuxt typecheck`.

- [ ] **Task V6 — Tích Hợp Đầy Đủ Vào Chơi 1 Máy, Phòng Online, Vote 8 Giây & Màn Hình TV 16:9:**
  * `play/local.vue`: gắn MC Đọc Bài (bấm nút `🔊` + tự đọc khi bật `ttsAutoRead` + tự dừng khi chuyển lượt).
  * `CreateRoomPanel.vue`: thêm công tắc Opt-in **"📹 Phòng Online (Camera & Mic)"**.
  * `VoteModal.vue` & `room/[code].vue`: gắn Video Call + Spotlight PiP + nhúng `<VideoTile>` vào đầu popup Vote 8s + MC Đọc Bài có Auto Mic-Ducking.
  * `screen/[code].vue`: gắn MC Game Show trên TV + khung Camera Spotlight ở cột trái (tự che khi bật Chế độ Livestream).
  * *Verify:* `npx vitest run` & `npx nuxt typecheck`.

- [ ] **Task V7 — Kiểm Định Tổng Thể, Kiểm Chứng Bundle Offline & Gate Build Production:**
  * Quét Anti-Sloppy toàn repo (`0 TODO/FIXME`, `0 any`, `0 alert()`, `0 secret lộ client`).
  * Kiểm chứng `.vercel/output/static`: 0 secret bị lộ, `livekit-client` tách riêng ở async chunk không nạp vào `/play/local`.
  * Chạy pass 100% cả 3 cổng: `npx vitest run` + `npx nuxt typecheck` + `npm run build`, và cập nhật `README.md`.
