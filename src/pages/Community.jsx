import { useMemo, useState } from 'react';
import { Users, PenSquare, Hash, MessagesSquare, Sparkles, TrendingUp, Bookmark, UserCheck, Lightbulb, Image as ImageIcon } from 'lucide-react';
import { Card, CardHeader, PageHeader, Tabs, Button, Dialog, Textarea, Select, Input, Field, Avatar, Badge, Empty } from '../components/ui';
import SocialPostCard from '../components/social/SocialPostCard';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { useToast } from '../components/ui/toast';
import { NSE_STOCKS, GLOBAL_SYMBOLS } from '../components/nse/nseData';
import { cn } from '../lib/utils';

function CreatePostModal({ open, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const { create } = useEntityMutations('SocialPost');
  const [f, setF] = useState({ type: 'normal', content: '', ticker: 'SCOM', direction: 'buy', entry: '', stop: '', target: '' });
  const withTrade = f.type !== 'normal';
  const hype = /guarantee|100%|can't lose|moon|sure win/i.test(f.content);
  const submit = () => {
    const hashtags = (f.content.match(/#\w+/g) || []).map((h) => h.slice(1).toLowerCase());
    const ai_labels = [];
    if (withTrade && f.stop) ai_labels.push('risk-defined');
    if (f.type === 'trade_review') ai_labels.push('educational');
    if (hype) ai_labels.push('hype-warning');
    create.mutate({
      user_email: user.email, content: f.content, type: f.type, hashtags, ai_labels,
      trade_data: withTrade ? { ticker: f.ticker, direction: f.direction, entry: Number(f.entry) || null, stop: Number(f.stop) || null, target: Number(f.target) || null } : null,
      likes_count: 0, reposts_count: 0, comments_count: 0, bookmarks_count: 0, views_count: 1,
    }, { onSuccess: () => { toast({ title: 'Posted to community', tone: 'emerald' }); onClose(); setF({ ...f, content: '', entry: '', stop: '', target: '' }); } });
  };
  return (
    <Dialog open={open} onClose={onClose} icon={PenSquare} title="Share with the community" size="lg"
      footer={<><span className="mr-auto num text-2xs text-slate-500">{f.content.length}/1000</span><Button variant="ghost" onClick={onClose}>Cancel</Button><Button data-tour="post-submit" variant="primary" onClick={submit} disabled={!f.content.trim() || f.content.length > 1000}>Post</Button></>}>
      <div className="space-y-4">
        <Tabs data-tour="post-types" aria-label="Post type" size="sm" value={f.type} onChange={(type) => setF({ ...f, type })} tabs={[{ value: 'normal', label: 'Post' }, { value: 'trade_idea', label: 'Trade idea' }, { value: 'trade_execution', label: 'Execution' }, { value: 'trade_review', label: 'Review' }]} />
        <div className="flex gap-3">
          <Avatar name={user?.full_name} size={36} gradient="from-emerald-500 to-blue-600" />
          <Textarea data-tour="post-text" autoFocus className="min-h-[120px] flex-1" value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} placeholder={f.type === 'trade_idea' ? 'Share your thesis: what you see, why, and where you would be wrong… Use #hashtags' : "What's on your mind? Use #hashtags"} />
        </div>
        {withTrade && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3 sm:grid-cols-5">
            <Field label="Instrument"><Select value={f.ticker} onChange={(e) => setF({ ...f, ticker: e.target.value })} options={[...NSE_STOCKS.map((s) => s.ticker), ...GLOBAL_SYMBOLS.map((g) => g.ticker)]} /></Field>
            <Field label="Side"><Select value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value })} options={['buy', 'sell']} /></Field>
            <Field label="Entry"><Input type="number" step="any" value={f.entry} onChange={(e) => setF({ ...f, entry: e.target.value })} /></Field>
            <Field label="Stop"><Input type="number" step="any" value={f.stop} onChange={(e) => setF({ ...f, stop: e.target.value })} /></Field>
            <Field label="Target"><Input type="number" step="any" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} /></Field>
          </div>
        )}
        {hype && <p className="flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 text-xs text-amber-200"><Sparkles className="h-3.5 w-3.5" />AI moderation: language implying guaranteed returns will be labelled. Consider rephrasing.</p>}
        {withTrade && !f.stop && <p className="flex items-center gap-2 text-xs text-slate-500"><Lightbulb className="h-3.5 w-3.5 text-amber-400" />Ideas with a defined stop get the “risk-defined” label and more reach.</p>}
      </div>
    </Dialog>
  );
}

