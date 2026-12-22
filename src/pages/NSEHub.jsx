import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Landmark, Brain, MonitorDot, BookOpenText, Briefcase, Zap, GraduationCap, Bot, Users, Plus } from 'lucide-react';
import { Card, CardHeader, PageHeader, Tabs, Button, Badge } from '../components/ui';
import NSEMarketIntelligence from '../components/nse/NSEMarketIntelligence';
import NSEJournal from '../components/nse/NSEJournal';
import NSETerminal from '../components/nse/NSETerminal';
import NSEPortfolioIntelligence from '../components/nse/NSEPortfolioIntelligence';
import NSESignals from '../components/nse/NSESignals';
import NSELearningHub from '../components/nse/NSELearningHub';
import LogZiidiTrade from '../components/nse/LogZiidiTrade';
import ChatInterface from '../components/coach/ChatInterface';
import SocialPostCard from '../components/social/SocialPostCard';
import { useEntityList } from '../lib/hooks';

const TABS = [
  { value: 'intel', label: 'Intelligence', icon: Brain }, { value: 'terminal', label: 'Terminal', icon: MonitorDot },
  { value: 'journal', label: 'Journal', icon: BookOpenText },
  { value: 'portfolio', label: 'Portfolio', icon: Briefcase }, { value: 'signals', label: 'Signals', icon: Zap },
  { value: 'academy', label: 'Academy', icon: GraduationCap }, { value: 'coach', label: 'Coach', icon: Bot }, { value: 'community', label: 'Community', icon: Users },
];

export default function NSEHub() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') || 'intel';
  const tab = raw === 'listings' ? 'terminal' : raw; // the Listings tab became the Terminal board
  const setTab = (t) => setParams({ tab: t }, { replace: true });
  const [logOpen, setLogOpen] = useState(false);
  const { data: posts = [] } = useEntityList('SocialPost');
  useEffect(() => { if (params.get('new')) { setLogOpen(true); params.delete('new'); setParams(params, { replace: true }); } }, [params, setParams]);
  const nsePosts = posts.filter((p) => p.hashtags?.includes('nse') || /\b(SCOM|EQTY|KCB|EABL|BAT|SCBK|ABSA|COOP|KEGN)\b/.test(p.content));

  return (
    <div className="space-y-4">
      <PageHeader icon={Landmark} eyebrow="Kenya · Nairobi Securities Exchange" title="NSE Hub" tone="emerald"
        subtitle="Live terminal, intelligence, journaling, portfolio, signals, education and community for the Kenyan market"
        actions={<><Badge tone="emerald">🇰🇪 KES</Badge><Button data-tour="nse-log" variant="success" icon={Plus} onClick={() => setLogOpen(true)}>Log NSE trade</Button></>} />
      <Tabs data-tour="nse-tabs" value={tab} onChange={setTab} tabs={TABS} />
      <div key={tab} data-tour={`nse-tab-${tab}`} className="animate-fadeUp">
        {tab === 'intel' && <NSEMarketIntelligence />}
        {tab === 'terminal' && <NSETerminal />}
        {tab === 'journal' && <NSEJournal onLog={() => setLogOpen(true)} />}
        {tab === 'portfolio' && <NSEPortfolioIntelligence />}
        {tab === 'signals' && <NSESignals />}
        {tab === 'academy' && <NSELearningHub />}
        {tab === 'coach' && (
          <Card className="flex h-[640px] flex-col overflow-hidden">
            <CardHeader label="NSE specialist" title="Coach AI · Kenya" icon={Bot} iconTone="text-purple-400" actions={<Badge tone="emerald" dot="pulse">online</Badge>} />
            <ChatInterface channel="nse" starter={['Best dividend stocks?', 'Analyse EQTY', 'How do I start on the NSE?', 'What are the fees?', 'How do elections affect the NSE?', 'Is there an NSE index fund?']} className="flex-1" />
          </Card>
        )}
        {tab === 'community' && (
          <div className="mx-auto max-w-2xl space-y-3">{nsePosts.map((p) => <SocialPostCard key={p.id} post={p} />)}</div>
        )}
      </div>
      <LogZiidiTrade open={logOpen} onClose={() => setLogOpen(false)} />
    </div>
  );
}
