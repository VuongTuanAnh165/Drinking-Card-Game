# Kế Hoạch Nâng Cấp Kịch Bản Kịch Tính: AI Đạo Diễn 3 Hồi, Hồ Sơ Mật & Đại Tu Kho Bài

**Mục tiêu:** Biến mỗi ván **LẬT KÈO** (1 máy lẫn Nhiều máy Online) từ bộ câu hỏi ngẫu nhiên rời rạc thành một kịch bản 3 hồi gay cấn, cá nhân hóa theo đúng hồ sơ/mật báo của người chơi trên bàn, đồng thời thay máu toàn bộ các lá bài tĩnh bị nhạt và lọc thông minh theo sĩ số (2 người vs nhóm đông) & hình thức ngồi (chung bàn vs Video Call từ xa).

**Kiến trúc cốt lõi:**
1. Thu thập **"Hồ sơ nhập tiệc"** (`personaTags` + `secretNote` mật báo ẩn danh) ngay lúc thêm người chơi (1 máy) hoặc vào phòng (Nhiều máy), cộng với **"🎬 Bối cảnh bàn chơi"** (`scenarioBrief`) của chủ bàn — tương thích 100% với `firestore.rules` đã publish (không cần sửa rules).
2. Chế độ **AI Đạo Diễn (`purpose: 'director'`)** gửi danh sách nhân vật thật + mật báo + sĩ số + chế độ Online/Offline lên chuỗi AI 7 bước (tối ưu `ThinkingLevel.LOW` cho Gemini 3.8 Flash + Groq 120B) để sinh trọn ván **18–24 lá chia 3 Hồi** (*Châm ngòi & Gài luật → Đấu trí & Khui mật báo → Cao trào Lật Kèo*), mặc định **ẩn nội dung lá bài với cả chủ phòng** để giữ trọn bất ngờ.
3. Khi không dùng AI hoặc mất mạng/hết quota, hệ thống rơi mượt về **Static Smart Matcher có từ điển đồng nghĩa chủ đề** và **Kho 342 lá bài gốc đã được đại tu** (xóa sạch bài khảo sát nhạt, gắn cờ `minPlayers` & `inPersonOnly` để bàn 2 người không bao giờ dính lá Đảo Chiều / Bình Chọn Đám Đông và phòng Online không dính lá đụng chạm vật lý).

**Tech Stack:** Nuxt 4, Vue 3, TypeScript strict, Pinia, Zod v4, Firebase Firestore, `@google/genai` + Groq + OpenRouter.

---

## Global Constraints
- **0 thay đổi bắt buộc trên `firestore.rules`:** Mọi trường mới lưu gọn trong `playersMap[uid]` (`personaTags`, `secretNote`) và `room.config` (`scenarioBrief`, `aiDirectorOnly`) vốn đã được phép cập nhật ở `status == 'lobby'`.
- **Bảo mật "Mật báo ẩn danh":** Giao diện phòng chờ tuyệt đối không hiển thị nội dung `player.secretNote` của người khác (chỉ hiện huy hiệu `🕵️ Đã gửi mật báo`); prompt AI tuyệt đối không tiết lộ ai là người mật báo.
- **Chống Spoil cho Chủ phòng:** Khi AI Đạo Diễn tạo xong kịch bản ở `/setup` hoặc phòng chờ `/room/[code]`, mặc định chỉ hiện tóm tắt số lượng lá theo 3 Hồi (có nút `👁️ Xem trước` tùy chọn nếu chủ phòng muốn kiểm duyệt).
- **An toàn nội dung & Schema:** Giữ nguyên bộ lọc `SafeTextSchema` (`containsProfanityOrExplicit`), không thô tục/khiêu dâm, không ép uống nguy hiểm; giữ biến động hợp lệ `{player}`, `{nextPlayer}`, `{randomPlayer}`, `{oppositeGender}` kết hợp tên nhân vật thật đã khai báo.
- **Đảm bảo Test Offline 100%:** Toàn bộ `tests/deckContent.test.ts` (`>= 320` lá, đủ 7 loại thẻ, đủ quota intensity `1>=12, 2>=30, 3>=18`) và `npx vitest run` chạy offline 100%.

