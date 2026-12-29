import React, { useEffect, useState } from 'react';
import { wsClient, type WsDiagnostics } from '../lib/wsClient';
import { Activity, Wifi, WifiOff } from 'lucide-react';

interface Props {
  connectedPlayers?: number;
}

export const NetworkDiagnostics: React.FC<Props> = ({ connectedPlayers }) => {
  const [diag, setDiag] = useState<WsDiagnostics>({
    status: 'disconnected',
    latencyMs: null,
    reconnectCount: 0,
    lastSyncAt: null,
  });

  useEffect(() => {
    return wsClient.onDiagnostics(setDiag);
  }, []);

  const isOnline = diag.status === 'connected';
  const statusColor = isOnline
    ? 'text-emerald-300'
    : diag.status === 'reconnecting' || diag.status === 'connecting'
    ? 'text-amber-300'
    : 'text-rose-300';

  const dotColor = isOnline
    ? 'bg-emerald-400'
    : diag.status === 'reconnecting' || diag.status === 'connecting'
    ? 'bg-amber-400'
    : 'bg-rose-400';

  return (
    <div
      className="salem-well rounded-xl px-3.5 py-2 backdrop-blur-md flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs font-retro text-slate-300"
      data-testid="network-diagnostics"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-1.5 font-bold ${statusColor}`}>
          <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
          {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span>{diag.status.toUpperCase()}</span>
        </span>

        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
          <Activity className="w-3.5 h-3.5" />
          <span>Ping: {diag.latencyMs !== null ? `${diag.latencyMs}ms` : '--'}</span>
        </span>
      </div>

      <div className="flex items-center gap-3 text-[11px] text-slate-400">
        <span>Reconnects: {diag.reconnectCount}</span>
        {typeof connectedPlayers === 'number' && (
          <span className="px-2 py-0.5 rounded bg-slate-900/90 border border-slate-600/40 text-slate-100 font-semibold">
            Online: {connectedPlayers}
          </span>
        )}
      </div>
    </div>
  );
};
