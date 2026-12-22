import { Megaphone, Sparkles } from 'lucide-react';

function WicketStumpsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-500" fill="none" aria-hidden="true">
      <path d="M7 6v14M12 6v14M17 6v14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6.5 5.5h5M12.5 5.5h5" stroke="#ea580c" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function OutcomeBadge({ ball }) {
  if (ball.wicket) {
    return (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 border border-amber-300 dark:bg-amber-500/20 dark:border-amber-500/40"
        title="Wicket"
      >
        <WicketStumpsIcon />
      </span>
    );
  }
  if (ball.extraType === 'wide') {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
        WD
      </span>
    );
  }
  if (ball.extraType === 'noball') {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
        NB
      </span>
    );
  }
  if (ball.batRuns === 6) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white text-xs font-black shadow-xs">
        6
      </span>
    );
  }
  if (ball.batRuns === 4) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white text-xs font-black shadow-xs">
        4
      </span>
    );
  }
  if (ball.runs === 0) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-[#1d2a44] dark:text-slate-300 text-xs font-bold">
        •
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1e3a8a] text-white dark:bg-blue-500/25 dark:text-blue-200 text-xs font-bold">
      {ball.runs}
    </span>
  );
}

function getBallHeadline(ball) {
  if (ball.wicket) {
    return (
      <span className="text-orange-600 dark:text-amber-400 font-extrabold">
        WICKET! {ball.batter} departs ({ball.wicketType || 'out'})
      </span>
    );
  }
  if (ball.extraType === 'wide') {
    return (
      <span className="text-amber-700 dark:text-amber-300 font-bold">
        Wide ball! {ball.runs} extra run{ball.runs > 1 ? 's' : ''}.
      </span>
    );
  }
  if (ball.extraType === 'noball') {
    return (
      <span className="text-amber-700 dark:text-amber-300 font-bold">
        No ball! {ball.runs} run{ball.runs > 1 ? 's' : ''} added.
      </span>
    );
  }
  if (ball.batRuns === 6) {
    return <span className="text-slate-900 dark:text-white font-extrabold">SIX! What a shot!</span>;
  }
  if (ball.batRuns === 4) {
    return (
      <span className="text-slate-900 dark:text-white font-extrabold">FOUR! Beautiful timing!</span>
    );
  }
  if (ball.runs === 0) {
    return (
      <span className="text-slate-700 dark:text-slate-200 font-semibold">
        Dot ball. Tight delivery from {ball.bowler}.
      </span>
    );
  }
  return (
    <span className="text-slate-800 dark:text-slate-100 font-semibold">
      {ball.runs} {ball.runs === 1 ? 'run' : 'runs'}, {ball.batter} rotates nicely.
    </span>
  );
}

export function BallFeed({ balls, maxHeightClass = 'max-h-[430px]' }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  const overTotals = new Map();
  for (const b of balls) {
    const key = `${b.innings}-${b.over}`;
    overTotals.set(key, (overTotals.get(key) || 0) + (b.runs || 0));
  }

  return (
    <section
      aria-label="Live Commentary"
      className="overflow-hidden rounded-2xl border border-[#dbe5f4] bg-white shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e]"
    >
      <div className="flex items-center justify-between border-b border-[#e5edf9] bg-[#f8fbff] px-5 py-3.5 dark:border-[#1f2c47] dark:bg-[#0e1629]">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Live Commentary</h2>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          Live Updates...
        </span>
      </div>

      {ordered.length === 0 ? (
        <div className="relative z-10 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
          Waiting for the simulator to bowl the next delivery...
        </div>
      ) : (
        <ul
          className={`relative z-10 divide-y divide-slate-100/80 dark:divide-[#1a2540] ${maxHeightClass} overflow-y-auto`}
        >
          {ordered.map((ball) => {
            const isOverEnd = ball.isLegal && ball.ball === 6;
            const overRuns = overTotals.get(`${ball.innings}-${ball.over}`) || 0;

            return (
              <li key={ball.seq}>
                {isOverEnd && (
                  <div className="flex items-center justify-between bg-[#eef4fc] px-5 py-2 text-[11px] font-bold text-slate-700 dark:bg-[#17223b] dark:text-slate-200">
                    <span>
                      END OF OVER {ball.over} • {overRuns} {overRuns === 1 ? 'run' : 'runs'}
                    </span>
                    <span className="text-blue-600 dark:text-blue-400 tabular-nums">
                      Innings {ball.innings}
                      {ball.scoreboard
                        ? ` • ${ball.scoreboard.battingTeam} ${ball.scoreboard.totalRuns}/${ball.scoreboard.wickets}`
                        : ''}
                    </span>
                  </div>
                )}

                <div className="flex items-start gap-3.5 px-5 py-3 hover:bg-blue-50/40 dark:hover:bg-[#16213a]/60 transition-colors">
                  <span className="text-[11px] font-mono font-semibold text-slate-400 w-10 pt-1.5 shrink-0 tabular-nums">
                    {ball.over - 1}.{ball.ball}
                  </span>

                  <div className="pt-0.5 shrink-0">
                    <OutcomeBadge ball={ball} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-[13px] leading-snug">
                      {getBallHeadline(ball)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {ball.bowler} to {ball.batter}
                    </p>
                    {ball.commentary && (
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        <Sparkles className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />
                        <span>{ball.commentary}</span>
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
