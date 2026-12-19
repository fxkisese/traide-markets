import { useEffect, useState } from 'react';
import { Wallet, Plus, Pencil, Trash2 } from 'lucide-react';
import { Dialog, Button, Field, Input, Select, Switch, Badge, Empty } from '../ui';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { usd } from '../../lib/utils';

const blank = () => ({
  name: '', type: 'Live', size: '', status: 'Active', demo_type: 'standard', current_phase: '1', is_funded: false,
  profit_target_phase1: 8, profit_target_phase2: 5, max_drawdown_percent: 10, daily_drawdown_percent: 5, trailing_drawdown: false,
});

const num = (v) => (v === '' || v == null ? null : Number(v));

/** Form for one trading account. Calls onSaved(account) after it is stored. */
export function AccountForm({ initial, onSaved, onCancel }) {
  const [f, setF] = useState(blank());
  const [error, setError] = useState('');
  const { create, update } = useEntityMutations('Account', { successMsg: { create: 'Account added', update: 'Account updated' } });
  useEffect(() => { setF(initial ? { ...blank(), ...initial } : blank()); setError(''); }, [initial]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const prop = f.type === 'Prop' || f.demo_type === '2phase';

  const submit = (e) => {
    e?.preventDefault();
    const size = num(f.size);
    if (!f.name.trim()) return setError('Give the account a name.');
    if (!size || size <= 0) return setError('Enter the starting balance (more than 0).');
    const data = {
      name: f.name.trim(), type: f.type, size, status: f.status, demo_type: f.type === 'Prop' ? '2phase' : f.demo_type,
      current_phase: String(f.current_phase || '1'), is_funded: !!f.is_funded,
      profit_target_phase1: num(f.profit_target_phase1), profit_target_phase2: num(f.profit_target_phase2),
      max_drawdown_percent: num(f.max_drawdown_percent) ?? 10, daily_drawdown_percent: num(f.daily_drawdown_percent) ?? 5,
      trailing_drawdown: !!f.trailing_drawdown,
      highest_balance: initial ? Math.max(initial.highest_balance ?? size, size) : size,
    };
    if (initial) update.mutate({ id: initial.id, data }, { onSuccess: onSaved, onError: (err) => setError(err.message) });
    else create.mutate(data, { onSuccess: onSaved, onError: (err) => setError(err.message) });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Account name"><Input data-tour="account-form-name" autoFocus value={f.name} onChange={set('name')} placeholder="e.g. FTMO 100K, Live USD" required /></Field>
        <Field label="Type"><Select value={f.type} onChange={set('type')} options={['Live', 'Demo', 'Prop']} /></Field>
        <Field label="Starting balance ($)"><Input data-tour="account-form-size" type="number" step="any" min="0" value={f.size} onChange={set('size')} required /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={['Active', 'Passed', 'Failed', 'Closed']} /></Field>
        <Field label="Max drawdown (%)"><Input type="number" step="any" value={f.max_drawdown_percent ?? ''} onChange={set('max_drawdown_percent')} /></Field>
        <Field label="Daily loss limit (%)"><Input type="number" step="any" value={f.daily_drawdown_percent ?? ''} onChange={set('daily_drawdown_percent')} /></Field>
      </div>
      {prop && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Current phase"><Select value={String(f.current_phase)} onChange={set('current_phase')} options={['1', '2']} /></Field>
          <Field label="Phase 1 target (%)"><Input type="number" step="any" value={f.profit_target_phase1 ?? ''} onChange={set('profit_target_phase1')} /></Field>
          <Field label="Phase 2 target (%)"><Input type="number" step="any" value={f.profit_target_phase2 ?? ''} onChange={set('profit_target_phase2')} /></Field>
        </div>
      )}
      <div className="flex flex-wrap gap-4">
        <Switch checked={!!f.trailing_drawdown} onChange={(v) => setF((x) => ({ ...x, trailing_drawdown: v }))} label="Trailing drawdown" />
        {prop && <Switch checked={!!f.is_funded} onChange={(v) => setF((x) => ({ ...x, is_funded: v }))} label="Funded" />}
      </div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button data-tour="account-form-save" type="submit" variant="primary" loading={create.isPending || update.isPending}>{initial ? 'Save account' : 'Add account'}</Button>
      </div>
    </form>
  );
}

/** Dialog listing the user's trading accounts, with add / edit / delete. */
export default function AccountManager({ open, onClose, startWithNew = false, onCreated }) {
  const { data: accounts = [] } = useEntityList('Account');
  const { data: trades = [] } = useEntityList('Trade');
  const { remove } = useEntityMutations('Account', { successMsg: { delete: 'Account deleted' } });
  const [editing, setEditing] = useState(null); // null = list, 'new' = new form, object = edit
  useEffect(() => { if (open) setEditing(startWithNew ? 'new' : null); }, [open, startWithNew]);

  const del = (a) => {
    const n = trades.filter((t) => t.account_id === a.id).length;
    if (confirm(n ? `Delete "${a.name}"? Its ${n} trade(s) stay in your journal but will no longer belong to an account.` : `Delete "${a.name}"?`)) remove.mutate(a.id);
  };

  return (
    <Dialog open={open} onClose={onClose} icon={Wallet} title={editing === 'new' ? 'Add trading account' : editing ? `Edit ${editing.name}` : 'Trading accounts'}
      subtitle="Every trade you log belongs to one of these accounts">
      {editing ? (
        <AccountForm initial={editing === 'new' ? null : editing}
          onSaved={(acc) => { if (editing === 'new') onCreated?.(acc); if (startWithNew && editing === 'new') onClose(); else setEditing(null); }}
          onCancel={() => (startWithNew ? onClose() : setEditing(null))} />
      ) : (
        <div data-tour="accounts-list" className="space-y-3">
          {accounts.length === 0 ? (
            <Empty icon={Wallet} title="No accounts yet" body="Add the account you trade on: live, demo, or a prop firm challenge." />
          ) : (
            <ul className="divide-y divide-slate-800/70 rounded-lg border border-slate-800/70">
              {accounts.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-100">{a.name}<Badge tone={a.type === 'Live' ? 'emerald' : a.type === 'Demo' ? 'blue' : 'purple'}>{a.type}</Badge></p>
                    <p className="num text-2xs text-slate-500">{usd(a.size, { dp: 0 })} · {a.status}</p>
                  </div>
                  <Button size="xs" variant="ghost" icon={Pencil} onClick={() => setEditing(a)} aria-label={`Edit ${a.name}`} />
                  <Button size="xs" variant="ghost" icon={Trash2} onClick={() => del(a)} aria-label={`Delete ${a.name}`} />
                </li>
              ))}
            </ul>
          )}
          <Button data-tour="accounts-add" variant="primary" className="w-full" icon={Plus} onClick={() => setEditing('new')}>Add account</Button>
        </div>
      )}
    </Dialog>
  );
}
