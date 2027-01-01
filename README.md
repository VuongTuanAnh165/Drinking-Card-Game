# LẬT KÈO — Lật bài là tới, Không lối thoát!

Web game bài party / drinking card tiếng Việt (Nuxt 4 + Firebase + AI). Chơi 1 máy offline, phòng nhiều máy realtime qua mã 6 ký tự (hỗ trợ Video/Voice Call Online 3 tầng dự phòng), MC Đọc Bài tiếng Việt 3 tầng, màn TV/Livestream 16:9, Studio tự chế bộ bài và chia sẻ 1 chạm qua Zalo.

## Chạy dự án

```bash
npm install
cp .env.example .env   # điền key (thiếu key nào thì tính năng đó tự tắt, chơi 1 máy vẫn chạy)
npm run dev            # http://localhost:3000
```

## Kiểm tra

```bash
npx vitest run       # unit test, chạy offline 100% (AI/Firebase đã mock)
npx nuxt typecheck   # TypeScript strict
npm run build        # build production (preset Vercel)
```

> **Windows:** chạy vitest với thư mục làm việc có chữ ổ đĩa **HOA** (`Set-Location 'D:\...'` trong PowerShell). Mở từ `d:\` (thường) khiến vitest nạp runner 2 lần và mọi suite báo `Cannot read properties of undefined (reading 'config')` — lỗi môi trường, không phải lỗi code.

Ảnh thương hiệu (icon, favicon, ảnh OG 1200x630) được vẽ bằng `node scripts/render-brand-assets.mjs` (không cần thư viện ngoài) và đã commit trong `public/`.

## Biến môi trường

Xem `.env.example`. Tóm tắt:

| Biến | Dùng cho |
| --- | --- |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Chuỗi AI 7 bước (thiếu key nào bỏ qua bước đó; không key nào thì dùng kho bài tĩnh) |
| `NUXT_PUBLIC_FIREBASE_*` | Firebase client (đăng nhập ẩn danh, Firestore) |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase Admin cho API server (PEM 1 dòng, xuống dòng viết `\n`) |
| `NUXT_PUBLIC_TURNSTILE_SITE_KEY`, `NUXT_TURNSTILE_SECRET_KEY` | Cloudflare Turnstile chống bot cho AI & chia sẻ bộ bài |
| `HMAC_SECRET_KEY` | Ký cookie quota AI + băm IP — **bắt buộc ở production** (`openssl rand -hex 32`) |
| `NUXT_PUBLIC_SITE_URL` | Link chia sẻ, canonical, ảnh OG (VD `https://latkeo.vercel.app`) |
| `NUXT_PUBLIC_GTAG_ID` | Google Analytics 4 — bỏ trống thì không tải gtag |
| `NUXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Video/Voice Call tầng 1 (LiveKit Cloud Free, tối đa 8 người + TV). Bỏ trống sẽ tự trượt sang P2P 0đ |
| `METERED_APP_NAME`, `METERED_API_KEY` | TURN Server vượt 4G/NAT cho tầng dự phòng WebRTC P2P (bỏ trống dùng Google STUN) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `GEMINI_TTS_MODEL` | Giọng MC đọc bài Cloud (tầng 2 khi máy thiếu giọng `vi-VN` hoặc người chơi chọn Giọng AI) |

## Deploy Vercel

1. Import repo vào Vercel (Framework: Nuxt, build `npm run build`).
2. Khai báo toàn bộ biến môi trường ở trên trong **Settings → Environment Variables** (Production). Thay key Turnstile thử nghiệm bằng key thật, đặt `HMAC_SECRET_KEY` ngẫu nhiên, `NUXT_PUBLIC_SITE_URL` đúng tên miền.
3. Thêm tên miền production vào danh sách Hostname của widget Turnstile và **Authorized domains** của Firebase Authentication.
4. `vercel.json` đã cấu hình header bảo mật, cache `immutable` cho `/_nuxt/*` và `no-cache` cho `sw.js` / manifest.

## Cấu hình Firebase

1. Bật **Authentication → Anonymous**.
2. Tạo Firestore (Native mode) rồi deploy rules:
   ```bash
   npx firebase-tools deploy --only firestore:rules --project <project-id>
   ```
   Nên thử các luồng phòng chơi trên **Rules Playground** trước khi mở cho người dùng.
3. Bật **TTL** cho trường `expiresAt` ở 5 collection (Firestore → TTL policies):
   - `rooms` (phòng tự xoá sau 6 giờ)
   - `shared_decks` (mã chia sẻ bộ bài sống 30 ngày)
   - `ai_quotas` (quota AI & TTS theo IP, giữ 48 giờ)
   - `rtc_peers` (subcollection danh sách peer gọi P2P dự phòng, tự xoá sau 2 giờ)
   - `rtc_signals` (subcollection tín hiệu WebRTC SDP/ICE dự phòng, tự xoá sau 2 giờ)

## PWA & Offline

Mở trang 1 lần khi có mạng là service worker (`public/sw.js`, chỉ bật ở production) lưu sẵn `/`, `/setup`, `/play/local`, `/studio` cùng JS/CSS/font. Sau đó tắt mạng vẫn bày bàn và chơi 1 máy bình thường; phòng nhiều máy, AI và chia sẻ mã cần Internet.
