# TypeRush — Deployment & Demonstration Guide

## 1. Local Development
```bash
cp .env.example .env
npm install
npm run dev
```
- Backend HTTP + WebSocket: `http://127.0.0.1:3001` (`ws://127.0.0.1:3001/ws`)
- Frontend Vite Dev Server: `http://127.0.0.1:5173` (proxies `/api` and `/ws` to `3001`)

## 2. Production Build & Start
```bash
npm run build
npm start
```
In production, Express serves `dist/client` directly on `PORT` (default `3001`) alongside `/api` and `/ws`.

## 3. Health Check
`GET /api/health` returns:
```json
{ "status": "ok", "rooms": 0, "connectedPlayers": 0, "timestamp": 1732258000000 }
```

## 4. Docker
```bash
docker build -t typerush .
docker run -p 3001:3001 -e TYPERUSH_SESSION_SECRET=your-secret typerush
```

## 5. HTTPS / WSS Configuration (Production)
Terminate TLS at a reverse proxy (Nginx / Caddy / Cloudflare) and proxy `/api` and `/ws` with WebSocket upgrade headers:
```nginx
location /ws {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```
The frontend automatically selects `wss://` when served over `https://`.

## 6. Two-Device LAN Demonstration
1. Start production server on Host PC: `npm run build && npm start` (binds to `0.0.0.0:3001`).
2. Find Host PC's LAN IP (e.g., `192.168.1.50` via `ipconfig`).
3. Ensure Windows Firewall allows inbound TCP port `3001`.
4. Open `http://192.168.1.50:3001` on Device 1 and Device 2.
5. Register/Login on both devices, create a room on Device 1, and join with the 6-character room code on Device 2.
