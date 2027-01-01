import type { ClientMessage, ServerMessage } from '@shared/types';

export function resolveDefaultWsUrl(customUrl?: string): string {
  const trimmed = (customUrl || '').trim();
  if (trimmed) {
    if (trimmed.startsWith('ws://') || trimmed.startsWith('wss://')) {
      return trimmed.endsWith('/ws') ? trimmed : `${trimmed.replace(/\/$/, '')}/ws`;
    }
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const wsProto = trimmed.startsWith('https://') ? 'wss://' : 'ws://';
      const stripped = trimmed.replace(/^https?:\/\//, '').replace(/\/$/, '');
      return `${wsProto}${stripped}/ws`;
    }
    return `ws://${trimmed.replace(/\/$/, '')}/ws`;
  }

  if (typeof window === 'undefined') return 'ws://127.0.0.1:3001/ws';
  const { protocol, hostname, port, host } = window.location;
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';

  // In Vite dev server (port 5173), connect via same host proxy /ws
  if (port === '5173' || port === '4173') {
    return `${wsProto}//${host}/ws`;
  }
  // When served directly by the Node server (or behind reverse proxy)
  if (protocol === 'http:' || protocol === 'https:') {
    return `${wsProto}//${host}/ws`;
  }
  // Fallback for Capacitor iOS local webview
  return `ws://${hostname || '127.0.0.1'}:3001/ws`;
}

export class RoomClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: ServerMessage) => void>();
  private statusListeners = new Set<(status: 'connecting' | 'open' | 'closed' | 'error') => void>();
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  public status: 'connecting' | 'open' | 'closed' | 'error' = 'closed';

  public onMessage(cb: (msg: ServerMessage) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onStatus(cb: (status: 'connecting' | 'open' | 'closed' | 'error') => void): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => this.statusListeners.delete(cb);
  }

  private setStatus(s: 'connecting' | 'open' | 'closed' | 'error') {
    this.status = s;
    for (const cb of this.statusListeners) cb(s);
  }

  public connect(url: string): Promise<void> {
    this.disconnect();
    this.setStatus('connecting');
    return new Promise((resolve, reject) => {
      try {
        const ws = new WebSocket(url);
        this.ws = ws;
        const timeout = setTimeout(() => {
          if (ws.readyState !== WebSocket.OPEN) {
            ws.close();
            this.setStatus('error');
            reject(new Error('连接服务器超时，请确认联机服务已启动'));
          }
        }, 6000);

        ws.onopen = () => {
          clearTimeout(timeout);
          this.setStatus('open');
          this.pingTimer = setInterval(() => {
            this.send({ type: 'ping' });
          }, 20000);
          resolve();
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as ServerMessage;
            for (const cb of this.listeners) cb(msg);
          } catch {
            // ignore malformed
          }
        };

        ws.onerror = () => {
          clearTimeout(timeout);
          this.setStatus('error');
          reject(new Error('无法连接到联机服务器，请检查地址或启动 start-lan.ps1'));
        };

        ws.onclose = () => {
          clearTimeout(timeout);
          if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
          }
          if (this.status !== 'error') {
            this.setStatus('closed');
          }
        };
      } catch (err) {
        this.setStatus('error');
        reject(err instanceof Error ? err : new Error('WebSocket 创建失败'));
      }
    });
  }

  public send(msg: ClientMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public disconnect() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('closed');
  }
}
