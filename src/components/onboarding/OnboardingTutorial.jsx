import React, { useState } from 'react';
import { X, ChevronRight, ChevronLeft, Check, Activity, Monitor, BookOpen, BarChart2, ShieldCheck, Telescope, MessageCircle, TrendingUp } from 'lucide-react';
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';

const STEPS = [
  {
    id: 'welcome',
    title: 'Welcome to Traide Markets',
    description: 'Your institutional-grade trading operating system. Track performance, analyze markets, improve psychology, and leverage AI coaching—all in one unified platform.',
    icon: Activity,
    action: null,
  },
  {
    id: 'dashboard',
    title: 'Dashboard',
    description: 'Your command center. View portfolio health, open positions, recent activity, and performance metrics at a glance. Customize panels to match your workflow.',
    icon: Activity,
    action: 'Customize your dashboard layout',
    page: 'Home',
  },
  {
    id: 'terminal',
    title: 'Terminal',
    description: 'Multi-market intelligence hub. Monitor forex, commodities, stocks, indices, crypto, and live market news. Scan opportunities across all asset classes.',
    icon: Monitor,
    action: 'Access live market data and movers',
    page: 'Terminal',
  },
  {
    id: 'journal',
    title: 'Journal',
    description: 'Log every trade with precision. Upload chart screenshots for auto-extraction, tag setups, track emotions, and build a complete trading history.',
    icon: BookOpen,
    action: 'Log your first trade or import data',
    page: 'Journal',
  },
  {
    id: 'analytics',
    title: 'Analytics',
    description: 'Deep performance analysis. Win rates, edge validation, session breakdowns, strategy comparisons, and AI-powered insights to identify strengths and weaknesses.',
    icon: BarChart2,
    action: 'Review your performance metrics',
    page: 'Analytics',
  },
  {
    id: 'compliance',
    title: 'Compliance',
    description: 'Risk discipline enforcement. Monitor prop firm rules, daily loss limits, max drawdown, and account health. Stay compliant and avoid breaches.',
    icon: ShieldCheck,
    action: 'Set your risk parameters',
    page: 'Compliance',
  },
  {
    id: 'intelligence',
    title: 'Intelligence Lab',
    description: 'Market research center. Access live market wire, macro narratives, central bank updates, and cross-asset intelligence to stay ahead of moves.',
    icon: Telescope,
    action: 'Explore market intelligence feeds',
    page: 'IntelligenceLab',
  },
  {
    id: 'analyzer',
    title: 'Market Analyzer',
    description: 'Comprehensive instrument analysis. Research stocks, forex, commodities, indices, and crypto with real-time data, trends, and narrative context.',
    icon: TrendingUp,
    action: 'Analyze any market instrument',
    page: 'MarketAnalyzer',
  },
  {
    id: 'coach',
    title: 'Coach AI',
    description: 'Your AI trading advisor. Get personalized feedback, review trade quality, ask strategic questions, and receive actionable coaching based on your data.',
    icon: MessageCircle,
    action: 'Start a coaching conversation',
    page: 'Coach',
  },
  {
    id: 'complete',
    title: "You're Ready",
    description: 'Traide Markets is designed to scale with you—from demo accounts to live funded trading. Start with one module and expand as your workflow evolves.',
    icon: Check,
    action: null,
  },
];

export default function OnboardingTutorial({ onClose, onComplete }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const isFirst = step === 0;
  const isLast = step === STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      onComplete?.();
      onClose?.();
    } else {
      setStep(step + 1);
    }
  };

  const handleSkip = () => {
    onComplete?.();
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-[#080c12] border border-slate-800/60 rounded-sm max-w-2xl w-full mx-4 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800/60">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-semibold text-white">Getting Started</span>
          </div>
          <button onClick={handleSkip} className="text-slate-600 hover:text-slate-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-8 min-h-[280px] flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-sm bg-blue-950/30 border border-blue-800/40 flex items-center justify-center mb-4">
            <Icon className="w-6 h-6 text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-3">{current.title}</h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md mb-4">{current.description}</p>
          {current.action && (
            <div className="flex items-center gap-2 text-[10px] text-blue-400 bg-blue-950/20 border border-blue-800/30 px-3 py-1.5 rounded-sm">
              <Check className="w-3 h-3" />
              <span>{current.action}</span>
            </div>
          )}
        </div>

        {/* Progress */}
        <div className="px-8 pb-3">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i <= step ? 'bg-blue-500' : 'bg-slate-800'}`} />
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-5 border-t border-slate-800/60">
          <button onClick={handleSkip} className="text-[10px] text-slate-600 hover:text-slate-400 transition-colors">
            Skip Tour
          </button>
          <div className="flex items-center gap-2">
            {!isFirst && (
              <button onClick={() => setStep(step - 1)}
                className="flex items-center gap-1 px-3 py-1.5 text-[10px] text-slate-400 hover:text-slate-300 transition-colors">
                <ChevronLeft className="w-3 h-3" />
                Back
              </button>
            )}
            <button onClick={handleNext}
              className="flex items-center gap-1 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[10px] rounded-sm transition-all">
              {isLast ? 'Get Started' : 'Next'}
              <ChevronRight className="w-3 h-3" />
            </button>
            {current.page && !isLast && (
              <Link to={createPageUrl(current.page)} onClick={handleSkip}
                className="flex items-center gap-1 px-3 py-1.5 text-[10px] text-slate-400 hover:text-slate-300 transition-colors">
                Jump to {current.title}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}