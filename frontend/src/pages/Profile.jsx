import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, LogOut, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { PlayerAvatar } from '../components/common/PlayerAvatar';

export function Profile() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoading(true);
    api
      .get('/matches/demo/predictions')
      .then((res) => setPredictions(res.data.predictions || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
          <User className="mx-auto h-10 w-10 text-blue-600 dark:text-blue-400" />
          <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Fan Profile</h1>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Sign in to view your prediction stats, total points, and account details.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/login"
              className="rounded-xl bg-blue-600 px-6 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Login
            </Link>
            <Link
              to="/signup"
              className="rounded-xl border border-slate-300 px-6 py-2 text-xs font-semibold text-slate-700 dark:border-[#243252] dark:text-slate-200"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalPoints = predictions.reduce((sum, p) => sum + (p.points || 0), 0);
  const scoredPredictions = predictions.filter((p) => p.status === 'scored');
  const exactHits = scoredPredictions.filter((p) => p.points === 10).length;
  const accuracyPct = scoredPredictions.length
    ? Math.round(
        (scoredPredictions.filter((p) => (p.points || 0) > 0).length /
          scoredPredictions.length) *
          100
      )
    : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]">
        <div className="bg-gradient-to-r from-[#0b1933] via-[#12274b] to-[#0f2444] px-6 py-7 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="flex items-center gap-4">
            <PlayerAvatar
              name={user.name}
              size="xl"
              variant="user"
              ringColor={isAdmin ? 'ring-amber-400' : 'ring-blue-400'}
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold tracking-tight text-white">
                  {user.name}
                </h1>
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
              </div>
              <p className="text-xs text-slate-300 mt-0.5">{user.email}</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-200">
                  {isAdmin && <Shield className="h-3 w-3 text-amber-300" />}
                  {user.role}
                </span>
                <span className="rounded-full border border-white/20 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                  Krikbuzz Member
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer self-start sm:self-center"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-[#1f2c47]">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 max-w-sm dark:bg-[#0d1527]">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'history', label: 'Prediction History' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  tab === t.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'overview' ? (
          <div className="divide-y divide-slate-100 dark:divide-[#1a2540]">
            {[
              { label: 'Total Prediction Points', value: totalPoints, highlight: true },
              { label: 'Total Predictions', value: predictions.length },
              { label: 'Scored Overs', value: scoredPredictions.length },
              { label: 'Exact Bucket Hits (10 pts)', value: exactHits },
              { label: 'Prediction Accuracy', value: `${accuracyPct}%` },
              { label: 'Account Role', value: user.role.toUpperCase() },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between px-6 py-3.5 text-xs"
              >
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {row.label}
                </span>
                <span
                  className={`font-extrabold tabular-nums ${
                    row.highlight
                      ? 'text-base text-blue-600 dark:text-blue-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Your Over Predictions
              </h2>
            </div>

            {loading ? (
              <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                Loading history...
              </p>
            ) : predictions.length === 0 ? (
              <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                No predictions yet.{' '}
                <Link
                  to="/match/demo"
                  className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                >
                  Make your first over prediction
                </Link>
                .
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#1f2c47]">
                    <tr>
                      <th className="py-2">Cycle</th>
                      <th className="py-2">Innings / Over</th>
                      <th className="py-2">Picked Bucket</th>
                      <th className="py-2">Actual Runs</th>
                      <th className="py-2 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1a2540]">
                    {predictions.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 text-slate-500 dark:text-slate-400">
                          #{p.cycle_number}
                        </td>
                        <td className="py-2.5 text-slate-800 dark:text-slate-200">
                          Inn {p.innings}, Ov {p.over}
                        </td>
                        <td className="py-2.5 font-bold text-slate-900 dark:text-white">
                          {p.bucket}
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-300">
                          {p.actual_runs != null ? p.actual_runs : '—'}
                        </td>
                        <td className="py-2.5 text-right font-bold text-blue-600 dark:text-blue-400">
                          {p.status === 'scored' ? `+${p.points}` : 'Pending'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
