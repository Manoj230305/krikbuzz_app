import { PlayerAvatar } from '../common/PlayerAvatar';

export function FullScorecard({ match }) {
  const sb = match?.scoreboard;
  const battingStats = match?.battingStats || [];
  const bowlingStats = match?.bowlingStats || [];
  const partnerships = match?.partnerships || [];

  if (!sb) return null;

  return (
    <section
      aria-label="Full Innings Scorecard"
      className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e] overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3.5 sm:px-5 py-3.5 dark:border-[#1f2c47] dark:bg-[#0e1629]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          {sb.battingTeam} Innings Scorecard
        </h2>
        <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
          {sb.totalRuns}/{sb.wickets} ({sb.overs} Ov)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-semibold uppercase text-slate-500 dark:border-[#1f2c47] dark:bg-[#0d1527] dark:text-slate-400">
              <th className="px-3 sm:px-5 py-2.5 text-left">Batter</th>
              <th className="px-1.5 sm:px-3 py-2.5 text-right">R</th>
              <th className="px-1.5 sm:px-3 py-2.5 text-right">B</th>
              <th className="px-1.5 sm:px-3 py-2.5 text-right">4s</th>
              <th className="px-1.5 sm:px-3 py-2.5 text-right">6s</th>
              <th className="px-3 sm:px-5 py-2.5 text-right">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#1a2540]">
            {battingStats.map((p) => {
              const sr = p.balls_faced ? ((p.runs / p.balls_faced) * 100).toFixed(1) : '0.0';
              const isCrease =
                !p.is_out && (p.player_name === sb.striker || p.player_name === sb.nonStriker);
              return (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-[#16213a]">
                  <td className="px-3 sm:px-5 py-2.5">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <PlayerAvatar name={p.player_name} size="xs" />
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {p.player_name}
                          {p.player_name === sb.striker && !p.is_out ? '*' : ''}
                        </span>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          {p.is_out
                            ? p.dismissal_type || 'out'
                            : isCrease
                              ? 'not out'
                              : 'yet to bat'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-1.5 sm:px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                    {p.runs}
                  </td>
                  <td className="px-1.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                    {p.balls_faced}
                  </td>
                  <td className="px-1.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                    {p.fours}
                  </td>
                  <td className="px-1.5 sm:px-3 py-2.5 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                    {p.sixes}
                  </td>
                  <td className="px-3 sm:px-5 py-2.5 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                    {sr}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-200 dark:border-[#1f2c47]">
        <div className="bg-slate-50/80 px-3.5 sm:px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:bg-[#0e1629] dark:text-slate-300">
          {sb.bowlingTeam} Bowling
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500 dark:border-[#1f2c47] dark:bg-[#0d1527] dark:text-slate-400">
                <th className="px-3 sm:px-5 py-2 text-left">Bowler</th>
                <th className="px-1.5 sm:px-3 py-2 text-right">O</th>
                <th className="px-1.5 sm:px-3 py-2 text-right">R</th>
                <th className="px-1.5 sm:px-3 py-2 text-right">W</th>
                <th className="px-3 sm:px-5 py-2 text-right">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2540]">
              {bowlingStats.map((p) => {
                const overs = `${Math.floor(p.legal_balls_bowled / 6)}.${
                  p.legal_balls_bowled % 6
                }`;
                const econ = p.legal_balls_bowled
                  ? ((p.runs_conceded / p.legal_balls_bowled) * 6).toFixed(2)
                  : '0.00';
                return (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-[#16213a]">
                    <td className="px-3 sm:px-5 py-2 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2 sm:gap-2.5">
                        <PlayerAvatar name={p.player_name} size="xs" />
                        <span>{p.player_name}</span>
                      </div>
                    </td>
                    <td className="px-1.5 sm:px-3 py-2 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                      {overs}
                    </td>
                    <td className="px-1.5 sm:px-3 py-2 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                      {p.runs_conceded}
                    </td>
                    <td className="px-1.5 sm:px-3 py-2 text-right font-bold text-red-600 dark:text-red-400 tabular-nums">
                      {p.wickets_taken}
                    </td>
                    <td className="px-3 sm:px-5 py-2 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                      {econ}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {partnerships.length > 0 && (
        <div className="border-t border-slate-200 px-5 py-4 dark:border-[#1f2c47]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            Partnerships
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {partnerships.map((pt) => (
              <div
                key={pt.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#1f2c47] dark:bg-[#0d1527]"
              >
                <span className="text-slate-700 dark:text-slate-200 truncate pr-2">
                  {pt.wicket_number}. {pt.batter_1} & {pt.batter_2}
                </span>
                <span className="font-bold text-blue-600 dark:text-blue-400 shrink-0 tabular-nums">
                  {pt.runs} ({pt.balls})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
