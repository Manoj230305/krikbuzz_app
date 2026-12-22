import { PlayerAvatar } from '../common/PlayerAvatar';

export function TopPerformers({ match }) {
  const batting = [...(match?.battingStats || [])].sort(
    (a, b) => b.runs - a.runs || a.balls_faced - b.balls_faced
  );
  const bowling = [...(match?.bowlingStats || [])].sort(
    (a, b) => b.wickets_taken - a.wickets_taken || a.runs_conceded - b.runs_conceded
  );

  const topBat1 = batting[0];
  const topBat2 = batting[1];
  const topBowl = bowling[0];

  if (!topBat1 && !topBowl) return null;

  const cards = [
    topBat1 && {
      key: 'bat1',
      name: topBat1.player_name,
      team: topBat1.team,
      stat: `${topBat1.runs}${topBat1.is_out ? '' : '*'}`,
      label: 'Most Runs',
      ring: 'ring-[#0f2035] dark:ring-white/80',
    },
    topBat2 && {
      key: 'bat2',
      name: topBat2.player_name,
      team: topBat2.team,
      stat: `${topBat2.runs}${topBat2.is_out ? '' : '*'}`,
      label: `${topBat2.balls_faced} Balls`,
      ring: 'ring-slate-400 dark:ring-slate-400',
    },
    topBowl && {
      key: 'bowl1',
      name: topBowl.player_name,
      team: topBowl.team,
      stat: `${topBowl.wickets_taken}/${topBowl.runs_conceded}`,
      label: 'Best Figures',
      ring: 'ring-red-500 dark:ring-red-400',
    },
  ].filter(Boolean);

  return (
    <section
      aria-label="Top Performers"
      className="rounded-xl border border-[#e5e8ee] bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,32,53,0.05)] dark:border-[#202b40] dark:bg-[#131b2b]"
    >
      <div className="flex items-center gap-2 mb-4">
        <span className="h-4 w-1 rounded-full bg-[#0f2035] dark:bg-white" />
        <h2 className="text-sm font-bold text-[#0f2035] dark:text-white">
          Top Performers
        </h2>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {cards.map((c) => (
          <div
            key={c.key}
            className="flex flex-col items-center text-center rounded-xl border border-slate-200/80 bg-slate-50/70 px-2 py-3 dark:border-[#202b40] dark:bg-[#0f1624]"
          >
            <PlayerAvatar name={c.name} size="lg" ringColor={c.ring} />
            <span className="mt-2.5 text-base font-black text-[#0f2035] dark:text-white tabular-nums">
              {c.stat}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {c.label}
            </span>
            <span className="mt-1 text-xs font-semibold text-[#0f2035] dark:text-slate-100 truncate max-w-full">
              {c.name}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">{c.team}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
