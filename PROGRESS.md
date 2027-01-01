# Tiến độ Triển khai Dự án **LẬT KÈO** (Drinking Card Game)

> Theo dõi tự động 11 Tasks theo kế hoạch [k_ho_ch_tri_n_khai_web_game_drinking_card_nuxt.md](docs/k_ho_ch_tri_n_khai_web_game_drinking_card_nuxt.md).

## Phase 1: Core Engine, Kho 320+ Lá Bài, Chơi 1 Máy & King's Cup (100% Offline)
- [x] **Task 1** (`DONE`): Khởi tạo Nền tảng, Cấu hình Nuxt 4 & Design System LẬT KÈO
- [x] **Task 2** (`DONE`): Thuật toán Pacing Shuffle & Kho Nội Dung 320+ Lá Bài Độc Bản
- [x] **Task 3** (`DONE`): Máy Trạng Thái Ván Chơi (`useGameEngine`, `gameStore`, `userLocalStore`)
- [x] **Task 4** (`DONE`): Hệ thống Âm thanh 2 Kênh (`SFX` + `DMCA-Safe BGM`), Vật lý Thẻ 3D & Timer
- [x] **Task 5** (`DONE`): Đóng gói Luồng Chơi 1 Máy, King's Cup & Xuất Ảnh Story 9:16 *(Phase 1 Gate: typecheck + vitest + build)*

## Phase 2: Multiplayer Realtime (Firebase) & Màn Hình TV / Livestream 16:9
- [x] **Task 6** (`DONE`): Hạ tầng Firebase Admin, Tạo Phòng & Quy tắc Bảo mật `firestore.rules`
- [x] **Task 7** (`DONE`): Phòng Chờ QR, Đồng bộ Bàn chơi Đa thiết bị, Vote 8s & Reaction
- [x] **Task 8** (`DONE`): Màn hình Chung TV / Livestream `/screen/[code]` *(Phase 2 Gate: typecheck + vitest + build)*

## Phase 3: AI 7 Bước Bất Tử, Custom Deck Studio Chia Sẻ 1 Chạm & Build Production
- [x] **Task 9** (`DONE`): Lá chắn Rate Limit 3 Lớp & AI Engine 7 Bước
- [x] **Task 10** (`DONE`): Custom Deck Studio (`/studio`) & Chia sẻ Link/Mã 1 Chạm qua Zalo
- [x] **Task 11** (`DONE`): Tổng kiểm tra Chất lượng, SEO/OG, PWA & Production Build *(Phase 3 Gate: typecheck + vitest + build)*

---

## Backlog Polish (gom cho Task 11, từ các Reviewer) — ✅ đã xử lý hết ở Task 11
- Ván 2 người: 1 người Tạm nghỉ làm kết thúc ván (nên coi `paused` không phải thiếu người / hỏi xác nhận).
- Persist `pendingGroupPicker` / `pendingMatePicker` / `pendingKingRuleModal` để F5 mở lại modal.
- Âm thanh TV (`/screen`) chỉ sống trong phiên, không ghi đè `audioPrefs` của máy.
- Bộ đếm `n/16` ở lobby lệch với rules (ghế `quit` vẫn tính) → sửa câu hiển thị hoặc thu hồi ghế quit.
- Ẩn nút "Chơi lại"/"Về nhà" của `EndGameAwards` trên màn TV.
- `safe-area-inset-top` cho header khi chạy PWA standalone.
- `pendingHotCard` ở phòng multiplayer mất khi F5 → lưu `sessionStorage` theo mã phòng.
- Lỗi kết nối Firebase Admin ở `/api/ai/generate-deck` → trả 503 tiếng Việt thay vì 500 chung.
- Studio: nhập file `.json` có `shareCode` thì giữ `sharedHash` của file (không tính lại); che tên bộ 18+ khi chưa xác nhận tuổi.

