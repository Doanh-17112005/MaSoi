import React, { useEffect, useState } from 'react';
import { wsClient, type WsDiagnostics } from '../lib/wsClient';
import { Wifi, WifiOff, Activity } from 'lucide-react';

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

  const statusColor =
    diag.status === 'connected'
      ? 'text-emerald-400'
      : diag.status === 'reconnecting' || diag.status === 'connecting'
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div
      className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs font-mono text-slate-300"
      data-testid="network-diagnostics"
    >
      <span className={`flex items-center gap-1.5 font-semibold ${statusColor}`}>
        {diag.status === 'connected' ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
        {diag.status.toUpperCase()}
      </span>
      <span className="flex items-center gap-1 text-sky-300">
        <Activity className="w-3.5 h-3.5" />
        Ping: {diag.latencyMs !== null ? `${diag.latencyMs}ms` : '--'}
      </span>
      <span>Reconnects: {diag.reconnectCount}</span>
      {typeof connectedPlayers === 'number' && <span>Room Online: {connectedPlayers}</span>}
      <span>
        Last Sync:{' '}
        {diag.lastSyncAt ? new Date(diag.lastSyncAt).toLocaleTimeString() : '--'}
      </span>
    </div>
  );
};
