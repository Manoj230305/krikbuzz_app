import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PlayerAvatar } from '../common/PlayerAvatar';

export function FanChatPanel({ matchId, messages, onMessagePosted, onlineCount = 0 }) {
  const { isAuthenticated } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setErrorMsg('');

    try {
      const { data } = await api.post(`/matches/${matchId}/chat`, { text: text.trim() });
      setText('');
      if (data?.message) {
        onMessagePosted?.(data.message);
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Message could not be sent'));
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Live Fan Chat"
      className="overflow-hidden rounded-2xl border border-[#dbe5f4] bg-white shadow-[0_4px_20px_rgba(37,99,235,0.05)] dark:border-[#1f2c47] dark:bg-[#111a2e] flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-[#e5edf9] bg-[#f8fbff] px-5 py-3.5 dark:border-[#1f2c47] dark:bg-[#0e1629]">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Fan Chat</h2>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {onlineCount} online
        </span>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex-1 space-y-3 max-h-60 min-h-[150px] overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No messages yet. Start the match chat!
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="flex items-start gap-2.5">
                <PlayerAvatar name={msg.userName} size="sm" variant="user" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {msg.userName}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 break-words">
                    {msg.text}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
          >
            <ShieldAlert className="h-4 w-4 text-red-500 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleSend} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="Type a message..."
              aria-label="Chat message"
              className="flex-1 min-w-0 rounded-full border border-[#dbe5f4] bg-[#f4f8fe] px-4 py-2 text-base sm:text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-[#243252] dark:bg-[#0d1527] dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-400 dark:focus:bg-[#131d35]"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-[#1f2c47] text-center text-xs text-slate-500 dark:text-slate-400">
            <Link to="/login" className="text-blue-600 dark:text-blue-400 font-bold hover:underline">
              Log in
            </Link>{' '}
            to chat with fans.
          </div>
        )}
      </div>
    </section>
  );
}
