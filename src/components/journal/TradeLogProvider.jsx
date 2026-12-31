import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import TradeForm from './TradeForm';

/*
 * The Journal's trade form, mounted once in the layout so it can open on any page:
 * the floating "Log trade" button, the Journal page and its trade detail panel all use it.
 */
const TradeLogContext = createContext(null);

export function TradeLogProvider({ children }) {
  // null: closed. { initial, preset, onSaved }: open, editing `initial` (or a new trade, starting from `preset`, when it is null).
  const [session, setSession] = useState(null);
  const { data: accounts = [] } = useEntityList('Account');
  const { data: recentTrades = [] } = useEntityList('Trade', { sort: '-entry_date', limit: 1 });
  const { create, update } = useEntityMutations('Trade', { successMsg: { create: 'Trade logged', update: 'Trade updated' } });

  const openLog = useCallback(({ initial = null, preset = null, onSaved } = {}) =>
    setSession({ initial, preset, onSaved, recentTrade: recentTrades[0] ?? null }), [recentTrades]);
  const close = useCallback(() => setSession(null), []);

  const save = (data) => {
    const done = (saved) => { session?.onSaved?.(saved); setSession(null); };
    if (session?.initial) update.mutate({ id: session.initial.id, data }, { onSuccess: done });
    else create.mutate(data, { onSuccess: done });
  };

  const value = useMemo(() => ({ openLog, close, isOpen: !!session }), [openLog, close, session]);
  return (
    <TradeLogContext.Provider value={value}>
      {children}
      <TradeForm open={!!session} onClose={close} initial={session?.initial ?? null} preset={session?.preset ?? null}
        recentTrade={session?.recentTrade ?? null} accounts={accounts}
        onSubmit={save} saving={create.isPending || update.isPending} />
    </TradeLogContext.Provider>
  );
}

/** { openLog({ initial?, preset?, onSaved? }), close(), isOpen } */
export function useTradeLog() {
  const ctx = useContext(TradeLogContext);
  if (!ctx) throw new Error('useTradeLog must be used inside <TradeLogProvider>');
  return ctx;
}