## Review Focus (5 Kịch Bản Dễ Lỗi Cần Có Guard & Unit Test)
1. **Bàn 2 người rút trúng thẻ vô nghĩa:** Khi `playerCount <= 2`, bộ lọc phải loại 100% thẻ `functionEffect === 'reverse'` và thẻ `minPlayers >= 3` ở cả kho bài tĩnh lẫn AI sanitizer.
2. **Phòng Online Video Call rút trúng thẻ bắt chạm tay / chuyền 1 điện thoại:** Khi `isRemote === true`, bộ lọc loại 100% thẻ `inPersonOnly === true`, nhưng vẫn phải đảm bảo mỗi Vibe còn đủ thẻ để tạo bàn 40–60 lá không bị rỗng.
3. **AI sinh tên thật kết hợp biến `{player}` bị `sanitizeVietnameseCardText` xóa nhầm:** Các tên thật viết thường không bọc ngoặc nhọn phải giữ nguyên; nếu AI lỡ bọc tên thật trong `{Tuấn}` thì bộ chuẩn hóa phải chuyển `{Tuấn}` → `Tuấn` thay vì xóa trắng làm hỏng câu!
4. **Thứ tự 3 Hồi của AI Đạo Diễn bị trộn lộn xộn hoặc bị pha loãng bởi bài tĩnh:** Khi `aiDirectorOnly === true` và `aiCards.length > 0`, `createInitialGameState` phải giữ đúng trình tự tăng dần `intensity: 1 → 2 → 3` của bộ bài AI (xáo nhẹ trong từng hồi bằng `deckSeed` để mọi máy đồng bộ 100%).
5. **Gemini 3.8 Flash timeout do thinking mặc định khi sinh 20 lá:** Gắn `thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }` cho model Gemini 3.x và cấp ngân sách `14_000ms` riêng cho `director` để không rớt oan về kho bài tĩnh.

---

### Task S1: Schema Hồ Sơ Mật, Bộ Lọc Ngữ Cảnh (`2-Player` / `Online`) & Engine Kịch Bản 3 Hồi

**Files:**
- Modify: `shared/types/game.ts`
- Modify: `shared/schemas/gameSchemas.ts`
- Modify: `shared/utils/room.ts`
- Modify: `app/composables/useSeededShuffle.ts`
- Modify: `app/data/decks/index.ts`
- Modify: `app/composables/useGameEngine.ts`
- Create: `tests/scenarioEngine.test.ts`

**Interfaces:**
- `PERSONA_PRESETS`: 8 nhãn trạng thái tiếng Việt (`💔 Mới chia tay`, `💘 Đang mập mờ`, `❤️ Đã có chủ`, `💸 Cháy túi`, `😈 Mỏ hỗn cà khịa`, `🍺 Cao thủ không say`, `🤫 Có bí mật động trời`, `💼 Nạn nhân deadline`).
- `Card`: thêm `minPlayers?: number`, `inPersonOnly?: boolean`.
- `Player`: thêm `personaTags?: string[]`, `secretNote?: string`.
- `LocalGameConfig` & `GameRoom['config']`: thêm `scenarioBrief?: string`, `aiDirectorOnly?: boolean`, `isRemote?: boolean`.
- `sanitizeVietnameseCardText(raw, knownPlayerNames?)`: nếu `{TênNgườiChơi}` không thuộc 4 biến chuẩn nhưng là chữ hợp lệ thì giữ lại phần chữ `TênNgườiChơi` thay vì xóa mất chủ ngữ câu!
- `getDeckForConfig(vibe, filter, context?: { playerCount?: number; isRemote?: boolean }): Card[]`
- `buildScenarioArcDeck(aiCards: readonly Card[], seed: number): Card[]` (giữ nhịp 3 hồi `intensity 1 -> 2 -> 3`, xáo định danh từng hồi theo `seed`).
- `buildPacedDeck`: điều chỉnh tỷ lệ nhịp độ sang `15% Lv1 / 50% Lv2 / 35% Lv3` để vào cao trào nhanh hơn.

- [x] Viết test `tests/scenarioEngine.test.ts` cho các trường hợp trên, implement và chạy pass `npx vitest run` + `npx nuxt typecheck`.

