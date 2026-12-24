import { Coins, Trophy, Users } from 'lucide-react';
import { ConnectionBadge } from '../common/ConnectionBadge';
import { TeamBadge, TeamFlagCard, getTeamShortCode } from '../common/TeamBadge';

export function DeliveryPill({ ball }) {
  let label = String(ball.runs);
  let style = 'bg-slate-700/85 text-slate-100 border-slate-500/50';

  if (ball.wicket) {
    label = 'W';
    style = 'bg-red-600 text-white border-red-400 font-black shadow-sm shadow-red-600/40';
  } else if (ball.extraType === 'wide') {
    label = 'WD';
    style = 'bg-amber-400 text-slate-950 border-amber-300 text-[10px] font-black';
  } else if (ball.extraType === 'noball') {
    label = `NB+${ball.batRuns}`;
    style = 'bg-amber-400 text-slate-950 border-amber-300 text-[10px] font-black';
  } else if (ball.batRuns === 6) {
    label = '6';
    style = 'bg-emerald-500 text-white border-emerald-300 font-black shadow-sm shadow-emerald-500/40';
  } else if (ball.batRuns === 4) {
    label = '4';
    style = 'bg-emerald-500 text-white border-emerald-300 font-black shadow-sm shadow-emerald-500/40';
  } else if (ball.runs === 0) {
    label = '0';
    style = 'bg-slate-700/85 text-slate-200 border-slate-500/50 font-bold';
  } else {
    style = 'bg-slate-600/90 text-white border-slate-400/50 font-bold';
  }

  return (
    <span
      title={`Over ${ball.over}.${ball.ball}: ${ball.batter} vs ${ball.bowler} (${ball.runs} runs)`}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs tabular-nums ${style}`}
    >
      {label}
    </span>
  );
}

export function ScoreboardCard({
  match,
  balls,
  connectionStatus,
  lastSeq,
  onReconnect,
}) {
  const sb = match?.scoreboard;

  if (!match) {
    return (
      <div className="rounded-2xl border border-[#dbe5f4] bg-white p-8 dark:border-[#1f2c47] dark:bg-[#111a2e] animate-pulse">
        <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded mx-auto mb-4" />
        <div className="h-14 w-64 bg-slate-200 dark:bg-slate-800 rounded mx-auto" />
      </div>
    );
  }

  if (!sb && match.status === 'scheduled') {
    return (
      <section
        aria-label="Upcoming Match Info"
        className="overflow-hidden rounded-2xl border border-[#dbe5f4] bg-white p-6 shadow-sm dark:border-[#1f2c47] dark:bg-[#111a2e]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-[#1f2c47]">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {match.seriesName} • {match.venue}
          </span>
          <span className="rounded-full bg-blue-50 px-3 py-0.5 text-[11px] font-bold uppercase text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
            Upcoming • {match.category}
          </span>
        </div>
        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TeamBadge teamName={match.teamA} size="lg" />
            <span className="text-base font-bold text-slate-900 dark:text-white">{match.teamA}</span>
          </div>
          <div className="text-center">
            <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-extrabold text-slate-700 dark:bg-[#192540] dark:text-white">
              VS
            </span>
            <p className="mt-2 text-xs font-semibold text-amber-600 dark:text-amber-300">
              {match.resultSummary || 'Scheduled'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-base font-bold text-slate-900 dark:text-white">{match.teamB}</span>
            <TeamBadge teamName={match.teamB} size="lg" />
          </div>
        </div>
      </section>
    );
  }

  if (!sb) return null;

  const currentOverDeliveries = balls.filter(
    (b) => b.innings === sb.innings && b.over === sb.currentOverNumber
  );

  const findBatterStat = (name) =>
    match.battingStats?.find((p) => p.player_name === name);
  const findBowlerStat = (name) =>
    match.bowlingStats?.find((p) => p.player_name === name);

  const strikerStat = findBatterStat(sb.striker);
  const nonStrikerStat = findBatterStat(sb.nonStriker);
  const bowlerStat = findBowlerStat(sb.bowler);

  const battingCode = getTeamShortCode(sb.battingTeam);
  const firstInnings = match.innings?.find((i) => i.inningsNumber === 1);
  const oppositionTeam =
    sb.innings === 2 && firstInnings ? firstInnings.battingTeam : sb.bowlingTeam;

  const isCompleted = match.status === 'completed';

  return (
    <section
      aria-label="Live Scoreboard"
      className="overflow-hidden rounded-2xl border border-[#dbe5f4] bg-white shadow-[0_4px_20px_rgba(37,99,235,0.06)] dark:border-[#1f2c47] dark:bg-[#111a2e]"
    >
      {/* Dual-Theme Stadium Hero Banner: Daylight Sky + Turf in Light Mode, Floodlit Night Stadium in Dark Mode */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#cde4fb] via-[#8fc2f5] to-[#2e8540] dark:from-[#0b1933] dark:via-[#12274b] dark:to-[#0d2827] px-4 py-6 sm:px-8 text-slate-900 dark:text-white transition-colors">
        {/* Stadium horizon & turf layers */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-85 dark:opacity-50"
          style={{
            background:
              'linear-gradient(to top, rgba(21, 128, 61, 0.85) 0%, rgba(22, 163, 74, 0.35) 55%, transparent 100%)',
          }}
        />
        {/* Sunlit / Floodlight atmospheric glows */}
        <div
          className="pointer-events-none absolute -top-20 -left-16 h-64 w-64 rounded-full opacity-55 dark:opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #ffffff 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full opacity-55 dark:opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #e0f2fe 0%, transparent 70%)' }}
        />

        {/* Top Centered Innings / Completed Pill */}
        <div className="relative z-10 flex justify-center">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-bold shadow-sm backdrop-blur-md ${
              isCompleted
                ? 'border-amber-400/40 bg-slate-900/90 text-amber-300'
                : 'border-slate-900/15 bg-slate-900/85 text-white dark:border-white/15 dark:bg-slate-900/65'
            }`}
          >
            {isCompleted
              ? `COMPLETED • ${match.resultSummary || 'Match Finished'}`
              : `${battingCode} ${sb.innings === 1 ? '1st' : '2nd'} Innings`}
            {!isCompleted && sb.innings === 2 && sb.targetRuns != null && (
              <span className="text-amber-300 font-bold">• Target {sb.targetRuns}</span>
            )}
          </span>
        </div>

        {/* Team Flags + Center Hero Score */}
        <div className="relative z-10 mt-4 grid grid-cols-3 items-center gap-3 max-w-3xl mx-auto">
          <div className="flex flex-col items-center text-center">
            <TeamFlagCard teamName={sb.battingTeam} />
            <span className="mt-2 text-xs sm:text-sm font-extrabold tracking-wider uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
              {sb.battingTeam}
            </span>
          </div>

          <div className="text-center">
            <div className="text-4xl sm:text-5xl font-black tracking-tight text-slate-950 dark:text-white tabular-nums drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] dark:drop-shadow-sm">
              {sb.totalRuns}/{sb.wickets}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 tabular-nums font-semibold">
              <span>{sb.overs} Overs</span>
              <span className="text-slate-800 dark:text-slate-300">
                | RR: {sb.runRate.toFixed(2)}
              </span>
              {sb.innings === 2 && sb.requiredRunRate != null && match.status === 'live' && (
                <span className="rounded bg-slate-900/80 px-1.5 py-0.5 text-[11px] text-amber-300 font-bold">
                  RRR: {sb.requiredRunRate.toFixed(2)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center text-center">
            <TeamFlagCard teamName={oppositionTeam} />
            <span className="mt-2 text-xs sm:text-sm font-extrabold tracking-wider uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
              {oppositionTeam}
            </span>
            {sb.innings === 2 && firstInnings && (
              <span className="text-[11px] font-bold text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] tabular-nums">
                {firstInnings.totalRuns}/{firstInnings.wickets} ({firstInnings.overs})
              </span>
            )}
          </div>
        </div>

        {/* Centered Result Banner (when completed) OR Current Over Glass Pill Bar */}
        <div className="relative z-10 mt-5 flex justify-center">
          {isCompleted ? (
            <div className="inline-flex flex-col items-center rounded-2xl border border-amber-300/35 bg-slate-950/80 px-6 py-3 text-white shadow-lg backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <Trophy className="h-4 w-4" />
                <span>Match Completed</span>
              </div>
              <p className="mt-1 text-sm sm:text-base font-bold text-white">
                {match.resultSummary || 'Final result declared'}
              </p>
            </div>
          ) : (
            <div className="inline-flex flex-col items-center rounded-2xl border border-white/25 bg-slate-900/80 px-5 py-2.5 text-white shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-slate-950/65">
              {sb.innings === 1 && sb.legalBalls === 0 && currentOverDeliveries.length === 0 ? (
                <div className="flex flex-col items-center text-center gap-1.5 py-0.5">
                  {match.cycle?.tossSummary && (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">
                      <Coins className="h-3.5 w-3.5 shrink-0" />
                      <span>{match.cycle.tossSummary}</span>
                    </div>
                  )}
                  <span className="text-[11px] font-medium text-slate-300 px-3">
                    Waiting at 0/0 — Click Start to begin the match
                  </span>
                </div>
              ) : (
                <>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-200 mb-2">
                    Current Over • Over {sb.currentOverNumber}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    {currentOverDeliveries.length > 0 ? (
                      currentOverDeliveries.map((b) => <DeliveryPill key={b.seq} ball={b} />)
                    ) : (
                      <span className="text-xs text-slate-300 italic px-4">
                        Waiting for first ball of over...
                      </span>
                    )}
                  </div>
                  {sb.innings === 1 && match.cycle?.tossSummary && (
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-amber-200/90">
                      <Coins className="h-3 w-3 text-amber-300" />
                      <span>{match.cycle.tossSummary}</span>
                    </span>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Live Crease & Connection Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2eaf6] bg-[#f8fbff] px-4 py-2.5 text-xs dark:border-[#1f2c47] dark:bg-[#0d1527] sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-slate-700 dark:text-slate-300">
          <span>
            <strong className="text-slate-900 dark:text-white">{sb.striker}*</strong>{' '}
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {strikerStat ? `${strikerStat.runs}(${strikerStat.balls_faced})` : '0(0)'}
            </span>
          </span>
          <span>
            <span className="font-medium text-slate-800 dark:text-slate-200">{sb.nonStriker}</span>{' '}
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {nonStrikerStat ? `${nonStrikerStat.runs}(${nonStrikerStat.balls_faced})` : '0(0)'}
            </span>
          </span>
          <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">|</span>
          <span>
            Bowler: <strong className="text-slate-900 dark:text-white">{sb.bowler}</strong>{' '}
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {bowlerStat
                ? `${Math.floor(bowlerStat.legal_balls_bowled / 6)}.${
                    bowlerStat.legal_balls_bowled % 6
                  }-${bowlerStat.runs_conceded}-${bowlerStat.wickets_taken}`
                : '0.0-0-0'}
            </span>
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Users className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="font-semibold tabular-nums">{match.connectedFans ?? 0}</span>
          </span>
          <ConnectionBadge
            status={connectionStatus}
            lastSeq={lastSeq}
            onReconnect={onReconnect}
          />
        </div>
      </div>
    </section>
  );
}
