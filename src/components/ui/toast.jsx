import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const ToastCtx = createContext(() => {});

const TONES = {
  emerald: { icon: CheckCircle2, cls: 'text-emerald-400', bar: 'bg-emerald-500' },
  rose: { icon: AlertTriangle, cls: 'text-rose-400', bar: 'bg-rose-500' },
  amber: { icon: AlertTriangle, cls: 'text-amber-400', bar: 'bg-amber-500' },
  blue: { icon: Info, cls: 'text-blue-400', bar: 'bg-blue-500' },
  slate: { icon: Info, cls: 'text-slate-400', bar: 'bg-slate-500' },
  purple: { icon: Info, cls: 'text-purple-400', bar: 'bg-purple-500' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(({ title, description, tone = 'blue', duration = 3200 }) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, title, description, tone }]);
    setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((t) => {
          const T = TONES[t.tone] || TONES.blue;
          const Icon = T.icon;
          return (
            <div key={t.id} className="card pointer-events-auto flex animate-fadeUp items-start gap-3 overflow-hidden p-3 pl-4 shadow-pop">
              <span className={cn('absolute inset-y-0 left-0 w-0.5', T.bar)} />
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', T.cls)} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-slate-100">{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-slate-400">{t.description}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="text-slate-500 hover:text-slate-300" aria-label="Dismiss">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
