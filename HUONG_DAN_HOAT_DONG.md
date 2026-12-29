# Hướng Dẫn Cách Hoạt Động — Ma Sói Online (Werewolf Online)

Tài liệu này giải thích kiến trúc, luồng xử lý, quy tắc vận hành và cách chạy/triển khai dự án **Ma Sói Online (Werewolf Online)**.

---

## 1. Tổng quan dự án

**Ma Sói Online** là trò chơi suy luận xã hội thời gian thực nhiều người chơi (multiplayer) theo mô hình **Server-Authoritative** (máy chủ toàn quyền quyết định trạng thái ván đấu để chống gian lận).

- **Số người chơi:** 4–20 người / phòng
- **Ngôn ngữ giao diện:** Tiếng Việt và Tiếng Anh
- **Số vai trò:** 13 vai trò (7 Cơ bản + 6 Mở rộng)
- **Chế độ chơi:** Classic, Beginner, Advanced, Chaos, Custom
- **Quản trò:** Quản trò tự động (Server Moderator) hoặc Người chơi làm Quản trò (Non-Playing Human Moderator)
- **Tính năng phụ trợ:** Phòng công khai/riêng tư (mã 6 ký tự), link mời `/?join=CODE`, chế độ khán giả, kết nối lại trong 60s, hướng dẫn tân thủ + phòng luyện tập với bot, bạn bè, lịch sử đấu, thành tựu.

---

## 2. Công nghệ sử dụng

| Tầng | Công nghệ |
| :--- | :--- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, `lucide-react` |
| Backend HTTP | Node.js, Express 5 (`trust proxy = 1`) |
| Realtime | WebSocket (`ws` 8.18.1) tại đường dẫn `/ws` |
| Cơ sở dữ liệu | SQLite (`node:sqlite` `DatabaseSync`), chế độ WAL, `foreign_keys = ON` |
| Kiểm thử | Vitest (Unit / Integration / Security), Playwright (E2E đa trình duyệt) |

---

## 3. Cấu trúc thư mục

```text
MaSoi/
├── client/                    # Frontend React + Vite
│   ├── public/assets/         # Hình ảnh bản đồ làng ngày/đêm, nền rừng
│   └── src/
│       ├── components/        # Thành phần UI (bản đồ làng, nhân vật, đồng hồ, hiệu ứng vai trò...)
│       ├── i18n/              # Đa ngôn ngữ (Việt/Anh) & nội dung hướng dẫn tân thủ
│       ├── lib/               # API client, WebSocket client, âm thanh, prefs, helper vai trò
│       └── screens/           # Các màn hình (Auth, Home, Lobby, GameRoom, Results, Profile, Social...)
├── server/                    # Backend Express + WebSocket + Game Engine
│   ├── src/
│   │   ├── index.ts           # Khởi tạo HTTP server, Express API, WebSocketServer, phục vụ static build
│   │   ├── auth.ts            # Xác thực tài khoản & session
│   │   ├── db.ts              # Quản lý SQLite, schema, transaction, phục hồi khi restart
│   │   ├── routes/api.ts      # REST API (/api/*)
│   │   ├── ws/handler.ts      # Xử lý kết nối WS, heartbeat, rate limit, định tuyến sự kiện
│   │   └── game/
│   │       ├── werewolfEngine.ts  # State machine & logic ván đấu Ma Sói (WerewolfMatch)
│   │       └── roomManager.ts     # Quản lý phòng, broadcast state riêng tư, chat, timer, reconnect
│   └── tests/                 # Bộ test Vitest (unit, integration, edge cases, roles, security, stress)
├── shared/                    # Code dùng chung giữa client và server
│   ├── roles.ts               # Định nghĩa 13 vai trò (tên, phe, aura, thứ tự đêm, mô tả)
│   ├── types.ts               # Kiểu dữ liệu TypeScript cho toàn hệ thống
│   └── werewolfRules.ts       # Các hàm quy tắc dùng chung
├── e2e/                       # Test E2E Playwright
├── docs/                      # Tài liệu kỹ thuật chi tiết (kiến trúc mạng, luật, bảo mật, deploy)
├── design-system/             # Quy chuẩn thiết kế giao diện
├── package.json               # Scripts chạy dev/build/start/test
└── Dockerfile                 # Đóng gói chạy production bằng Docker
```

---

## 4. Kiến trúc & Luồng hoạt động tổng thể

```mermaid
flowchart LR
    C[Client React / Vite] -->|HTTP REST /api/*| E[Express 5 Server]
    C -->|WebSocket /ws| W[WS Handler]
    E --> DB[(SQLite werewolf.db)]
    E --> RM[RoomManager]
    W --> DB
    W --> RM
    RM --> ME[WerewolfMatch Engine]
    ME -->|buildPrivateState theo từng user| W
    W -->|Trạng thái đã lọc riêng| C
```

