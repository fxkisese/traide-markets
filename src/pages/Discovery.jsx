import { Compass, BadgeCheck, UserPlus, UserCheck, Sparkles, MessagesSquare, Users } from 'lucide-react';
import { Card, CardHeader, PageHeader, Avatar, Button, Badge, Progress } from '../components/ui';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { COMMUNITY_USERS } from '../api/communityUsers';
import { cn } from '../lib/utils';

export default function Discovery() {
  const { user } = useAuth();
  const { data: follows = [] } = useEntityList('Follow');
  const { data: rooms = [] } = useEntityList('SocialRoom');
  const { data: posts = [] } = useEntityList('SocialPost');
  const { create, remove } = useEntityMutations('Follow');
  const myMarkets = new Set(user?.primary_markets || []);

  const ranked = COMMUNITY_USERS.map((u) => {
    const overlap = u.markets.filter((m) => myMarkets.has(m)).length;
    const styleMatch = u.style === user?.trading_style ? 1 : 0;
    const score = Math.min(99, 40 + overlap * 20 + styleMatch * 15 + (u.winRate - 50) + (u.verified ? 5 : 0));
    const reasons = [];
    if (overlap) reasons.push(`Trades ${u.markets.filter((m) => myMarkets.has(m)).join(' & ')} like you`);
    if (styleMatch) reasons.push(`Same ${u.style.toLowerCase()} style`);
    if (u.winRate >= 60) reasons.push(`${u.winRate}% verified win rate`);
    if (u.verified) reasons.push('Verified educator');
    return { ...u, score, reasons, posts: posts.filter((p) => p.user_email === u.email).length };
  }).sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-4">
      <PageHeader icon={Compass} eyebrow="Social" title="Discovery" subtitle="Traders and rooms matched to your markets, style and goals" tone="cyan" />
      <Card data-tour="discovery-matching" className="p-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Sparkles className="h-4 w-4 text-purple-400" />
          <span className="text-slate-400">Matching on:</span>
          {[...myMarkets].map((m) => <Badge key={m} tone="blue">{m}</Badge>)}
          <Badge tone="purple">{user?.trading_style}</Badge>
          <Badge tone="slate">{user?.experience}</Badge>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ranked.map((u) => {
          const f = follows.find((x) => x.following_email === u.email);
          return (
            <Card key={u.email} data-tour="discovery-card" hover className="overflow-hidden">
              <div className="h-16 border-b border-slate-800 bg-slate-900" />
              <div className="-mt-8 p-5 pt-0">
                <div className="flex items-end justify-between">
                  <Avatar name={u.full_name} size={60} gradient={u.color} ring className="ring-4 ring-surface" />
                  <Button data-tour="discovery-follow" size="sm" variant={f ? 'secondary' : 'primary'} icon={f ? UserCheck : UserPlus}
                    onClick={() => (f ? remove.mutate(f.id) : create.mutate({ follower_email: user.email, following_email: u.email }))}>{f ? 'Following' : 'Follow'}</Button>
                </div>
                <div className="mt-3 flex items-center gap-1.5"><p className="text-[15px] font-semibold text-slate-50">{u.full_name}</p>{u.verified && <BadgeCheck className="h-4 w-4 text-blue-400" />}</div>
                <p className="text-xs text-slate-500">@{u.username} · {u.style}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">{u.bio}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[['Win rate', `${u.winRate}%`], ['Followers', u.followers.toLocaleString()], ['Posts', u.posts]].map(([l, v]) => <div key={l} className="rounded-lg bg-slate-950/50 py-1.5"><p className="num text-sm font-semibold text-slate-50">{v}</p><p className="label !text-xxs">{l}</p></div>)}
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-2xs"><span className="text-slate-500">Match</span><span className="num text-cyan-300">{u.score}%</span></div>
                  <Progress value={u.score} tone="cyan" />
                </div>
                <ul className="mt-3 space-y-0.5">{u.reasons.slice(0, 3).map((r) => <li key={r} className="text-2xs text-slate-400">✓ {r}</li>)}</ul>
              </div>
            </Card>
          );
        })}
      </div>
      <Card data-tour="discovery-rooms">
        <CardHeader label="Recommended" title="Rooms for you" icon={MessagesSquare} iconTone="text-purple-400" />
        <div className="grid gap-px bg-slate-800/50 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => (
            <div key={r.id} className="bg-surface p-4">
              <p className="text-[13px] font-semibold text-slate-100">{r.name}</p>
              <p className="mt-1 text-xs text-slate-500">{r.description}</p>
              <div className="mt-3 flex items-center justify-between"><span className="num flex items-center gap-1 text-2xs text-slate-500"><Users className="h-3 w-3" />{r.members_count.toLocaleString()}</span><Badge tone="purple">{r.type}</Badge></div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