---

### Task S2: AI Đạo Diễn 3 Hồi (`purpose: 'director'`), Tối Ưu Gemini 3.8 & Static Synonym Matcher

**Files:**
- Modify: `shared/schemas/gameSchemas.ts` (`AiPlayerInputSchema`, `AiGenerateInputSchema` hỗ trợ `purpose: 'director'`, `prompt` tối đa 500 ký tự, `players` tối đa 16 hồ sơ, `tableMode`, `count` tối đa 24)
- Modify: `server/utils/aiFallback.ts`
- Modify: `server/utils/rateLimit.ts` (`AI_DEVICE_DAILY_LIMIT = 8`, `AI_IP_DAILY_LIMIT = 20`)
- Modify: `server/api/ai/generate-deck.post.ts`
- Modify: `tests/aiSchemaAndRateLimit.test.ts` & `tests/scenarioEngine.test.ts`

**Chi tiết kỹ thuật:**
- `DIRECTOR_SYSTEM_PROMPT` & `buildUserPrompt(req)`:
  - Cho phép AI gọi đích danh người chơi có hồ sơ/drama cụ thể (VD *"Tuấn"*, *"Hà"*) kết hợp linh hoạt với `{player}`, `{nextPlayer}`, `{randomPlayer}`.
  - Bắt buộc cấu trúc 3 Hồi: **Hồi 1 (25%, intensity 1)** gài 1–2 `global_rule` khóa đúng từ khóa nhạy cảm của câu chuyện + câu hỏi châm ngòi; **Hồi 2 (45%, intensity 2)** kèo tiến thoái lưỡng nan, đấu 1v1 (`duel`), bom thời gian chủ đề (`time_bomb`), khui mật báo ẩn danh (*"Có nguồn tin mật báo rằng..."*); **Hồi 3 (30%, intensity 3)** câu hỏi sát thương cao / lật kèo phạt nặng (`penaltyWeight: 3`).
  - Tự thích nghi theo `playerCount === 2` (cấm bình chọn đám đông, cấm `reverse`, tập trung đấu tâm lý 1-1 & cược đồng thanh 1-2-3) và `tableMode === 'online_video' | 'online_room'` (thử thách qua Camera/Mic/Màn hình điện thoại, 0 đụng chạm vật lý).
- Thêm `ThinkingLevel.LOW` cho Gemini 3.x để tránh nghẽn 4.5s; nâng ngân sách `director` lên `14_000ms` (giữ nguyên mặc định `buildProviderSteps(keys)` cho backward-compatibility).
- Nâng cấp `staticSmartMatch` với bảng từ đồng nghĩa chủ đề tiếng Việt (*chia tay/thất tình/ex/cũ, crush/thính/mập mờ, sếp/công ty/lương/deadline, tiền/nợ/cháy túi, bạn thân/phốt...*) và lọc theo `playerCount` + `isRemote`.

---

### Task S3: Đại Tu Kho Bài Gốc (`party.ts`, `chill.ts`, `couple.ts`, `spicy-18.ts`) — Xóa Sạch Bài Nhạt

**Files:**
- Modify: `app/data/decks/party.ts`
- Modify: `app/data/decks/chill.ts`
- Modify: `app/data/decks/couple.ts`
- Modify: `app/data/decks/spicy-18.ts`
- Modify: `tests/deckContent.test.ts` & `tests/scenarioEngine.test.ts`

**Chi tiết nâng cấp nội dung:**
- Rà soát và **viết lại toàn bộ ~80+ lá bài nhạt** ở `party.ts` và `chill.ts` (đặc biệt nhóm `intensity: 1`, `time_bomb`, `dare` vô thưởng vô phạt như báo thức, trà sữa, món ăn đêm, biệt danh tuổi thơ, đứng 1 chân...) thành:
  - **Kèo Khó Xử (Dilemma):** Ép chọn 1 trong 2 hoặc chỉ mặt 1 người tại bàn, không dám chỉ thì uống.
  - **Phone Roulette & Bằng Chứng Sống:** Check tin nhắn ghim, người đầu tiên hiện khi gõ 1 chữ cái, số dư ví, ảnh chụp màn hình gần nhất (làm được cả trực tiếp lẫn giơ lên Camera Online!).
  - **Tâm Lý & Cược Đôi 1-2-3:** Đếm 1-2-3 hô đáp án / giơ số ngón tay đoán ý nhau.
  - **Bom Hẹn Giờ Có Sát Thương:** Thay "hãng trà sữa / topping" bằng *"Lý do chia tay kinh điển"*, *"Câu nói dối kinh điển khi đi trễ/trốn người yêu"*, *"Red flag không thể tha thứ khi yêu"*, *"Câu cửa miệng của sếp/đồng nghiệp thảo mai"*...
