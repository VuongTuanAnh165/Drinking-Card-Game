# Tiến độ Triển khai Dự án **LẬT KÈO** (Drinking Card Game)

> Theo dõi tự động 11 Tasks theo kế hoạch [k_ho_ch_tri_n_khai_web_game_drinking_card_nuxt.md](docs/k_ho_ch_tri_n_khai_web_game_drinking_card_nuxt.md).

## Phase 1: Core Engine, Kho 320+ Lá Bài, Chơi 1 Máy & King's Cup (100% Offline)
- [x] **Task 1** (`DONE`): Khởi tạo Nền tảng, Cấu hình Nuxt 4 & Design System LẬT KÈO
- [x] **Task 2** (`DONE`): Thuật toán Pacing Shuffle & Kho Nội Dung 320+ Lá Bài Độc Bản
- [x] **Task 3** (`DONE`): Máy Trạng Thái Ván Chơi (`useGameEngine`, `gameStore`, `userLocalStore`)
- [x] **Task 4** (`DONE`): Hệ thống Âm thanh 2 Kênh (`SFX` + `DMCA-Safe BGM`), Vật lý Thẻ 3D & Timer
- [ ] **Task 5** (`IN_PROGRESS`): Đóng gói Luồng Chơi 1 Máy, King's Cup & Xuất Ảnh Story 9:16 *(Phase 1 Gate: typecheck + vitest + build)*

## Phase 2: Multiplayer Realtime (Firebase) & Màn Hình TV / Livestream 16:9
- [ ] **Task 6** (`PENDING`): Hạ tầng Firebase Admin, Tạo Phòng & Quy tắc Bảo mật `firestore.rules`
- [ ] **Task 7** (`PENDING`): Phòng Chờ QR, Đồng bộ Bàn chơi Đa thiết bị, Vote 8s & Reaction
- [ ] **Task 8** (`PENDING`): Màn hình Chung TV / Livestream `/screen/[code]` *(Phase 2 Gate: typecheck + vitest + build)*

## Phase 3: AI 7 Bước Bất Tử, Custom Deck Studio Chia Sẻ 1 Chạm & Build Production
- [ ] **Task 9** (`PENDING`): Lá chắn Rate Limit 3 Lớp & AI Engine 7 Bước
- [ ] **Task 10** (`PENDING`): Custom Deck Studio (`/studio`) & Chia sẻ Link/Mã 1 Chạm qua Zalo
- [ ] **Task 11** (`PENDING`): Tổng kiểm tra Chất lượng, SEO/OG, PWA & Production Build *(Phase 3 Gate: typecheck + vitest + build)*

---

## Nhật ký Kiểm định (Audit Log)
- **Task 1 (`VERDICT: PASS`)**: Cài đặt toàn bộ dependencies, `.env.example`, `nuxt.config.ts`, `vitest.config.ts`, `main.css`, `AmbientBackground.vue`, `app.vue`, `shared/types/game.ts`, `shared/schemas/gameSchemas.ts` (`z.partialRecord` + `.strict()`). `npx nuxt typecheck` PASS (0 errors).
- **Task 2 (`VERDICT: PASS`)**: `useSeededShuffle.ts`, `decks/index.ts`, 342 lá bài độc bản (`chill`: 86, `party`: 96, `couple`: 80, `spicy-18`: 80), `kings-cup.ts` (13 luật + 12 gợi ý lá J + 52 lá), `penalties.ts` (50 biến thể). `npx vitest run` (23/23 tests PASS) & `npx nuxt typecheck` PASS.
- **Task 3 (`VERDICT: PASS`)**: `useGameEngine.ts`, `userLocalStore.ts`, `gameStore.ts`, `tests/useGameEngine.test.ts` (Đảo chiều, Khiên, Cạ cứng liên đới, Luật ngầm, King's Cup 4 lá K, Thêm/Nghỉ/Rời bàn, Vote Hòa là Phạt, Bảng Phong Thần). `npx vitest run` (31/31 tests PASS) & `npx nuxt typecheck` PASS.
- **Task 4 (`VERDICT: PASS`)**: `useSoundAndHaptics.ts` (2 kênh SFX + DMCA-Safe Procedural BGM + Smart Audio Routing + Wake Lock + Vibration), `AudioController.vue`, `PlayingCard.vue` (GSAP 3D Flip + @vueuse/gesture Swipe + Holo Shimmer + Smart Penalty), `TimerOverlay.vue` (Nhịp tim 3s cuối + Bom ẩn + Host Force 5/10/15s), `KingsCupRing.vue` (Vòng 52 lá + 4 lá K). `npx vitest run` (31/31 PASS) & `npx nuxt typecheck` PASS.
