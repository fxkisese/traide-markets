import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Shield, Target, BarChart2, FileText, AlertTriangle, Loader2 } from 'lucide-react';

const STRUCTURE_TYPES = [
  {
    key: 'standard',
    label: 'Simulated Capital',
    sublabel: 'Paper Environment',
    description: 'Strategy execution in a risk-free simulated environment. No real capital exposure.',
    riskModel: 'Zero capital risk',
    objective: 'Strategy validation & journaling',
    rules: 'No restrictions',
    color: 'blue',
  },
  {
    key: 'prop',
    label: 'Proprietary Evaluation',
    sublabel: 'Single Phase',
    description: 'Performance-based capital qualification. Meet profit targets while respecting drawdown limits.',
    riskModel: 'Structured drawdown limits',
    objective: 'Capital qualification — single phase',
    rules: 'Profit target + max drawdown',
    color: 'violet',
  },
  {
    key: '2phase',
    label: 'Proprietary Evaluation',
    sublabel: 'Two Phase',
    description: 'Structured two-phase validation model with tightening criteria before funding.',
    riskModel: 'Tiered drawdown enforcement',
    objective: 'Phase 1 → Phase 2 → Funded',
    rules: 'Dual-phase profit targets + drawdown',
    color: 'emerald',
  },
];

const COLOR_MAP = {
  blue:    { border: '#3b82f6', bg: 'rgba(59,130,246,0.08)', dot: '#60a5fa', text: '#60a5fa', badge: 'rgba(59,130,246,0.15)' },
  violet:  { border: '#8b5cf6', bg: 'rgba(139,92,246,0.08)', dot: '#a78bfa', text: '#a78bfa', badge: 'rgba(139,92,246,0.15)' },
  emerald: { border: '#10b981', bg: 'rgba(16,185,129,0.08)', dot: '#34d399', text: '#34d399', badge: 'rgba(16,185,129,0.15)' },
};

const STEPS = [
  { id: 1, label: 'Account Structure', icon: Shield },
  { id: 2, label: 'Capital & Risk',    icon: BarChart2 },
  { id: 3, label: 'Trading Profile',   icon: Target },
  { id: 4, label: 'Review & Confirm',  icon: FileText },
];

const CAPITAL_PRESETS = [10000, 25000, 50000, 100000, 200000];

const inp = {
  background: '#0a0c10',
  border: '1px solid #1e2235',
  borderRadius: 4,
  padding: '8px 12px',
  color: '#e2e4e9',
  fontSize: 13,
  fontFamily: 'inherit',
  outline: 'none',
  width: '100%',
  boxSizing: 'border-box',
};

const Inp = (props) => <input style={inp} {...props} />;