## Ghi chú Môi trường (Windows)
- `npx vitest run` phải chạy với cwd chữ ổ đĩa **HOA** (`Set-Location 'D:\ca_nhan\Drinking-Card-Game'` trong PowerShell). Nếu mở từ `d:\` (thường), vitest nạp runner 2 lần và mọi suite báo `Cannot read properties of undefined (reading 'config')` — lỗi môi trường, không phải lỗi code.

## Nhật ký Kiểm định (Audit Log)
- **Task 1 (`VERDICT: PASS`)**: Cài đặt toàn bộ dependencies, `.env.example`, `nuxt.config.ts`, `vitest.config.ts`, `main.css`, `AmbientBackground.vue`, `app.vue`, `shared/types/game.ts`, `shared/schemas/gameSchemas.ts` (`z.partialRecord` + `.strict()`). `npx nuxt typecheck` PASS (0 errors).
- **Task 2 (`VERDICT: PASS`)**: `useSeededShuffle.ts`, `decks/index.ts`, 342 lá bài độc bản (`chill`: 86, `party`: 96, `couple`: 80, `spicy-18`: 80), `kings-cup.ts` (13 luật + 12 gợi ý lá J + 52 lá), `penalties.ts` (50 biến thể). `npx vitest run` (23/23 tests PASS) & `npx nuxt typecheck` PASS.
- **Task 3 (`VERDICT: PASS`)**: `useGameEngine.ts`, `userLocalStore.ts`, `gameStore.ts`, `tests/useGameEngine.test.ts` (Đảo chiều, Khiên, Cạ cứng liên đới, Luật ngầm, King's Cup 4 lá K, Thêm/Nghỉ/Rời bàn, Vote Hòa là Phạt, Bảng Phong Thần). `npx vitest run` (31/31 tests PASS) & `npx nuxt typecheck` PASS.
- **Task 4 (`VERDICT: PASS`)**: `useSoundAndHaptics.ts` (2 kênh SFX + DMCA-Safe Procedural BGM + Smart Audio Routing + Wake Lock + Vibration), `AudioController.vue`, `PlayingCard.vue` (GSAP 3D Flip + @vueuse/gesture Swipe + Holo Shimmer + Smart Penalty), `TimerOverlay.vue` (Nhịp tim 3s cuối + Bom ẩn + Host Force 5/10/15s), `KingsCupRing.vue` (Vòng 52 lá + 4 lá K). `npx vitest run` (31/31 PASS) & `npx nuxt typecheck` PASS.
- **Task 5 (`VERDICT: PASS` — vòng 2, sau 1 lần REJECT)**: `index.vue`, `setup.vue`, `play/local.vue`, `TurnInterstitial`, `ActiveRulesBar`, `KingsCupRuleModal`, `GroupPenaltyPicker`, `ShieldPromptModal`, `PlayerDrawer`, `LocalVoteModal`, `EndGameAwards` (PNG 1080x1920 + `navigator.share`), `lobby/*` (`ModeSelector`, `AgeGateModal`, `KingsCupRulesEditor`, `PlayerSetup`), `utils/createId.ts`, `tests/gameStoreLocal.test.ts`. Vòng 1 sửa: lá lật 2 lần khi tạm nghỉ/đầu hàng, số lượt J/Cạ cứng/Q bị hụt 1, Khiên cho người bị Cạ cứng kéo theo. **Phase 1 Gate:** `npx vitest run` (41/41 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS.
- **Task 6 (`VERDICT: PASS` — vòng 2, sau 1 lần REJECT)**: `server/utils/firebaseAdmin.ts`, `server/api/rooms/create.post.ts` (verifyIdToken + zod + `.create()` retry 3), `shared/utils/room.ts`, `app/utils/roomSync.ts`, `app/composables/useFirebaseRoom.ts`, `app/plugins/firebase.client.ts` (lazy), `firestore.rules`, `firebase.json`, `tests/roomInfra.test.ts`. Lệch đặc tả có chủ đích: sửa biểu thức Host Takeover (bản gốc chặn mọi ghi khi host offline), khóa deck sau lobby, takeover dự phòng khi lượt đứng 150s, chặn "vote ma". `npx vitest run` (61/61 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS. ⚠️ `firestore.rules` mới kiểm bằng suy luận — cần thử trên Rules Playground trước khi lên production.
- **Task 7 (`VERDICT: PASS` — vòng 1)**: `pages/room/[code].vue` (lobby realtime, rejoin đúng ghế, bàn chơi đồng bộ, Skip AFK, Takeover có modal xác nhận, 9 trạng thái lỗi), `VoteModal.vue` (8s cục bộ theo voteId, Hòa là Phạt, công khai người bấm Phạt, Host Chốt nhanh), `ReactionOverlay.vue` (throttle 1.5s, Bézier), `QrInviteModal.vue`, `ProfileQuickForm.vue`, `CreateRoomPanel.vue` (async chunk), `utils/roomTurn.ts`, `utils/cardAction.ts`, `tests/roomTurn.test.ts`. Sửa bug Luật Vua/Cạ cứng dư 1 lượt ở multiplayer. `npx vitest run` (76/76 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS.
- **Task 8 (`VERDICT: PASS` — vòng 1)**: `pages/screen/[code].vue` (16:9 chỉ xem, Livestream Safe Overlay, BGM/SFX TV, `hasScreenAudio`), nhánh rules spectator chỉ đổi `hasScreenAudio`, Smart Audio Routing trên điện thoại, timer đồng bộ `startedAt`, ghế "ma" lobby, vote/timer làm mới `turnUpdatedAt`, `tests/phase2Gate.test.ts` (F5 giữa ván, 4 phiếu đồng thời, Cạ cứng rời bàn, Host takeover). **Phase 2 Gate:** `npx vitest run` (88/88 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS.
- **Task 9 (`VERDICT: PASS` — vòng 1)**: `server/utils/turnstile.ts`, `server/utils/rateLimit.ts` (HMAC cookie 5/ngày + cooldown 60s `hot_card`, `ai_quotas` IP-hash 15/ngày TTL 48h qua transaction), `server/utils/aiFallback.ts` (Gemini → Gemini Lite → Groq 120B → Groq 20B → OpenRouter → Zod Sanitizer → Static Smart Matcher, tổng < 8s), `server/api/ai/generate-deck.post.ts`, `AiPromptModal.vue` (Turnstile lazy, preview, Chế lại), AI chế bài đầu ván (1 máy + lobby phòng), ⚡ AI Chế Kèo Nóng (1 máy + host phòng), `tests/aiSchemaAndRateLimit.test.ts`. `npx vitest run` (102/102 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS.
- **Task 10 (`VERDICT: PASS` — vòng 2, sau 1 lần REJECT)**: `server/api/decks/share.post.ts` (zod, < 20KB, Turnstile, 5 mã/IP/ngày, `.create()` retry 3, TTL 30 ngày), `pages/studio.vue` (danh sách/sửa bộ, AI nháp, `?import=CODE`, chống trùng, AgeGate cho bộ 18+), `studio/CardVisualEditor.vue`, `studio/DeckShareModal.vue` (mã + link + QR + Zalo share + xuất `.json`, cảnh báo bộ đã sửa), `shared/utils/deckShare.ts`, `useTurnstile.ts`, `utils/silentAuth.ts`, `utils/sharedDeckFetch.ts`, `tests/deckShare.test.ts`. Vòng 1 sửa: bộ Studio bị trộn loãng vào kho (`useCustomDeckOnly`). `npx vitest run` (115/115 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS.
- **Task 11 (`VERDICT: PASS` — vòng 1)**: PWA (`manifest.webmanifest`, icon 192/512/maskable/apple-touch, `public/sw.js` offline network-first + versioned cache, `plugins/sw.client.ts`), SEO/OG (`usePageSeo`, `og-image.png` 1200x630, `robots.txt`, noindex play/room/screen), `useTrackEvent` (nuxt-gtag), `vercel.json` + `routeRules` security headers, `app/error.vue`, `utils/inAppBrowser.ts` (Zalo/Messenger fallback), `scripts/render-brand-assets.mjs`, README, 9 mục Backlog Polish. **Phase 3 Gate:** `npx vitest run` (122/122 PASS) + `npx nuxt typecheck` (0 lỗi) + `npm run build` PASS.

## Final End-to-End Audit (`VERDICT: PASS`)
- `npx vitest run`: 11 file, **122/122 PASS** · `npx nuxt typecheck`: **0 lỗi** · `npm run build`: **PASS** (Orchestrator tự chạy lại xác nhận).
- Kho bài thực tế: `chill` 86 · `party` 96 · `couple` 80 · `spicy-18` 80 = **342 lá**; `kings-cup` 13 luật + 12 gợi ý J + 52 lá; `penalties` 50 mẫu (Có cồn 30 · Không cồn 10 · Vận động 10) + 10 lựa chọn nhanh không cồn.
- 6 tiêu chuẩn Mục 7: PASS. 0 secret trong `.vercel/output/static`; `.env` không bị track.
- Còn phải làm tay: thử `firestore.rules` trên Rules Playground, bật TTL, nhập env Vercel (xem README).

## Phase 4 (v2): Video/Voice Call Online 3 Tầng & MC Đọc Bài Tiếng Việt (`Task V1 → V7`)
- [x] **Task V1** (`DONE` — `8925478`): Headers `Permissions-Policy` scoped `/room/**` & `/screen/**`, `runtimeConfig`, `.env.example`, `shared/types/call.ts`, schema `enableVideoCall` + `CallTokenInputSchema` + `TtsSpeakInputSchema`, iOS `audioSession` & SFX ducking (`setCallAudioActive`).
- [x] **Task V2** (`DONE` — `324fa19`): `ttsFormatter.ts`, `server/utils/ttsFallback.ts` (ElevenLabs Flash v2.5 → Gemini Flash-Lite/Flash TTS + 44-byte 24kHz WAV), `/api/tts/speak` (Signed Cookie 12/ngày + IP 25/ngày), `useCardNarrator.ts` (chấm điểm giọng `vi-VN`, LRU Blob cache 30 mục, Auto Mic-Ducking), `tests/cardNarratorAndTts.test.ts`.
- [x] **Task V3** (`DONE` — `59deca3`): `livekit-client` (client-only), zero-dep `livekitServer.ts` (HS256 JWT + Twirp probe), `turnCredentials.ts` (Metered cache 10p + Google STUN), `callProvider.ts` (Fast-path + P2P fallback chống hạ tầng oan), `/api/call/token`, `firestore.rules` (`rtc_peers` & `rtc_signals` + khóa `callProvider`), `tests/callTokenAndFallback.test.ts`.
- [x] **Task V4** (`DONE` — `41c30a9`): `app/utils/call/{types,mediaConstraints,livekitDriver,p2pDriver}.ts` (dynamic import, Perfect Negotiation, ICE Batching 180ms, cap 5 peer & 220kbps, auto-delete signals), `useVideoCall.ts` (Watcher mode, Zalo/Messenger WebView warning, sync `room.callProvider`, Auto Mic-Ducking), `tests/videoCallFallback.test.ts`.
- [x] **Task V5** (`DONE` — `75e337e`): Nút `🔊/⏹️` trên `PlayingCard.vue` (`@pointerdown.stop` & `@click.stop`), cài đặt MC đọc bài trên `AudioController.vue`, `VideoTile.vue`, `VideoCallBar.vue`, `VideoSpotlightPip.vue`, `VideoGalleryDrawer.vue`.
- [x] **Task V6** (`DONE` — `372f52b`): Tích hợp MC đọc bài + Video Call vào `play/local.vue`, `CreateRoomPanel.vue`, `VoteModal.vue` (`#spotlight`), `room/[code].vue` (persistent audio sink qua mọi phase), `screen/[code].vue` (TV MC + Spotlight có khóa Livestream) và dừng MC khi Timer vào 3s cuối.
- [x] **Task V7** (`DONE`): Anti-Sloppy audit, kiểm chứng `.vercel/output/static` (0 secret, `livekit-client` tách async chunk ngoài `/play/local`), cập nhật `README.md`, pass 3 cổng `vitest` + `nuxt typecheck` + `npm run build`.

## Phase 5 (v3): AI Đạo Diễn 3 Hồi & Kịch Bản Theo Bối Cảnh (`Task S1 → S6`)
Kế hoạch: [ke_hoach_nang_cap_kich_ban_ai_dao_dien.md](docs/ke_hoach_nang_cap_kich_ban_ai_dao_dien.md).
- [x] **Task S1** (`DONE`): `personaTags`/`secretNote`, lọc bài theo số người và bàn online, nhịp 15/50/35, `buildScenarioArcDeck`, trộn bài AI không trùng lá và luôn kết bằng cao trào, bỏ ghế đã rời khi bắt đầu ván (`planStartGame`).
- [x] **Task S2** (`DONE`): mục đích `director` (ngân sách 14s, Vercel `maxDuration` 30s), mật báo phòng gửi AI dạng ẩn danh, kho tĩnh dự phòng chia đúng 3 hồi, quota 8 lượt/máy và 20 lượt/IP mỗi ngày.
- [x] **Task S3** (`DONE`): viết lại các lá nhạt ở `party`/`chill`, gắn `minPlayers`/`inPersonOnly`, sửa mô tả lá chức năng lệch engine, `{randomPlayer}` không trùng `{nextPlayer}`.
- [x] **Task S4** (`DONE`): `PersonaFields.vue`, `ScenarioDirectorPanel.vue`, `useAiDeckRequest.ts` (dùng chung với `AiPromptModal`).
- [x] **Task S5** (`DONE`): nối `/setup`, `/room/[code]`, `/play/local`; `planLobbyScenario` ghi bài và cấu hình trong một lần.
- [x] **Task S6** (`DONE`): `npx vitest run` 181/181 PASS · `npx nuxt typecheck` 0 lỗi · `npm run build` PASS · kiểm bằng Chrome 375px với API AI và Firebase giả lập.
- Review độc lập: 0 Critical, 6 Important đã sửa (huy hiệu mật báo chỉ mình thấy, vào phòng bằng transaction, không mất kịch bản khi lưu hỏng, không nhận bài của vibe cũ, báo đúng số lá, không tự khoe tâm trạng cũ). Thêm 31 lá chơi được qua camera (`spicy-18` 101, `couple` 90).
- Còn phải làm tay: thử với key AI thật (xem log `[ai] ...: timeout`) và phòng Firebase thật trên 2 máy.
