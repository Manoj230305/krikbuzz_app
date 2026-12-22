import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { PlayerAvatar } from '../common/PlayerAvatar';

export function LeaderboardPanel({ leaderboard, showViewAll = true }) {
  return (
    <section
      aria-label="Leaderboard"
      className="overflow-hidden rounded-2xl border border-[#dbe5f4] bg-white shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e]"
    >
      <div className="flex items-center justify-between border-b border-[#e5edf9] bg-[#f8fbff] px-5 py-3.5 dark:border-[#1f2c47] dark:bg-[#0e1629]">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Leaderboard</h2>
        </div>
        {showViewAll && (
          <Link
            to="/match/demo?section=leaderboard"
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            View All →
          </Link>
        )}
      </div>

      {leaderboard.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No scored predictions yet. Submit a pick to claim #1!
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#1a2540]">
                <th className="px-4 py-2.5 text-left">#</th>
                <th className="px-2 py-2.5 text-left">User</th>
                <th className="px-2 py-2.5 text-right">Points</th>
                <th className="px-4 py-2.5 text-right">Correct</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2540]">
              {leaderboard.slice(0, 5).map((entry) => (
                <tr
                  key={entry.userId}
                  className="hover:bg-slate-50 dark:hover:bg-[#16213a] transition-colors"
                >
                  <td className="px-4 py-2.5 font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                    {entry.rank}
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        name={entry.name}
                        size="xs"
                        variant="user"
                        ringColor={entry.rank === 1 ? 'ring-amber-400' : null}
                      />
                      <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[115px]">
                        {entry.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {entry.totalPoints}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                    {entry.correctPredictions}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
