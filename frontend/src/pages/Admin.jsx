import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Cpu,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Square,
  StepForward,
  UserCheck,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDemo } from '../context/DemoContext';

export function Admin() {
  const { isAdmin, isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const { syncFromMatch } = useDemo();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');

  const fetchOverview = useCallback(async () => {
    try {
      setError('');
      const { data } = await api.get('/admin/status');
      setOverview(data);
      if (data?.match) {
        syncFromMatch({ ...data.match, simulator: data.simulator });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch admin status'));
    } finally {
      setLoading(false);
    }
  }, [syncFromMatch]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin) {
      setLoading(false);
      return;
    }
    fetchOverview();
    const timer = setInterval(fetchOverview, 3000);
    return () => clearInterval(timer);
  }, [isAuthenticated, isAdmin, fetchOverview]);

  const sendSimCommand = async (action) => {
    setActionBusy(true);
    try {
      await api.post('/matches/demo/simulate', { action });
      addToast({
        type: 'success',
        title: `Simulator: ${action.toUpperCase()}`,
        message: `Command '${action}' executed on demo match.`,
      });
      await fetchOverview();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Simulator Command Failed',
        message: extractErrorMessage(err),
      });
    } finally {
      setActionBusy(false);
    }
  };

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 dark:border-red-500/40 dark:bg-[#111a2e]">
          <Shield className="mx-auto h-10 w-10 text-red-600 dark:text-red-400" />
          <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            Admin Access Required
          </h1>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            This control centre is restricted to authorized administrators.
          </p>
          <Link
            to="/admin/login"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Go to Admin Login</span>
          </Link>
        </div>
      </div>
    );
  }

  if (loading && !overview) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading admin telemetry...
      </div>
    );
  }

  const match = overview?.match;
  const sb = match?.scoreboard;
  const sim = overview?.simulator;
  const ws = overview?.websocket;
  const userCounts = (overview?.usersByRole || []).reduce(
    (acc, row) => {
      acc[row.role] = row.count;
      acc.total += row.count;
      return acc;
    },
    { fan: 0, admin: 0, total: 0 }
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <Shield className="h-4 w-4" />
            Admin Control Centre
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            Demo Match & Simulator Operations
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={actionBusy || sim?.running}
            onClick={() => sendSimCommand('start')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" /> {match?.status === 'completed' ? 'Start New Match' : 'Start'}
          </button>
          <button
            type="button"
            disabled={actionBusy || !sim?.running}
            onClick={() => sendSimCommand('stop')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
          >
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => sendSimCommand('step')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#243252] dark:bg-[#16223a] dark:text-white"
          >
            <StepForward className="h-3.5 w-3.5" /> Bowl 1 Ball
          </button>
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => sendSimCommand('restart')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#243252] dark:bg-[#16223a] dark:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restart Match Cycle
          </button>
          <button
            type="button"
            onClick={fetchOverview}
            aria-label="Refresh overview"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:border-[#243252] dark:bg-[#16223a] dark:text-slate-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Demo Match Score</span>
            <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums leading-tight">
            {sb ? `${sb.battingTeam} ${sb.totalRuns}/${sb.wickets}` : '—'}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Inn {sb?.innings || 1} • {sb?.overs || '0.0'} Ov • #{match?.lastSeq || 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Simulator Status</span>
            <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-black leading-tight">
            <span
              className={
                sim?.running
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }
            >
              {sim?.running ? 'RUNNING' : 'PAUSED'}
            </span>
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            {sim?.intervalMs}ms • Balls: {sim?.totalSimulatedBalls}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums leading-tight">
            {userCounts.total}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            {userCounts.fan} Fans • {userCounts.admin} Admin
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Users</span>
            </span>
            <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums leading-tight">
            {ws?.total ?? 0}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Online • Demo room: {ws?.byMatch?.demo ?? 0}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 sm:px-5 py-3.5 dark:border-[#1f2c47] dark:bg-[#0e1629]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Delivery History
          </h2>
        </div>

        {/* Mobile Card View (Prevents squished table columns on small Android screens) */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a2540]">
          {[...(match?.recentBalls || [])]
            .reverse()
            .slice(0, 15)
            .map((b) => (
              <div key={b.seq} className="px-4 py-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-slate-700 dark:text-slate-200">#{b.seq}</span>
                    <span>•</span>
                    <span>
                      Inn {b.innings} ({b.over - 1}.{b.ball})
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      b.commentaryStatus === 'completed'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : b.commentaryStatus === 'failed'
                          ? 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-[#192540] dark:text-slate-300'
                    }`}
                  >
                    {b.commentaryStatus}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {b.batter}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Bowler: {b.bowler}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
                      b.wicket
                        ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300'
                        : 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    }`}
                  >
                    {b.wicket ? 'WICKET' : `${b.runs} (${b.extraType})`}
                  </span>
                </div>
              </div>
            ))}
        </div>

        {/* Tablet & Desktop Table View */}
        <div className="hidden sm:block p-5 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#1f2c47]">
              <tr>
                <th className="px-3 py-2.5 whitespace-nowrap">Seq</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Over.Ball</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Batter</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Bowler</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Runs</th>
                <th className="px-3 py-2.5 whitespace-nowrap">AI Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2540]">
              {[...(match?.recentBalls || [])]
                .reverse()
                .slice(0, 15)
                .map((b) => (
                  <tr key={b.seq} className="hover:bg-slate-50/70 dark:hover:bg-[#141f36]">
                    <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      #{b.seq}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      Inn {b.innings} • {b.over - 1}.{b.ball}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {b.batter}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {b.bowler}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      {b.wicket ? 'WICKET' : `${b.runs} (${b.extraType})`}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          b.commentaryStatus === 'completed'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : b.commentaryStatus === 'failed'
                              ? 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-[#192540] dark:text-slate-300'
                        }`}
                      >
                        {b.commentaryStatus}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
