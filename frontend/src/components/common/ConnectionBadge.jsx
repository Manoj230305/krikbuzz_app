import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

export function ConnectionBadge({ status, lastSeq, onReconnect }) {
  const configs = {
    live: {
      label: 'LIVE',
      dot: 'bg-emerald-500 animate-pulse',
      pill: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
      icon: <Wifi className="h-3 w-3" />,
    },
    replaying: {
      label: 'REPLAYING',
      dot: 'bg-amber-500 animate-ping',
      pill: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
      icon: <RefreshCw className="h-3 w-3 animate-spin" />,
    },
    connecting: {
      label: 'SYNCING',
      dot: 'bg-sky-500 animate-pulse',
      pill: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
      icon: <RefreshCw className="h-3 w-3 animate-spin" />,
    },
    reconnecting: {
      label: 'RECONNECTING',
      dot: 'bg-orange-500 animate-pulse',
      pill: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-300',
      icon: <WifiOff className="h-3 w-3" />,
    },
  };

  const cfg = configs[status] || configs.connecting;

  return (
    <div className="flex items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${cfg.pill}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
        {cfg.icon}
        <span>{cfg.label}</span>
        {lastSeq > 0 && <span className="opacity-70 font-mono">#{lastSeq}</span>}
      </span>

      {status === 'reconnecting' && onReconnect && (
        <button
          type="button"
          onClick={onReconnect}
          className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      )}
    </div>
  );
}
