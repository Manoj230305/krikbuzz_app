import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BarChart3, MessageSquare, Sparkles, Target, Trophy } from 'lucide-react';
import { useMatchState } from '../hooks/useMatchState';
import { ScoreboardCard } from '../components/scoreboard/ScoreboardCard';
import { MatchInsightsCard } from '../components/scoreboard/MatchInsightsCard';
import { FullScorecard } from '../components/scoreboard/FullScorecard';
import { BallFeed } from '../components/commentary/BallFeed';
import { PredictionPanel } from '../components/predictions/PredictionPanel';
import { LeaderboardPanel } from '../components/leaderboard/LeaderboardPanel';
import { FanChatPanel } from '../components/chat/FanChatPanel';
import { AskMatchPanel } from '../components/ai/AskMatchPanel';

const TABS = [
  { id: 'commentary', label: 'Commentary', icon: MessageSquare },
  { id: 'scorecard', label: 'Scorecard', icon: BarChart3 },
  { id: 'predictions', label: 'Predictions', icon: Target },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
];

export function MatchCentre() {
  const { id = 'demo' } = useParams();
  const [searchParams] = useSearchParams();
  const sectionParam = searchParams.get('section');

  const [activeTab, setActiveTab] = useState(sectionParam || 'commentary');

  const sectionRefs = {
    predictions: useRef(null),
    leaderboard: useRef(null),
    chat: useRef(null),
    ask: useRef(null),
  };

  useEffect(() => {
    if (sectionParam && TABS.some((t) => t.id === sectionParam)) {
      setActiveTab(sectionParam);
      const ref = sectionRefs[sectionParam];
      if (ref?.current) {
        ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [sectionParam]);

  const {
    match,
    balls,
    chatMessages,
    leaderboard,
    myPredictions,
    loading,
    error,
    connectionStatus,
    lastSeq,
    reconnectNow,
    refreshAll,
    fetchPredictions,
    setChatMessages,
    controlSimulator,
    simBusy,
  } = useMatchState(id);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-[#1f2c47] dark:bg-[#111a2e] dark:text-slate-400 animate-pulse">
        Connecting to Krikbuzz Live Match Centre...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-500/40 dark:bg-red-950/30">
        <p className="text-sm font-semibold text-red-700 dark:text-red-200">{error}</p>
        <button
          type="button"
          onClick={refreshAll}
          className="mt-4 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <div className="xl:col-span-8 space-y-5">
        <ScoreboardCard
          match={match}
          balls={balls}
          connectionStatus={connectionStatus}
          lastSeq={lastSeq}
          onReconnect={reconnectNow}
          onSimulatorAction={controlSimulator}
          simBusy={simBusy}
        />

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => {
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
            matchId={id}
            messages={chatMessages}
            onlineCount={match?.connectedFans ?? 0}
            onMessagePosted={(msg) =>
              setChatMessages((prev) =>
                prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
              )
            }
          />
        )}
        {activeTab === 'ask' && <AskMatchPanel matchId={id} />}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <MatchInsightsCard match={match} balls={balls} />
          <div ref={sectionRefs.ask}>
            <AskMatchPanel matchId={id} />
          </div>
        </div>
      </div>

      <div className="xl:col-span-4 space-y-5">
        <div ref={sectionRefs.predictions}>
          <PredictionPanel
            match={match}
            myPredictions={myPredictions}
            onPredictionCreated={fetchPredictions}
          />
        </div>

        <div ref={sectionRefs.leaderboard}>
          <LeaderboardPanel leaderboard={leaderboard} showViewAll={false} />
        </div>

        <div ref={sectionRefs.chat}>
          <FanChatPanel
            matchId={id}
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
    </div>
  );
}
