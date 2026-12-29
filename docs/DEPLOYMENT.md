# Werewolf Online — Deployment & Internet Play Guide

## 1. Local Development

```bash
cp .env.example .env
npm install
npm run dev
```

- Backend HTTP + WebSocket: `http://127.0.0.1:3001` (`ws://127.0.0.1:3001/ws`)
- Frontend Vite Dev Server: `http://127.0.0.1:5173` (proxies `/api` and `/ws` to `3001`)

---

## 2. Production Build & Start

```bash
npm run build
npm start
```

Express serves the built frontend (`dist/client`), `/api/*`, and `/ws` on a single port (`PORT=3001`, `HOST=0.0.0.0`).

Verify health:

```bash
curl http://127.0.0.1:3001/api/health
```

---

## 3. Playing Over the Internet via Cloudflare Tunnel (`cloudflared`)

Werewolf Online is pre-configured for Cloudflare Tunnel:
- Single HTTP + WebSocket port (`3001`).
- `app.set('trust proxy', 1)` enabled in Express.
- Client uses relative `/api` calls and automatically upgrades to `wss://<host>/ws` when opened over `https://`.

### Quick Temporary Tunnel (Instant Friend Testing)

1. Build and start the production server:
   ```bash
   npm run build
   npm start
   ```
2. In another terminal, expose port `3001` via Cloudflare Tunnel:
   ```bash
   cloudflared tunnel --url http://127.0.0.1:3001
   ```
3. Share the generated `https://*.trycloudflare.com` URL (or direct room invite link `https://*.trycloudflare.com/?join=XXXXXX`) with friends anywhere on the Internet.

### Named Production Tunnel

Point your tunnel ingress rule (`~/.cloudflared/config.yml`) to `http://127.0.0.1:3001` and set `WEREWOLF_CORS_ORIGIN=https://your-domain.com` and a strong `WEREWOLF_SESSION_SECRET` in `.env`.

---

## 4. Docker Deployment

```bash
docker build -t werewolf-online .
docker run -d -p 3001:3001 \
  -e WEREWOLF_SESSION_SECRET=$(openssl rand -hex 32) \
  -v werewolf-data:/app/data \
  werewolf-online
```

---

## 5. Two+ Device LAN Play

1. Run `npm run build && npm start`.
2. Find Host PC's LAN IP (`ipconfig`), e.g., `192.168.1.50`.
3. Allow inbound TCP port `3001` in Windows Firewall.
4. Open `http://192.168.1.50:3001` on all devices, register accounts, and share the 6-character room code or invite link.
