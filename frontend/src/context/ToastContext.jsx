import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, Flame } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message, type = 'info', duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  const styleForType = (type) => {
    switch (type) {
      case 'success':
        return 'border-emerald-300 bg-white text-slate-900 dark:border-emerald-500/40 dark:bg-emerald-950/95 dark:text-emerald-100';
      case 'error':
        return 'border-red-300 bg-white text-slate-900 dark:border-red-500/40 dark:bg-red-950/95 dark:text-red-100';
      case 'wicket':
        return 'border-orange-400 bg-orange-50 text-orange-950 dark:border-orange-500/50 dark:bg-orange-950/95 dark:text-orange-100';
      default:
        return 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100';
    }
  };

  const iconForType = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />;
      case 'wicket':
        return <Flame className="h-4 w-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />;
      default:
        return <Info className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />;
    }
  };

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-md transition-all ${styleForType(
              t.type
            )}`}
          >
            {iconForType(t.type)}
            <div className="flex-1 text-sm">
              {t.title && <p className="font-semibold leading-tight">{t.title}</p>}
              {t.message && <p className="text-xs opacity-85 mt-0.5">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 transition-opacity"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
