import { useState } from 'react';
import { Flag, CheckCircle2, Trash2, Eye, ShieldAlert, Clock, Sparkles } from 'lucide-react';
import { Card, CardHeader, PageHeader, Badge, Button, Tabs, Empty, Stat, Avatar } from '../components/ui';
import { useEntityList, useEntityMutations, useProfiles } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { authorOf } from '../components/social/SocialPostCard';
import { cn, timeAgo } from '../lib/utils';

const REASON = { spam: 'amber', harassment: 'rose', inappropriate: 'rose', misleading: 'purple', other: 'slate' };

export default function Moderation() {
  const { user } = useAuth();
  const { data: reports = [] } = useEntityList('Report');
  const { data: posts = [] } = useEntityList('SocialPost');
  const profiles = useProfiles([...posts.map((p) => p.user_email), ...reports.map((r) => r.reporter_email)]);
  const rm = useEntityMutations('Report', { successMsg: { update: 'Report updated' } });
  const pm = useEntityMutations('SocialPost', { successMsg: { delete: 'Post removed' } });
  const [tab, setTab] = useState('pending');
  const postMap = Object.fromEntries(posts.map((p) => [p.id, p]));
  const list = reports.filter((r) => r.status === tab);
  const flagged = posts.filter((p) => p.ai_labels?.includes('hype-warning'));

  return (
    <div className="space-y-4">
      <PageHeader icon={Flag} eyebrow="Admin" title="Moderation" subtitle="Keep the community trustworthy: review reports and AI flags" tone="rose" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pending" value={reports.filter((r) => r.status === 'pending').length} icon={Clock} tone="amber" />
        <Stat label="Reviewed" value={reports.filter((r) => r.status === 'reviewed').length} icon={Eye} tone="blue" />
        <Stat label="Resolved" value={reports.filter((r) => r.status === 'resolved').length} icon={CheckCircle2} tone="emerald" />
        <Stat label="AI hype flags" value={flagged.length} icon={Sparkles} tone="purple" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={['pending', 'reviewed', 'resolved'].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1), count: reports.filter((r) => r.status === s).length }))} />
      <div className="space-y-3">
        {list.length === 0 && <Card><Empty icon={CheckCircle2} title="Queue clear" body="No reports in this state." /></Card>}
        {list.map((r) => {
          const p = postMap[r.post_id];
          const a = p ? authorOf(p.user_email, user, profiles) : null;
          const reporter = authorOf(r.reporter_email, user, profiles);
          return (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <Badge tone={REASON[r.reason]}>{r.reason}</Badge>
                <span className="text-xs text-slate-500">reported by {reporter.full_name} · {timeAgo(r.created_date)} ago</span>
              </div>
              {r.details && <p className="mt-2 text-xs italic text-slate-400">“{r.details}”</p>}
              {p ? (
                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                  <div className="flex items-center gap-2"><Avatar name={a.full_name} size={24} gradient={a.color} /><span className="text-xs font-semibold text-slate-200">{a.full_name}</span><span className="text-2xs text-slate-500">@{a.username}</span></div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{p.content}</p>
                </div>
              ) : <p className="mt-3 text-xs text-slate-500">Post already removed.</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status === 'pending' && <Button size="sm" variant="subtle" icon={Eye} onClick={() => rm.update.mutate({ id: r.id, data: { status: 'reviewed' } })}>Mark reviewed</Button>}
                {r.status !== 'resolved' && <Button size="sm" variant="success" icon={CheckCircle2} onClick={() => rm.update.mutate({ id: r.id, data: { status: 'resolved' } })}>Dismiss & resolve</Button>}
                {p && <Button size="sm" variant="danger" icon={Trash2} onClick={() => { if (confirm('Remove this post for everyone?')) { pm.remove.mutate(p.id); rm.update.mutate({ id: r.id, data: { status: 'resolved' } }); } }}>Remove post</Button>}
              </div>
            </Card>
          );
        })}
      </div>
      {flagged.length > 0 && (
        <Card>
          <CardHeader label="AI moderation" title="Posts flagged for hype language" icon={Sparkles} iconTone="text-purple-400" />
          <div className="divide-y divide-slate-800/50">{flagged.map((p) => <div key={p.id} className={cn('px-4 py-3 text-xs text-slate-300')}>{p.content}</div>)}</div>
        </Card>
      )}
    </div>
  );
}