export function CreateAccountForm({ onSubmit }) {
  const [step, setStep]   = useState(1);
  const [agreed, setAgreed] = useState(false);
  const [error, setError]  = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [data, setData] = useState({
    structureType:       'standard',
    name:                '',
    balance:             '',
    currency:            'USD',
    riskPerTrade:        '1',
    maxDailyDD:          '5',
    maxTotalDD:          '10',
    positionSizeModel:   'percent_risk',
    profitTargetPhase1:  '8',
    profitTargetPhase2:  '5',
    trailingDrawdown:    false,
    primaryMarket:       'forex',
    primaryTimeframe:    'intraday',
    strategyFramework:   'supply_demand',
  });

  const set = (key, val) => setData(prev => ({ ...prev, [key]: val }));

  const selectedStructure = STRUCTURE_TYPES.find(s => s.key === data.structureType) || STRUCTURE_TYPES[0];
  const colors  = COLOR_MAP[selectedStructure.color];
  const isProp  = data.structureType === 'prop' || data.structureType === '2phase';

  const validateStep = () => {
    setError('');
    if (step === 2) {
      if (!data.balance || parseFloat(data.balance) <= 0) { setError('Capital allocation is required.'); return false; }
      if (!data.riskPerTrade || !data.maxDailyDD || !data.maxTotalDD) { setError('All risk control fields are required.'); return false; }
    }
    return true;
  };

  const next = () => { if (!validateStep()) return; setStep(s => Math.min(s + 1, 4)); };
  const back = () => { setError(''); setStep(s => Math.max(s - 1, 1)); };

  const handleSubmit = async () => {
    if (!agreed) { setError('You must acknowledge the risk disclosure to proceed.'); return; }
    setError('');
    setIsSubmitting(true);

    const accountData = {
      name:                   data.name || `${selectedStructure.label} — ${data.primaryMarket.toUpperCase()} ${new Date().getFullYear()}`,
      type:                   'Demo',
      size:                   parseFloat(data.balance) || 0,
      demo_type:              data.structureType,
      current_phase:          '1',
      is_funded:              false,
      status:                 'Active',
      max_drawdown_percent:   parseFloat(data.maxTotalDD) || 0,
      daily_drawdown_percent: parseFloat(data.maxDailyDD) || 0,
      trailing_drawdown:      data.trailingDrawdown,
      highest_balance:        parseFloat(data.balance) || 0,
      risk_per_trade:         parseFloat(data.riskPerTrade) || 1,
      primary_market:         data.primaryMarket,
      timeframe:              data.primaryTimeframe,
      strategy:               data.strategyFramework,
      ...(isProp && {
        profit_target_phase1: parseFloat(data.profitTargetPhase1) || 0,
        profit_target_phase2: data.structureType === '2phase' ? parseFloat(data.profitTargetPhase2) || 0 : 0,
      }),
    };

    try {
      if (typeof onSubmit === 'function') {
        await onSubmit(accountData);
      }
      setSuccess(true);
    } catch (err) {
      console.error('[CreateAccountForm] Submit failed:', err);
      const message = err?.message || err?.response?.data?.message || 'Account activation failed. Please try again.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) return (
    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
      <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(16,185,129,0.1)', border: '1px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
        <CheckCircle2 size={24} color="#10b981" />
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: '#e2e4e9', marginBottom: 8 }}>Account Activated</div>
      <div style={{ fontSize: 13, color: '#64748b' }}>{data.name || `${selectedStructure.label} — ${data.primaryMarket.toUpperCase()} ${new Date().getFullYear()}`}</div>
      <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>Capital: {data.currency} {parseFloat(data.balance || 0).toLocaleString()}</div>
    </div>
  );

  const s2 = { background: '#0c0e13', border: '1px solid #1a1d26', borderRadius: 4, padding: '16px 20px' };
  const label = { fontSize: 10, letterSpacing: 2, color: '#475569', textTransform: 'uppercase', display: 'block', marginBottom: 8 };
  const pill = (active, color) => ({
    padding: '8px 14px', borderRadius: 4, border: `1px solid ${active ? color : '#1a1d26'}`,
    background: active ? `rgba(${color === '#3b82f6' ? '59,130,246' : color === '#10b981' ? '16,185,129' : '139,92,246'},0.1)` : '#080a0f',
    color: active ? color : '#64748b', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', transition: 'all 0.15s',
  });

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', fontFamily: "'IBM Plex Mono', monospace" }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 10, letterSpacing: 2, color: '#475569', textTransform: 'uppercase', marginBottom: 4 }}>Portfolio Initialization</div>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#e2e4e9' }}>New Account Structure</div>
        <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>Configure your trading environment with institutional-grade precision.</div>
      </div>

      {/* Step progress */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 32 }}>
        {STEPS.map((st, i) => {
          const Icon = st.icon;
          const isActive = step === st.id;
          const isDone   = step > st.id;
          return (
            <React.Fragment key={st.id}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ width: 32, height: 32, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${isDone ? '#3b82f6' : isActive ? '#3b82f6' : '#1a1d26'}`, background: isDone ? '#3b82f6' : isActive ? '#13161f' : '#0c0e13' }}>
                  {isDone ? <CheckCircle2 size={14} color="#fff" /> : <Icon size={13} color={isActive ? '#60a5fa' : '#475569'} />}
                </div>
                <div style={{ fontSize: 10, marginTop: 6, color: isActive ? '#60a5fa' : isDone ? '#94a3b8' : '#475569', whiteSpace: 'nowrap' }}>{st.label}</div>
              </div>
              {i < STEPS.length - 1 && <div style={{ flex: 1, height: 1, margin: '0 8px', marginBottom: 18, background: step > st.id ? '#3b82f6' : '#1a1d26' }} />}
            </React.Fragment>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 4, padding: '10px 14px', marginBottom: 16, fontSize: 12, color: '#fca5a5' }}>
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {STRUCTURE_TYPES.map(st => {
            const c = COLOR_MAP[st.color];
            const isSelected = data.structureType === st.key;
            return (
              <div key={st.key} onClick={() => set('structureType', st.key)} style={{ padding: 18, borderRadius: 6, border: `1px solid ${isSelected ? c.border : '#1a1d26'}`, background: isSelected ? c.bg : '#0c0e13', cursor: 'pointer', transition: 'all 0.15s' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: isSelected ? c.dot : '#2d3347' }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: isSelected ? '#e2e4e9' : '#94a3b8' }}>{st.label}</span>
                  <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 3, background: isSelected ? c.badge : '#13161f', color: isSelected ? c.text : '#475569' }}>{st.sublabel}</span>
                </div>
                <div style={{ fontSize: 11, color: '#475569', lineHeight: 1.6, marginBottom: 10, paddingLeft: 16 }}>{st.description}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, paddingLeft: 16 }}>
                  {[['Risk Model', st.riskModel], ['Objective', st.objective], ['Rule Structure', st.rules]].map(([k, v]) => (
                    <div key={k}>
                      <div style={{ fontSize: 9, color: '#475569', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>{k}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <span style={label}>Portfolio Name</span>
            <Inp value={data.name} onChange={e => set('name', e.target.value)} placeholder={`${selectedStructure.label} — ${data.primaryMarket.toUpperCase()} ${new Date().getFullYear()}`} />
          </div>
          <div>
            <span style={label}>Capital Allocation</span>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              {CAPITAL_PRESETS.map(p => (
                <button key={p} onClick={() => set('balance', String(p))} style={pill(parseFloat(data.balance) === p, '#3b82f6')}>
                  {p >= 1000 ? `$${p/1000}K` : `$${p}`}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Inp type="number" value={data.balance} onChange={e => set('balance', e.target.value)} placeholder="Custom amount" style={{ ...inp, flex: 1 }} />
              <select value={data.currency} onChange={e => set('currency', e.target.value)} style={{ ...inp, width: 80 }}>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
            {data.balance && parseFloat(data.balance) > 0 && (
              <div style={{ fontSize: 11, color: '#475569', marginTop: 6 }}>At 1% risk → max ${(parseFloat(data.balance) * 0.01).toLocaleString()} per trade</div>
            )}
          </div>
          <div style={s2}>
            <div style={{ ...label, marginBottom: 14 }}>Risk Controls</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 14 }}>
              {[['riskPerTrade', 'Risk / Trade %'], ['maxDailyDD', 'Daily Drawdown %'], ['maxTotalDD', 'Total Drawdown %']].map(([k, lbl]) => (
                <div key={k}>
                  <span style={label}>{lbl}</span>
                  <Inp type="number" value={data[k]} onChange={e => set(k, e.target.value)} />
                </div>
              ))}
            </div>
            <span style={label}>Position Size Model</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {[['fixed_lot', 'Fixed Lot'], ['percent_risk', '% Risk-Based'], ['volatility', 'Volatility-Adj.']].map(([k, lbl]) => (
                <button key={k} onClick={() => set('positionSizeModel', k)} style={pill(data.positionSizeModel === k, '#3b82f6')}>{lbl}</button>
              ))}
            </div>
          </div>
          {isProp && (
            <div style={s2}>
              <span style={label}>Evaluation Targets</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <span style={label}>Phase 1 Target %</span>
                  <Inp type="number" value={data.profitTargetPhase1} onChange={e => set('profitTargetPhase1', e.target.value)} />
                </div>
                {data.structureType === '2phase' && (
                  <div>
                    <span style={label}>Phase 2 Target %</span>
                    <Inp type="number" value={data.profitTargetPhase2} onChange={e => set('profitTargetPhase2', e.target.value)} />
                  </div>
                )}
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12, color: '#94a3b8' }}>
                <input type="checkbox" checked={data.trailingDrawdown} onChange={e => set('trailingDrawdown', e.target.checked)} />
                Enable trailing drawdown enforcement
              </label>
            </div>
          )}
        </div>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <span style={label}>Primary Market</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[['forex','Forex'],['indices','Indices'],['commodities','Commodities'],['crypto','Crypto'],['multi_asset','Multi-Asset']].map(([k,lbl]) => (
                <button key={k} onClick={() => set('primaryMarket', k)} style={pill(data.primaryMarket === k, '#3b82f6')}>{lbl}</button>
              ))}
            </div>
          </div>
          <div>
            <span style={label}>Primary Timeframe</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[['scalping','Scalping','< 5m'],['intraday','Intraday','15m–1H'],['swing','Swing','4H–Daily'],['position','Position','Weekly+']].map(([k,lbl,sub]) => (
                <button key={k} onClick={() => set('primaryTimeframe', k)} style={{ ...pill(data.primaryTimeframe === k, '#3b82f6'), display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 16px' }}>
                  <span>{lbl}</span>
                  <span style={{ fontSize: 10, color: '#475569', marginTop: 2 }}>{sub}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <span style={label}>Strategy Framework</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[['supply_demand','Supply & Demand'],['breakout','Breakout'],['mean_reversion','Mean Reversion'],['liquidity','Liquidity-Based'],['trend_following','Trend Following'],['custom','Custom / Hybrid']].map(([k,lbl]) => (
                <button key={k} onClick={() => set('strategyFramework', k)} style={pill(data.strategyFramework === k, '#3b82f6')}>{lbl}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={s2}>
            <span style={label}>Portfolio Summary</span>
            {[
              ['Structure Type',     `${selectedStructure.label} (${selectedStructure.sublabel})`],
              ['Portfolio Name',     data.name || `${selectedStructure.label} — ${data.primaryMarket.toUpperCase()} ${new Date().getFullYear()}`],
              ['Capital Allocation', `${data.currency} ${parseFloat(data.balance || 0).toLocaleString()}`],
              ['Risk / Trade',       `${data.riskPerTrade}%`],
              ['Daily Drawdown Limit', `${data.maxDailyDD}%`],
              ['Total Drawdown Limit', `${data.maxTotalDD}%`],
              ['Position Size Model', { fixed_lot: 'Fixed Lot', percent_risk: '% Risk-Based', volatility: 'Volatility-Adjusted' }[data.positionSizeModel]],
              ['Primary Market',     data.primaryMarket.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase())],
              ['Timeframe',          data.primaryTimeframe.replace(/\b\w/g, c => c.toUpperCase())],
              ['Strategy Framework', data.strategyFramework.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase())],
              ...(isProp ? [['Phase 1 Target', `${data.profitTargetPhase1}%`]] : []),
              ...(isProp && data.structureType === '2phase' ? [['Phase 2 Target', `${data.profitTargetPhase2}%`]] : []),
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid #13161f' }}>
                <span style={{ fontSize: 12, color: '#475569' }}>{k}</span>
                <span style={{ fontSize: 12, color: '#e2e4e9', fontWeight: 500 }}>{v}</span>
              </div>
            ))}
          </div>

          <div style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 4, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <AlertTriangle size={13} color="#f59e0b" />
              <span style={{ fontSize: 10, color: '#f59e0b', letterSpacing: 1, textTransform: 'uppercase', fontWeight: 600 }}>Risk Disclosure</span>
            </div>
            <p style={{ fontSize: 12, color: '#64748b', lineHeight: 1.7, marginBottom: 14 }}>
              Trading financial instruments involves substantial risk of loss and is not suitable for all market participants. Past performance is not indicative of future results. By proceeding, you acknowledge and accept full exposure to drawdown, volatility, and capital loss risk inherent in the structure selected.
            </p>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} style={{ marginTop: 2, accentColor: '#3b82f6' }} />
              <span style={{ fontSize: 12, color: '#94a3b8' }}>I acknowledge the risk disclosure and accept the terms of this account structure.</span>
            </label>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, paddingTop: 20, borderTop: '1px solid #1a1d26' }}>
        <button onClick={back} style={{ fontSize: 13, color: '#475569', background: 'none', border: 'none', cursor: 'pointer', visibility: step === 1 ? 'hidden' : 'visible', fontFamily: 'inherit' }}>← Back</button>
        <div style={{ display: 'flex', gap: 6 }}>
          {STEPS.map(st => <div key={st.id} style={{ height: 3, width: 24, borderRadius: 2, background: step >= st.id ? '#3b82f6' : '#1a1d26' }} />)}
        </div>
        {step < 4 ? (
          <button onClick={next} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 20px', borderRadius: 4, border: '1px solid #1a1d26', background: '#13161f', color: '#e2e4e9', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}>
            Continue <ChevronRight size={14} />
          </button>
        ) : (
          <button onClick={handleSubmit} disabled={!agreed || isSubmitting} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 24px', borderRadius: 4, border: 'none', background: (!agreed || isSubmitting) ? '#1a1d26' : '#2563eb', color: (!agreed || isSubmitting) ? '#475569' : '#fff', cursor: (!agreed || isSubmitting) ? 'not-allowed' : 'pointer', fontSize: 13, fontFamily: 'inherit', fontWeight: 600, transition: 'all 0.15s', opacity: isSubmitting ? 0.8 : 1 }}>
            {isSubmitting && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
            {isSubmitting ? 'Activating...' : 'Activate Account'}
          </button>
        )}
      </div>
    </div>
  );
}

export default CreateAccountForm;