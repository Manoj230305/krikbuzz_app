import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { api } from '../services/api';
import { useMatchState } from '../hooks/useMatchState';
import { TeamBadge, getTeamShortCode } from '../components/common/TeamBadge';
import { ScoreboardCard } from '../components/scoreboard/ScoreboardCard';
import { MatchInsightsCard } from '../components/scoreboard/MatchInsightsCard';
import { FullScorecard } from '../components/scoreboard/FullScorecard';
import { BallFeed } from '../components/commentary/BallFeed';
import { PredictionPanel } from '../components/predictions/PredictionPanel';
import { LeaderboardPanel } from '../components/leaderboard/LeaderboardPanel';
import { FanChatPanel } from '../components/chat/FanChatPanel';
import { AskMatchPanel } from '../components/ai/AskMatchPanel';

const CONTENT_TABS = [
  { id: 'commentary', label: 'Commentary', icon: MessageSquare },
  { id: 'scorecard', label: 'Scorecard', icon: BarChart3 },
  { id: 'predictions', label: 'Predictions', icon: Target },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
];

function formatScheduledTime(isoString) {
  if (!isoString) return 'Scheduled soon';
  try {
    return new Date(isoString).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Scheduled soon';
  }
}

function MatchStripCard({ item }) {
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
      className="min-w-[290px] flex-shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-blue-400 transition-all dark:border-[#1f2c47] dark:bg-[#111a2e] dark:hover:border-blue-500/60"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {item.seriesName || item.format}
        </p>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
            item.category === 'IPL'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
              : 'bg-slate-100 text-slate-600 dark:bg-[#1b2742] dark:text-slate-300'
          }`}
        >
          {item.category}
        </span>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3">
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <TeamBadge teamName={topTeam} size="sm" />
            <span className="font-bold text-slate-900 dark:text-white w-9">
              {getTeamShortCode(topTeam)}
            </span>
            {isLive && sb ? (
              <span className="font-extrabold text-blue-600 dark:text-sky-400 tabular-nums">
                {sb.totalRuns}/{sb.wickets} ({sb.overs})
              </span>
            ) : isCompleted && inn1 ? (
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {inn1.totalRuns}/{inn1.wickets} ({inn1.overs})
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400 truncate">{topTeam}</span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <TeamBadge teamName={bottomTeam} size="sm" />
            <span className="font-semibold text-slate-600 dark:text-slate-300 w-9">
              {getTeamShortCode(bottomTeam)}
            </span>
            {isLive && sb ? (
              sb.innings === 2 && inn1 ? (
                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {inn1.totalRuns}/{inn1.wickets} ({inn1.overs})
                </span>
              ) : (
                <span className="text-slate-400 text-[11px]">Yet to bat</span>
              )
            ) : isCompleted && inn2 ? (
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {inn2.totalRuns}/{inn2.wickets} ({inn2.overs})
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400 truncate">{bottomTeam}</span>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {isLive ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          ) : isCompleted ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-[#1b2742] dark:text-slate-200">
              Completed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              <CalendarClock className="h-3 w-3" />
              Upcoming
            </span>
          )}
        </div>
      </div>

      <p className="mt-2.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 truncate">
        {isLive && sb
          ? sb.innings === 2 && sb.targetRuns != null
            ? `${Math.max(0, sb.targetRuns - sb.totalRuns)} runs needed`
            : `Innings 1 • CRR ${sb.runRate.toFixed(2)}`
          : isCompleted
            ? `Completed • ${item.resultSummary}`
            : `Upcoming • ${formatScheduledTime(item.scheduledAt)}`}
      </p>
    </Link>
  );
}

export function Home() {
  const [activeTab, setActiveTab] = useState('commentary');
  const [matchFilter, setMatchFilter] = useState('All');
  const [allMatches, setAllMatches] = useState([]);

  const {
    match,
    balls,
    chatMessages,
    leaderboard,
    myPredictions,
    connectionStatus,
    lastSeq,
    reconnectNow,
    fetchPredictions,
    setChatMessages,
    controlSimulator,
    simBusy,
  } = useMatchState('demo');

  useEffect(() => {
    let active = true;
    const loadMatches = async () => {
      try {
        const { data } = await api.get('/matches');
        if (active && Array.isArray(data.matches)) {
          setAllMatches(data.matches);
        }
      } catch {
        // ignore
      }
    };
    loadMatches();
    const timer = setInterval(loadMatches, 6000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const mergedMatches = (allMatches.length > 0 ? allMatches : match ? [match] : []).map((m) =>
    m.slug === 'demo' && match ? match : m
  );

  const filteredMatches = mergedMatches.filter((m) =>
    matchFilter === 'All' ? true : m.category === matchFilter
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Main Left Workspace */}
      <div className="xl:col-span-8 space-y-5">
        {/* Floodlit Stadium Hero Scoreboard */}
        <ScoreboardCard
          match={match}
          balls={balls}
          connectionStatus={connectionStatus}
          lastSeq={lastSeq}
          onReconnect={reconnectNow}
          onSimulatorAction={controlSimulator}
          simBusy={simBusy}
        />

        {/* Horizontal Floating Pill Tabs (matches Light & Dark reference mockups) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CONTENT_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/25'
                    : 'border border-[#dbe5f4] bg-white text-slate-700 shadow-xs hover:border-blue-300 hover:text-blue-700 dark:border-[#1f2c47] dark:bg-[#111a2e] dark:text-slate-300 dark:hover:border-blue-500/50 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Center Panel */}
        {activeTab === 'commentary' && <BallFeed balls={balls} />}
        {activeTab === 'scorecard' && <FullScorecard match={match} />}
        {activeTab === 'predictions' && (
          <PredictionPanel
            match={match}
            myPredictions={myPredictions}
            onPredictionCreated={fetchPredictions}
          />
        )}
        {activeTab === 'leaderboard' && (
          <LeaderboardPanel leaderboard={leaderboard} showViewAll={false} />
        )}
        {activeTab === 'chat' && (
          <FanChatPanel
            matchId="demo"
            messages={chatMessages}
            onlineCount={match?.connectedFans ?? 0}
            onMessagePosted={(msg) =>
              setChatMessages((prev) =>
                prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
              )
            }
          />
        )}
        {activeTab === 'ask' && <AskMatchPanel matchId="demo" />}

        {/* Bottom 2-Card Row: Match Insights + Ask the Match */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <MatchInsightsCard match={match} balls={balls} />
          <AskMatchPanel matchId="demo" />
        </div>

        {/* International & IPL Fixtures / Results Strip */}
        <section aria-label="International and IPL Matches" className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                International & IPL Matches
              </h2>
              <Link
                to="/matches"
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
              >
                View All →
              </Link>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 dark:border-[#1f2c47] dark:bg-[#111a2e]">
              {['All', 'International', 'IPL'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMatchFilter(cat)}
                  className={`rounded-lg px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    matchFilter === cat
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-stretch gap-3.5 overflow-x-auto pb-1">
            {filteredMatches.map((item) => (
              <MatchStripCard key={item.slug} item={item} />
            ))}
          </div>
        </section>
      </div>

      {/* Right Interactive Fan Column */}
      <div className="xl:col-span-4 space-y-5">
        <PredictionPanel
          match={match}
          myPredictions={myPredictions}
          onPredictionCreated={fetchPredictions}
        />
        <LeaderboardPanel leaderboard={leaderboard} />
        <FanChatPanel
          matchId="demo"
          messages={chatMessages}
          onlineCount={match?.connectedFans ?? 0}
          onMessagePosted={(msg) =>
            setChatMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            )
          }
        />
      </div>
    </div>
  );
}