export default function Community() {
  const { user } = useAuth();
  const [tab, setTab] = useState('foryou');
  const [tag, setTag] = useState(null);
  const [compose, setCompose] = useState(false);
  const { data: posts = [] } = useEntityList('SocialPost');
  const { data: rooms = [] } = useEntityList('SocialRoom', { sort: '-members_count' });
  const { data: follows = [] } = useEntityList('Follow');
  const { data: marks = [] } = useEntityList('SocialBookmark');
  const following = new Set(follows.map((f) => f.following_email));
  const marked = new Set(marks.map((m) => m.post_id));

  const trending = useMemo(() => {
    const c = {};
    posts.forEach((p) => p.hashtags?.forEach((h) => { c[h] = (c[h] || 0) + 1 + p.likes_count / 100; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [posts]);

  const feed = posts.filter((p) => {
    if (tag && !p.hashtags?.includes(tag)) return false;
    if (tab === 'following') return following.has(p.user_email) || p.user_email === user?.email;
    if (tab === 'ideas') return p.type === 'trade_idea' || p.type === 'trade_execution';
    if (tab === 'saved') return marked.has(p.id);
    return true;
  }).sort((a, b) => (tab === 'foryou' ? (b.likes_count + b.comments_count * 3) / (1 + (Date.now() - new Date(b.created_date)) / 36e5) - (a.likes_count + a.comments_count * 3) / (1 + (Date.now() - new Date(a.created_date)) / 36e5) : b.created_date.localeCompare(a.created_date)));

  return (
    <div className="space-y-4">
      <PageHeader icon={Users} eyebrow="Social" title="Community" subtitle="Ideas, executions and reviews from Kenyan and global traders" tone="blue"
        actions={<Button data-tour="community-create" variant="primary" icon={PenSquare} onClick={() => setCompose(true)}>Create post</Button>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs data-tour="community-tabs" value={tab} onChange={setTab} tabs={[{ value: 'foryou', label: 'For you', icon: Sparkles }, { value: 'following', label: 'Following', icon: UserCheck }, { value: 'ideas', label: 'Trade ideas', icon: TrendingUp }, { value: 'saved', label: 'Saved', icon: Bookmark }]} />
            {tag && <Badge tone="blue" className="cursor-pointer" ><button onClick={() => setTag(null)}>#{tag} ✕</button></Badge>}
          </div>
          <button data-tour="community-compose" onClick={() => setCompose(true)} className="card flex w-full items-center gap-3 p-3 text-left transition hover:border-slate-700">
            <Avatar name={user?.full_name} size={36} gradient="from-emerald-500 to-blue-600" />
            <span className="flex-1 text-[13px] text-slate-500">Share a trade idea, execution or lesson…</span>
            <ImageIcon className="h-4 w-4 text-slate-600" />
          </button>
          {feed.length === 0 ? <Card><Empty icon={Users} title="Nothing here yet" body={tab === 'saved' ? 'Bookmark posts to read later.' : 'Follow traders or post something.'} /></Card> : feed.map((p) => <SocialPostCard key={p.id} post={p} />)}
        </div>
        <div className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <Card data-tour="community-trending">
            <CardHeader label="Discover" title="Trending" icon={Hash} iconTone="text-blue-400" />
            <div className="p-2">
              {trending.map(([h, s], i) => (
                <button key={h} onClick={() => setTag(h === tag ? null : h)} className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-800/40', tag === h && 'bg-blue-500/10')}>
                  <span className="num w-4 text-2xs text-slate-600">{i + 1}</span>
                  <div className="flex-1"><p className="text-[13px] font-medium text-slate-200">#{h}</p><p className="num text-2xs text-slate-500">{Math.round(s * 10)} engagement</p></div>
                  {i < 3 && <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />}
                </button>
              ))}
            </div>
          </Card>
          <Card data-tour="community-rooms">
            <CardHeader label="Join the conversation" title="Rooms" icon={MessagesSquare} iconTone="text-purple-400" />
            <div className="divide-y divide-slate-800/50">
              {rooms.map((r) => (
                <div key={r.id} className="px-4 py-3">
                  <div className="flex items-center gap-2"><p className="text-[13px] font-medium text-slate-100">{r.name}</p><Badge tone={{ strategy: 'blue', psychology: 'purple', review: 'emerald', general: 'slate' }[r.type]} className="ml-auto">{r.type}</Badge></div>
                  <p className="mt-0.5 text-2xs text-slate-500">{r.description}</p>
                  <p className="num mt-1 text-2xs text-slate-600">{r.members_count.toLocaleString()} members</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      <CreatePostModal open={compose} onClose={() => setCompose(false)} />
    </div>
  );
}