- Gắn đầy đủ `minPlayers: 3` cho các lá bầu chọn đám đông / chuyền vòng >=3 người, và `inPersonOnly: true` cho các lá skinship / đụng chạm vật lý ở cả 4 bộ bài, đảm bảo khi lọc `playerCount: 2, isRemote: true` mỗi Vibe vẫn còn `>= 45` lá chất lượng cao!

---

### Task S4: Giao Diện "Hồ Sơ Nhập Tiệc", "Mật Báo Ẩn Danh" & Bảng AI Đạo Diễn

**Files:**
- Modify: `app/stores/userLocalStore.ts` (lưu `personaTags` trong hồ sơ & `savedGroups`)
- Modify: `app/components/lobby/ProfileQuickForm.vue` (chọn nhanh tối đa 3 `PERSONA_PRESETS` + ô `"🤫 Mật báo ẩn danh cho AI Đạo Diễn"`)
- Modify: `app/components/lobby/PlayerSetup.vue` (chọn nhanh `PERSONA_PRESETS` + ghi chú drama riêng cho từng người chơi ở chế độ 1 máy)
- Modify: `app/components/lobby/CreateRoomPanel.vue` (thêm ô tùy chọn `"🎬 Bối cảnh / Kịch bản bàn chơi"` ngay lúc tạo phòng)
- Create: `app/components/lobby/ScenarioDirectorPanel.vue` (bảng điều khiển AI Đạo Diễn 3 Hồi dùng chung cho `/setup` và Lobby `/room/[code]`, có 6 chip kịch bản mẫu, đếm số mật báo đã nhận, Turnstile, chế độ **Giấu nội dung thẻ chống lộ bài** + công tắc *100% bài Kịch bản riêng* vs *Đan xen kho bài*)
- Modify: `app/components/lobby/AiPromptModal.vue` (nâng giới hạn ô nhập lên 400 ký tự, truyền đầy đủ hồ sơ người chơi cho Kèo Nóng & Studio)

---

### Task S5: Kết Nối Toàn Luồng Bàn 1 Máy (`/setup`) & Phòng Nhiều Máy (`/room/[code]`)

**Files:**
- Modify: `app/composables/useFirebaseRoom.ts` (thêm `setLobbyScenario(params: { cards: Card[]; scenarioBrief: string; aiDirectorOnly: boolean })` cập nhật nguyên tử `aiCards` + `config` ở `lobby`; truyền `isRemote: Boolean(room.config.enableVideoCall) || true` cho phòng nhiều máy khi `enableVideoCall` bật)
- Modify: `app/utils/roomSync.ts` (truyền `playerCount` & `isRemote` khi dựng `roomToGameState`)
- Modify: `app/pages/setup.vue` (thay hộp AI phụ bằng `ScenarioDirectorPanel` đặt nổi bật, tự động gom `personaTags` + `secretNote` của toàn bộ người chơi 1 máy)
- Modify: `app/pages/room/[code].vue` (hiển thị chip `personaTags` + huy hiệu `🕵️ Đã thả mật báo` kín đáo trên danh sách phòng chờ; tích hợp `ScenarioDirectorPanel` cho Chủ phòng gom mật báo cả phòng để bấm Đạo Diễn 1 chạm trước khi vào ván; truyền hồ sơ người chơi cho `AiPromptModal` Kèo Nóng giữa ván)

---

### Task S6: Tổng Kiểm Định Chất Lượng, Quét Anti-Sloppy & Build Production

**Files:**
- Modify: `PROGRESS.md`
- Verify: `npx vitest run`, `npx nuxt typecheck`, `npm run build`