1. **Khởi động Server (`server/src/index.ts`):**
   - Tạo kết nối SQLite (`AppDatabase`). Nếu trước đó server tắt đột ngột khi đang có ván `IN_PROGRESS`, hàm `markOrphanedGamesAborted()` sẽ tự chuyển các ván đó sang `ABORTED`.
   - Khởi tạo `RoomManager` để quản lý danh sách phòng chơi trên bộ nhớ.
   - Gắn REST API tại `/api` và WebSocket server tại `/ws`.
   - Khi chạy production (đã build vào `dist/client`), server phục vụ luôn giao diện tĩnh của client.
2. **Giao tiếp HTTP REST (`/api/*`):**
   - Dùng cho đăng nhập/đăng ký, hồ sơ cá nhân, bảng xếp hạng, bạn bè, lịch sử trận đấu.
   - Riêng API xem chi tiết trận `GET /api/games/:id` sẽ trả về `403 Forbidden` nếu trận đấu còn đang diễn ra (`IN_PROGRESS`), chỉ mở toàn bộ vai trò và lịch sử từng đêm khi trận đã `FINISHED`.
3. **Giao tiếp Realtime WebSocket (`/ws`):**
   - Tự động chọn `wss://` nếu chạy qua `https://`.
   - Client gửi hành động (tạo/vào phòng, sẵn sàng, bắt đầu, dùng kỹ năng đêm, thảo luận, bỏ phiếu, phản ứng cảm xúc...).
   - `RoomManager` chuyển lệnh vào `WerewolfMatch` để kiểm tra hợp lệ và cập nhật trạng thái.
   - Sau mỗi thay đổi, server gọi `buildPrivateState(viewerId)` **riêng cho từng socket** để gửi dữ liệu đúng quyền hạn của người đó.

---

## 5. Vòng đời một ván đấu (State Machine)

Toàn bộ diễn biến ván đấu do `WerewolfMatch` (`server/src/game/werewolfEngine.ts`) điều khiển chặt chẽ qua các trạng thái:

```mermaid
stateDiagram-v2
    [*] --> LOBBY: Tạo phòng (CREATE_ROOM)
    LOBBY --> ROLE_ASSIGNMENT: Chủ phòng bắt đầu (START_GAME)
    ROLE_ASSIGNMENT --> NIGHT: Hết thời gian xem vai trò
    NIGHT --> NIGHT_RESOLUTION: Mọi vai trò hành động xong / hết giờ
    NIGHT_RESOLUTION --> HUNTER_SHOT: Thợ Săn chết (đủ điều kiện bắn)
    NIGHT_RESOLUTION --> DAY_ANNOUNCEMENT: Không có lượt bắn Thợ Săn
    HUNTER_SHOT --> DAY_ANNOUNCEMENT: Sau khi bắn ban đêm
    HUNTER_SHOT --> WIN_CHECK: Sau khi bắn ban ngày
    DAY_ANNOUNCEMENT --> WIN_CHECK: Có phe chiến thắng
    DAY_ANNOUNCEMENT --> DISCUSSION: Hết thời gian công bố bình minh
    DISCUSSION --> VOTING: Đa số bỏ qua / hết giờ
    VOTING --> VOTE_RESOLUTION: Mọi người sống đã vote / hết giờ
    VOTE_RESOLUTION --> VOTING: Hòa phiếu (bỏ phiếu lại lần 1)
    VOTE_RESOLUTION --> HUNTER_SHOT: Thợ Săn bị treo cổ
    VOTE_RESOLUTION --> WIN_CHECK: Xử lý xong kết quả vote
    WIN_CHECK --> NIGHT: Chưa ai thắng (tăng vòng)
    WIN_CHECK --> GAME_FINISHED: Đã xác định phe thắng
    GAME_FINISHED --> LOBBY: Chơi lại (REMATCH)
```

---

## 6. Danh sách 13 vai trò trong hệ thống

Định nghĩa tại `shared/roles.ts`, chia vai trò bằng thuật toán xáo trộn an toàn `crypto.randomInt`.

