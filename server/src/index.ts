import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { AppDatabase } from './db.js';
import { RoomManager, type RoomManagerOptions } from './game/roomManager.js';
import { attachWebSocketHandler } from './ws/handler.js';
import { createApiRouter } from './routes/api.js';

export function createAppServer(options?: {
  dbPath?: string;
  port?: number;
  roomOptions?: RoomManagerOptions;
}) {
  const app = express();
  app.set('trust proxy', 1);
  const db = new AppDatabase(options?.dbPath);
  const roomManager = new RoomManager(db, options?.roomOptions);

  const corsOriginEnv = process.env.WEREWOLF_CORS_ORIGIN || process.env.TYPERUSH_CORS_ORIGIN;
  const allowedOrigins = corsOriginEnv
    ? corsOriginEnv.split(',').map((s) => s.trim())
    : true;

  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '256kb' }));
  app.use('/api', createApiRouter(db, roomManager));

  const clientDist = path.resolve(process.cwd(), 'dist/client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    verifyClient: (info, done) => {
      if (!corsOriginEnv) {
        done(true);
        return;
      }
      const allowed = corsOriginEnv.split(',').map((s) => s.trim());
      const origin = info.origin;
      if (!origin || allowed.includes(origin)) {
        done(true);
      } else {
        done(false, 403, 'Origin not allowed');
      }
    },
  });
  const heartbeat = attachWebSocketHandler(wss, db, roomManager);

  const close = () =>
    new Promise<void>((resolve) => {
      clearInterval(heartbeat);
      roomManager.dispose();
      for (const client of wss.clients) {
        client.terminate();
      }
      wss.close(() => {
        server.closeAllConnections?.();
        server.close(() => {
          db.close();
          resolve();
        });
      });
    });

  return { app, server, wss, db, roomManager, close };
}

const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));

if (isMain) {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '0.0.0.0';
  const instance = createAppServer();
  instance.server.listen(port, host, () => {
    console.log(`Werewolf Online server listening on http://${host}:${port} (ws://${host}:${port}/ws)`);
  });

  const shutdown = async () => {
    await instance.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
