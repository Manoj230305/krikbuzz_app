import { Lightbulb } from 'lucide-react';

export function MatchInsightsCard({ match, balls }) {
  const sb = match?.scoreboard;
  const runRate = sb ? sb.runRate.toFixed(2) : '0.00';
  const wickets = sb ? sb.wickets : 0;
  const totalRuns = sb ? sb.totalRuns : 0;

  // Build cumulative runs by over from actual deliveries for the SVG trend line
  const ordered = [...(balls || [])]
    .filter((b) => !sb || b.innings === sb.innings)
    .sort((a, b) => a.seq - b.seq);

  const overPointsMap = new Map();
  let cumulative = 0;
  for (const b of ordered) {
    cumulative += b.runs || 0;
    overPointsMap.set(b.over, cumulative);
  }
  const values = Array.from(overPointsMap.values());
  const points = values.length >= 2 ? values.slice(-10) : [0, Math.max(1, totalRuns)];
  const maxVal = Math.max(10, ...points);

  const width = 260;
  const height = 64;
  const stepX = points.length > 1 ? width / (points.length - 1) : width;

  const coords = points.map((val, idx) => {
    const x = idx * stepX;
    const y = height - 8 - ((val / maxVal) * (height - 18));
    return { x, y };
  });

  const polyline = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `M 0,${height} L ${coords
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' L ')} L ${width},${height} Z`;

  return (
    <section
      aria-label="Match Insights"
      className="rounded-2xl border border-[#dbe5f4] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e]"
    >
      <div className="flex items-center gap-2 mb-4">
        <Lightbulb className="h-4 w-4 text-amber-500" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Match Insights</h2>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Run Rate</p>
          <p className="mt-0.5 text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {runRate}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Wickets</p>
          <p className="mt-0.5 text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {wickets}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Runs</p>
          <p className="mt-0.5 text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {totalRuns}
          </p>
        </div>
      </div>

      {/* Live Run-Progression Sparkline */}
      <div className="mt-4 overflow-hidden rounded-xl bg-[#f4f8fe] p-2 dark:bg-[#0c1426]">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-16" aria-hidden="true">
          <defs>
            <linearGradient id="insightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#insightGrad)" />
          <polyline
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
          {coords.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={i === coords.length - 1 ? 3.5 : 2.2}
              fill="#60a5fa"
              stroke="#ffffff"
              strokeWidth="1"
            />
          ))}
        </svg>
      </div>
    </section>
  );
}
