import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ChevronRight, Layers, MapPin, Radio } from 'lucide-react';
import { api } from '../services/api';
import { TeamBadge, getTeamShortCode } from '../components/common/TeamBadge';

function formatScheduledTime(isoString) {
  if (!isoString) return 'Scheduled soon';
  try {
    return new Date(isoString).toLocaleString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Scheduled soon';
  }
}

function MatchCard({ item }) {
  const isLive = item.status === 'live';
  const isCompleted = item.status === 'completed';
  const sb = item.scoreboard;
  const inn1 = item.innings?.find((i) => i.inningsNumber === 1);
  const inn2 = item.innings?.find((i) => i.inningsNumber === 2);

  const topTeam = isLive && sb ? sb.battingTeam : inn1?.battingTeam || item.teamA;
  const bottomTeam = isLive && sb ? sb.bowlingTeam : inn2?.battingTeam || item.teamB;

  return (
    <Link
      to={`/match/${item.slug}`}
      className="group flex flex-col justify-between rounded-2xl border border-[#dbe5f4] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.05)] hover:border-blue-400 hover:shadow-md transition-all dark:border-[#1f2c47] dark:bg-[#111a2e] dark:hover:border-blue-500/60"
    >
      <div>
        {/* Top Meta + Status */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#1a2540]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                item.category === 'IPL'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-[#1a2642] dark:text-slate-300'
              }`}
            >
              {item.category}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {item.seriesName || item.format}
            </span>
          </div>

          {isLive ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          ) : isCompleted ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-[#1a2642] dark:text-slate-200">
              Completed
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              <CalendarClock className="h-3 w-3" />
              Upcoming
            </span>
          )}
        </div>

        {/* Team Rows */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge teamName={topTeam} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {topTeam}
                </p>
                <p className="text-[11px] text-slate-400">{getTeamShortCode(topTeam)}</p>
              </div>
            </div>
            {isLive && sb ? (
              <div className="text-right tabular-nums">
                <span className="text-base font-black text-blue-600 dark:text-sky-400">
                  {sb.totalRuns}/{sb.wickets}
                </span>
                <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                  ({sb.overs})
                </span>
              </div>
            ) : isCompleted && inn1 ? (
              <div className="text-right tabular-nums">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {inn1.totalRuns}/{inn1.wickets}
                </span>
                <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                  ({inn1.overs})
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-400">Squad Ready</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge teamName={bottomTeam} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {bottomTeam}
                </p>
                <p className="text-[11px] text-slate-400">{getTeamShortCode(bottomTeam)}</p>
              </div>
            </div>
            {isLive && sb ? (
              sb.innings === 2 && inn1 ? (
                <div className="text-right tabular-nums">
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {inn1.totalRuns}/{inn1.wickets}
                  </span>
                  <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                    ({inn1.overs})
                  </span>
                </div>
              ) : (
                <span className="text-xs text-slate-400">Yet to bat</span>
              )
            ) : isCompleted && inn2 ? (
              <div className="text-right tabular-nums">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {inn2.totalRuns}/{inn2.wickets}
                </span>
                <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                  ({inn2.overs})
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-400">Squad Ready</span>
            )}
          </div>
        </div>
      </div>

      {/* Footer Result / Schedule + Venue */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1a2540] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p
            className={`text-xs font-semibold truncate ${
              isLive
                ? 'text-emerald-700 dark:text-emerald-400'
                : isCompleted
                  ? 'text-blue-700 dark:text-sky-300'
                  : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {isLive && sb
              ? sb.innings === 2 && sb.targetRuns != null
                ? `${getTeamShortCode(sb.battingTeam)} need ${Math.max(
                    0,
                    sb.targetRuns - sb.totalRuns
                  )} runs • RRR ${sb.requiredRunRate ?? '-'}`
                : `Innings 1 • CRR ${sb.runRate.toFixed(2)}`
              : isCompleted
                ? `Completed • ${item.resultSummary}`
                : `Upcoming • ${formatScheduledTime(item.scheduledAt)}`}
          </p>
          {item.venue && (
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              {item.venue}
            </p>
          )}
        </div>
        <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-white shrink-0 transition-colors" />
      </div>
    </Link>
  );
}

export function AllMatches() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => {
    let active = true;
    const fetchMatches = async () => {
      try {
        const { data } = await api.get('/matches');
        if (active) setMatches(data.matches || []);
      } catch {
        // handled cleanly
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchMatches();
    const timer = setInterval(fetchMatches, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const filtered = matches.filter((m) => {
    const statusOk =
      statusFilter === 'All'
        ? true
        : statusFilter === 'Live'
          ? m.status === 'live'
          : statusFilter === 'Completed'
            ? m.status === 'completed'
            : m.status === 'scheduled';
    const catOk = categoryFilter === 'All' ? true : m.category === categoryFilter;
    return statusOk && catOk;
  });

  const liveMatches = filtered.filter((m) => m.status === 'live');
  const completedMatches = filtered.filter((m) => m.status === 'completed');
  const upcomingMatches = filtered.filter((m) => m.status === 'scheduled');

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="rounded-2xl border border-[#dbe5f4] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
            <Layers className="h-4 w-4" />
            Match Schedule & Results
          </div>
          <h1 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            All Matches
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live, completed results, and upcoming International & IPL fixtures
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Pills */}
          <div className="flex items-center gap-1 rounded-xl border border-[#dbe5f4] bg-[#f4f8fe] p-1 dark:border-[#1f2c47] dark:bg-[#0d1527]">
            {['All', 'Live', 'Completed', 'Upcoming'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === st
                    ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1 rounded-xl border border-[#dbe5f4] bg-[#f4f8fe] p-1 dark:border-[#1f2c47] dark:bg-[#0d1527]">
            {['All', 'International', 'IPL'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#dbe5f4] bg-white p-10 text-center text-sm text-slate-500 dark:border-[#1f2c47] dark:bg-[#111a2e] animate-pulse">
          Loading matches...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#dbe5f4] bg-white p-10 text-center text-sm text-slate-500 dark:border-[#1f2c47] dark:bg-[#111a2e]">
          No matches found for the selected filters.
        </div>
      ) : (
        <div className="space-y-6">
          {liveMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Radio className="h-4 w-4 text-emerald-500" />
                Live Now ({liveMatches.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {liveMatches.map((m) => (
                  <MatchCard key={m.slug} item={m} />
                ))}
              </div>
            </section>
          )}

          {completedMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Completed Results ({completedMatches.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {completedMatches.map((m) => (
                  <MatchCard key={m.slug} item={m} />
                ))}
              </div>
            </section>
          )}

          {upcomingMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Upcoming Fixtures ({upcomingMatches.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {upcomingMatches.map((m) => (
                  <MatchCard key={m.slug} item={m} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