### Nhóm Cơ bản (Core — 7 vai trò)
- **Dân Làng (Villager):** Không có kỹ năng đêm, tham gia suy luận và bỏ phiếu ban ngày.
- **Ma Sói (Werewolf):** Có kênh chat bí mật ban đêm, cùng nhau chọn 1 nạn nhân ngoài phe Sói để cắn.
- **Tiên Tri (Seer):** Mỗi đêm soi 1 người còn sống để biết phe hoặc vai trò chính xác (tùy luật phòng).
- **Phù Thủy (Witch):** Có 1 Bình Cứu và 1 Bình Độc (mỗi bình dùng tối đa 1 lần trong ván).
- **Thợ Săn (Hunter):** Khi bị loại (đủ điều kiện theo luật phòng) được bắn kéo theo 1 người chơi khác.
- **Bảo Vệ (Guard):** Bảo vệ người chơi vào ban đêm khỏi đòn tấn công của Sói.
- **Thần Tình Yêu (Cupid):** Ghép đôi hai người chơi.

### Nhóm Mở rộng (Expansion — 6 vai trò)
- **Già Làng (Elder)**
- **Thị Trưởng (Mayor)**
- **Thằng Ngố (Jester)**
- **Sát Nhân Hàng Loạt (Serial Killer)**
- **Sói Trắng (White Werewolf)**
- **Vệ Sĩ (Bodyguard)**

---

## 7. Bảo mật, chống gian lận & độ ổn định

- **Cô lập thông tin tuyệt đối:** Không người chơi nào nhận được `role`, `seerResults`, `witchPotions`, hay `tonightWolfVictimId` của người khác còn sống.
- **Cô lập khán giả (Spectator):** Khán giả nhận `EMPTY_PRIVATE_STATE`, không xem được kênh chat Sói hoặc chat người chết.
- **Quy tắc Quản trò người thật:** Dữ liệu `moderatorRoles` chỉ gửi khi `moderatorMode === 'human'` và `viewerId === match.moderatorId` (ghế không tham gia chơi). Chủ phòng có tham gia chơi sẽ không bao giờ thấy vai trò người khác.
- **Phân quyền kênh chat:** `RoomManager.sendChat()` kiểm tra vai trò, trạng thái sống/chết và giai đoạn (ngày/đêm) trước khi chuyển tin nhắn; đồng thời lọc danh sách người bị chặn theo từng người nhận.
- **Chống spam / DoS cơ bản:**
  - Giới hạn 60 message/giây mỗi socket, khung dữ liệu tối đa 16KB.
  - Chat tối đa 5 tin / 5 giây, reaction tối đa 3 lần / 3 giây.
  - Heartbeat ping/pong 15s (server) và đo RTT mỗi 5s (client).
- **Một phiên đăng nhập duy nhất:** Đăng nhập mới cùng tài khoản sẽ đóng kết nối cũ (`SESSION_REPLACED`) và chuyển socket mới vào đúng phòng đang chơi.
- **Cửa sổ kết nối lại (Reconnect):** Người chơi mất mạng được giữ chỗ, vai trò và trạng thái sống trong **60 giây** ở ván đang chạy (`RECONNECT_GRACE_MS = 60000`) và **10 giây** ở phòng chờ.

---

## 8. Lưu trữ dữ liệu (SQLite)

Cơ sở dữ liệu lưu trong file `werewolf.db` (đã được loại trừ trong `.gitignore` để không đẩy dữ liệu local lên Git). Các nhóm dữ liệu chính được lưu:
- Tài khoản, hồ sơ cá nhân, phiên đăng nhập
- Thống kê trọn đời, thống kê theo từng vai trò, thành tựu
- Danh sách bạn bè, lời mời vào phòng, chặn người dùng, báo cáo
- Lịch sử trận đấu hoàn chỉnh

---

## 9. Hướng dẫn chạy & kiểm thử

### Cài đặt và chạy môi trường dev
```bash
cp .env.example .env
npm install
npm run dev
```
- Frontend (Vite): `http://127.0.0.1:5173`
- Backend (HTTP + WS): `http://127.0.0.1:3001` (`ws://127.0.0.1:3001/ws`)

### Build và chạy Production
```bash
npm run build
npm start
```

### Chạy kiểm thử tự động
```bash
npm test          # Chạy test unit, integration, security bằng Vitest
npm run test:e2e  # Chạy test đa trình duyệt bằng Playwright
```

---

## 10. Tài liệu liên quan trong repo

- `docs/GAME_RULES.md` — Đặc tả luật chơi chi tiết
- `docs/GAME_RULE_EDGE_CASES.md` — Các trường hợp ngoại lệ trong luật chơi
- `docs/NETWORK_ARCHITECTURE.md` — Kiến trúc mạng & bảo mật
- `docs/DEPLOYMENT.md` — Hướng dẫn triển khai & Cloudflare Tunnel
- `docs/SECURITY_AUDIT.md` — Báo cáo kiểm tra bảo mật
- `docs/TEST_REPORT.md` — Báo cáo kết quả kiểm thử
