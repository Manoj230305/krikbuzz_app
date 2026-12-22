import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Send, Target } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const BUCKETS = [
  { value: '0-5', label: '0 - 5', sub: 'Runs' },
  { value: '6-10', label: '6 - 10', sub: 'Runs' },
  { value: '11+', label: '11+', sub: 'Runs' },
];

export function PredictionPanel({ match, myPredictions, onPredictionCreated }) {
  const { isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);

  const sb = match?.scoreboard;
  const currentInnings = sb?.innings || 1;
  const targetOver = sb?.nextPredictableOver || 1;
  const isLocked = Boolean(
    sb?.predictionsLockedForCurrentOver && targetOver === sb?.currentOverNumber
  );

  const existingForTarget = myPredictions.find(
    (p) => p.innings === currentInnings && p.over === targetOver
  );

  const handleSubmit = async () => {
    if (!isAuthenticated || submitting || existingForTarget || isLocked) return;
    setSubmitting(true);
    try {
      await api.post(`/matches/${match.id}/predictions`, {
        innings: currentInnings,
        over: targetOver,
        bucket: selectedBucket,
      });
      addToast({
        type: 'success',
        title: 'Prediction Submitted',
        message: `Picked ${selectedBucket} runs for Innings ${currentInnings}, Over ${targetOver}.`,
      });
      await onPredictionCreated?.();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Prediction Rejected',
        message: extractErrorMessage(err, 'Could not submit prediction'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Predict Next Over"
      className="overflow-hidden rounded-2xl border border-[#dbe5f4] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e]"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Predict Next Over
          </h2>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
            isLocked
              ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-400/90 dark:text-slate-950'
          }`}
        >
          {isLocked ? 'Over Locked' : 'Locks at over start'}
        </span>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
        Innings {currentInnings} • Over {targetOver} (Exact: 10 pts, Adjacent: 3 pts)
      </p>

      <div className="grid grid-cols-3 gap-2.5">
        {BUCKETS.map((b) => {
          const active = existingForTarget
            ? existingForTarget.bucket === b.value
            : selectedBucket === b.value;
          const disabled = Boolean(existingForTarget) || isLocked;

          return (
            <button
              key={b.value}
              type="button"
              disabled={disabled}
              onClick={() => setSelectedBucket(b.value)}
              className={`relative rounded-xl border px-2 py-3 text-center transition-all ${
                active
                  ? 'border-blue-500 bg-[#e6f0ff] text-blue-800 ring-1 ring-blue-500/40 dark:border-sky-400 dark:bg-blue-500/15 dark:text-white'
                  : disabled
                    ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed dark:border-[#1e2943] dark:bg-[#0d1527] dark:text-slate-500'
                    : 'border-[#dbe5f4] bg-[#f4f8fe] text-slate-800 hover:border-blue-400 dark:border-[#243252] dark:bg-[#141f36] dark:text-slate-200 dark:hover:border-blue-400 cursor-pointer'
              }`}
            >
              {active && (
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-white shadow-xs">
                  <Check className="h-2.5 w-2.5" />
                </span>
              )}
              <span className="block text-sm font-extrabold tabular-nums">{b.label}</span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                {b.sub}
              </span>
            </button>
          );
        })}
      </div>

      {!isAuthenticated ? (
        <Link
          to="/login"
          className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:from-blue-500 hover:to-blue-400"
        >
          Login to Predict
        </Link>
      ) : (
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || Boolean(existingForTarget) || isLocked}
          className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:from-blue-500 hover:to-blue-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all"
        >
          <Send className="h-3.5 w-3.5" />
          {existingForTarget
            ? 'Prediction Submitted'
            : isLocked
              ? 'Over In Progress'
              : submitting
                ? 'Submitting...'
                : 'Submit Prediction'}
        </button>
      )}

      {existingForTarget && (
        <p className="mt-2.5 text-center text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          Your Prediction: {existingForTarget.bucket} Runs{' '}
          {existingForTarget.status === 'scored'
            ? `(+${existingForTarget.points} pts)`
            : '✓'}
        </p>
      )}

      {isAuthenticated && myPredictions.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-[#1f2c47]">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Recent History
          </h3>
          <ul className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
            {myPredictions.slice(0, 5).map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300"
              >
                <span>
                  Inn {p.innings} Ov {p.over}: <strong>{p.bucket}</strong>
                </span>
                {p.status === 'scored' ? (
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    +{p.points} pts
                  </span>
                ) : (
                  <span className="text-slate-400 italic">Pending</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
