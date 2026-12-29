import type { ClientWsMessage, ServerWsMessage } from '@shared/types';

export type WsStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface WsDiagnostics {
  status: WsStatus;
  latencyMs: number | null;
  reconnectCount: number;
  lastSyncAt: number | null;
}

type MessageListener = (msg: ServerWsMessage) => void;
type DiagnosticsListener = (diag: WsDiagnostics) => void;

export class WerewolfWsClient {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private isAuthed = false;
  private pendingQueue: ClientWsMessage[] = [];
  private manualClose = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private msgListeners = new Set<MessageListener>();
  private diagListeners = new Set<DiagnosticsListener>();
  private diag: WsDiagnostics = {
    status: 'disconnected',
    latencyMs: null,
    reconnectCount: 0,
    lastSyncAt: null,
  };

  public connect(token: string) {
    if (this.token === token && this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.token = token;
    this.manualClose = false;
    this.openSocket(false);
  }

  public disconnect() {
    this.manualClose = true;
    this.token = null;
    this.isAuthed = false;
    this.pendingQueue = [];
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.updateDiag({ status: 'disconnected' });
  }

  private openSocket(isReconnect: boolean) {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.isAuthed = false;
    this.updateDiag({ status: isReconnect ? 'reconnecting' : 'connecting' });
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.updateDiag({ status: 'connected', lastSyncAt: Date.now() });
      if (this.token) {
        this.send({ type: 'AUTH', token: this.token });
      }
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          this.send({ type: 'PING', clientTime: Date.now() });
        }
      }, 5000);
      this.send({ type: 'PING', clientTime: Date.now() });
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as ServerWsMessage;
        if (msg.type === 'AUTH_OK') {
          this.isAuthed = true;
          while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
            const queued = this.pendingQueue.shift()!;
            ws.send(JSON.stringify(queued));
          }
        }
        if (msg.type === 'ERROR' && msg.code === 'SESSION_REPLACED') {
          this.manualClose = true;
        }
        if (msg.type === 'PONG') {
          const rtt = Math.max(1, Date.now() - msg.clientTime);
          this.updateDiag({ latencyMs: rtt, lastSyncAt: Date.now() });
        } else {
          this.updateDiag({ lastSyncAt: Date.now() });
        }
        for (const listener of this.msgListeners) {
          listener(msg);
        }
      } catch {
        // Ignore malformed
      }
    };

    ws.onclose = (event) => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.ws = null;
      this.isAuthed = false;
      if (event.code === 4001) {
        this.manualClose = true;
      }
      if (!this.manualClose && this.token) {
        this.updateDiag({
          status: 'reconnecting',
          reconnectCount: this.diag.reconnectCount + 1,
        });
        this.reconnectTimer = window.setTimeout(() => this.openSocket(true), 1200);
      } else {
        this.updateDiag({ status: 'disconnected' });
      }
    };
  }

  public send(msg: ClientWsMessage): boolean {
    if (msg.type === 'AUTH' || msg.type === 'PING') {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isAuthed) {
      if (this.token && !this.manualClose && this.pendingQueue.length < 20) {
        this.pendingQueue.push(msg);
      }
      return false;
    }
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public onMessage(listener: MessageListener): () => void {
    this.msgListeners.add(listener);
    return () => this.msgListeners.delete(listener);
  }

  public onDiagnostics(listener: DiagnosticsListener): () => void {
    this.diagListeners.add(listener);
    listener(this.diag);
    return () => this.diagListeners.delete(listener);
  }

  private updateDiag(patch: Partial<WsDiagnostics>) {
    this.diag = { ...this.diag, ...patch };
    for (const l of this.diagListeners) l(this.diag);
  }
}

export const wsClient = new WerewolfWsClient();
