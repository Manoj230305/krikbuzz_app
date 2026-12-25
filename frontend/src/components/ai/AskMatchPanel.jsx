import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const SAMPLE_QUESTIONS = [
  'Who is the top scorer?',
  'Who is bowling right now?',
  'How many wickets have fallen?',
  'What is the current RR?',
  'What happened in the last over?',
  'Match summary & venue',
];

export function AskMatchPanel({ matchId }) {
  const { isAuthenticated } = useAuth();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  const submitQuestion = async (qText) => {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post(`/matches/${matchId}/ask`, { question: trimmed });
      setHistory((prev) => [
        {
          id: Date.now(),
          question: trimmed,
          answer: data.answer,
          grounded: data.grounded,
        },
        ...prev.slice(0, 6),
      ]);
      setQuestion('');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to query match AI'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion(question);
  };

  return (
    <section
      aria-label="Ask the Match"
      className="rounded-2xl border border-[#dbe5f4] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e]"
    >
      <div className="flex items-center gap-2 mb-3.5">
        <Sparkles className="h-4 w-4 text-sky-500" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Ask the Match</h2>
      </div>

      {isAuthenticated ? (
        <>
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Try asking..."
              aria-label="Ask the match question"
              className="flex-1 min-w-0 rounded-full border border-[#dbe5f4] bg-[#f1f6fd] px-4 py-2 text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#243252] dark:bg-[#0d1527] dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-400 dark:focus:bg-[#131d35]"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 2}
              aria-label="Ask AI"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => submitQuestion(q)}
                className="rounded-full border border-[#dbe5f4] bg-[#f4f8fe] px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-[#243252] dark:bg-[#17223a] dark:text-slate-200 dark:hover:border-blue-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600 dark:border-[#1f2c47] dark:bg-[#0d1527] dark:text-slate-300">
          <Link to="/login" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
            Sign in
          </Link>{' '}
          to ask live grounded questions about the match.
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {history.length > 0 && (
        <div className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-[#1f2c47] dark:bg-[#0d1527]"
            >
              <p className="font-semibold text-slate-900 dark:text-white">Q: {item.question}</p>
              <p className="mt-1 text-blue-700 dark:text-sky-300 leading-relaxed">{item.answer}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
