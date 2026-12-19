import { useState } from 'react';
import { Heart, MessageCircle, Repeat2, Bookmark, Flag, BadgeCheck, Eye, Target, ShieldAlert, TrendingUp, Send, Sparkles } from 'lucide-react';
import { Avatar, Badge, Button, Input, Dialog, Select, Textarea } from '../ui';
import { useEntityList, useEntityMutations, useProfiles } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { USER_BY_EMAIL } from '../../api/communityUsers';
import { base44 } from '../../api/base44Client';
import { useToast } from '../ui/toast';
import { cn, timeAgo, fmtKES } from '../../lib/utils';

const TYPE = { trade_idea: ['blue', 'Trade idea'], trade_execution: ['emerald', 'Execution'], trade_review: ['purple', 'Review'], normal: ['slate', 'Post'] };

export function authorOf(email, me, profiles = {}) {
  if (email && email === me?.email) return { full_name: me.full_name, username: me.username, src: me.profile_picture, color: 'from-emerald-500 to-blue-600', verified: false };
  const p = profiles[email?.toLowerCase()];
  if (p) return { full_name: p.full_name, username: p.username, src: p.profile_picture, color: 'from-slate-500 to-slate-700' };
  return USER_BY_EMAIL[email] || { full_name: 'Trader', username: 'trader', color: 'from-slate-500 to-slate-700' };
}

export default function SocialPostCard({ post }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data: likes = [] } = useEntityList('SocialLike');
  const { data: marks = [] } = useEntityList('SocialBookmark');
  const { data: comments = [] } = useEntityList('SocialComment', { filter: { post_id: post.id }, sort: 'created_date' });
  const profiles = useProfiles([post.user_email, ...comments.map((c) => c.user_email)]);
  const a = authorOf(post.user_email, user, profiles);
  const likeM = useEntityMutations('SocialLike');
  const markM = useEntityMutations('SocialBookmark');
  const postM = useEntityMutations('SocialPost');
  const commentM = useEntityMutations('SocialComment');
  const [showComments, setShowComments] = useState(false);
  const [text, setText] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [report, setReport] = useState({ reason: 'spam', details: '' });

  const myLike = likes.find((l) => l.post_id === post.id);
  const myMark = marks.find((m) => m.post_id === post.id);
  const td = post.trade_data;

  const toggleLike = () => {
    if (myLike) { likeM.remove.mutate(myLike.id); postM.update.mutate({ id: post.id, data: { likes_count: Math.max(0, post.likes_count - 1) } }); }
    else { likeM.create.mutate({ user_email: user.email, post_id: post.id }); postM.update.mutate({ id: post.id, data: { likes_count: post.likes_count + 1 } }); }
  };
  const toggleMark = () => {
    if (myMark) markM.remove.mutate(myMark.id);
    else { markM.create.mutate({ user_email: user.email, post_id: post.id }); toast({ title: 'Saved to bookmarks', tone: 'blue' }); }
  };
  const comment = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    commentM.create.mutate({ post_id: post.id, user_email: user.email, content: text.trim(), likes_count: 0 });
    postM.update.mutate({ id: post.id, data: { comments_count: post.comments_count + 1 } });
    setText('');
  };
  const submitReport = async () => {
    await base44.entities.Report.create({ reporter_email: user.email, post_id: post.id, ...report, status: 'pending' });
    setReportOpen(false);
    toast({ title: 'Report submitted', description: 'Our moderators will review it.', tone: 'amber' });
  };
  const content = post.content.split(/(#\w+|\$[A-Z]{2,6})/g).map((p, i) => (p.startsWith('#') || p.startsWith('$') ? <span key={i} className="text-blue-400">{p}</span> : p));

  return (
    <article className="card card-hover p-4">
      <div className="flex gap-3">
        <Avatar name={a.full_name} src={a.src} size={40} gradient={a.color} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="text-[13px] font-semibold text-slate-50">{a.full_name}</span>
            {a.verified && <BadgeCheck className="h-3.5 w-3.5 text-blue-400" />}
            <span className="text-xs text-slate-500">@{a.username} · {timeAgo(post.created_date)}</span>
            <Badge tone={TYPE[post.type]?.[0]} className="ml-auto">{TYPE[post.type]?.[1]}</Badge>
          </div>
          <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-slate-300">{content}</p>

          {td && (
            <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-800 bg-slate-800 sm:grid-cols-4">
              {[['Instrument', td.ticker, TrendingUp], ['Entry', td.entry, Target], [td.exit ? 'Exit' : 'Stop', td.exit ?? td.stop, ShieldAlert], ['Target', td.target ?? '—', Target]].map(([l, v, I]) => (
                <div key={l} className="bg-slate-950/90 px-3 py-2">
                  <p className="label flex items-center gap-1 !text-xxs"><I className="h-2.5 w-2.5" />{l}</p>
                  <p className="num mt-0.5 text-xs font-semibold text-slate-100">{typeof v === 'number' ? fmtKES(v, { dp: v < 10 ? 4 : 2 }) : v}</p>
                </div>
              ))}
            </div>
          )}
          {post.ai_labels?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {post.ai_labels.map((l) => <span key={l} className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-1.5 py-0.5 text-2xs text-purple-300"><Sparkles className="h-2.5 w-2.5" />{l}</span>)}
            </div>
          )}

          <div data-tour="post-actions" className="mt-3 flex items-center gap-1 text-slate-500">
            <button onClick={toggleLike} className={cn('flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition hover:bg-rose-500/10 hover:text-rose-400', myLike && 'text-rose-400')}>
              <Heart className={cn('h-3.5 w-3.5', myLike && 'fill-current')} /><span className="num">{post.likes_count}</span>
            </button>
            <button onClick={() => setShowComments((s) => !s)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition hover:bg-blue-500/10 hover:text-blue-400">
              <MessageCircle className="h-3.5 w-3.5" /><span className="num">{post.comments_count}</span>
            </button>
            <span className="flex items-center gap-1.5 px-2 py-1 text-xs"><Repeat2 className="h-3.5 w-3.5" /><span className="num">{post.reposts_count}</span></span>
            <span className="hidden items-center gap-1.5 px-2 py-1 text-xs sm:flex"><Eye className="h-3.5 w-3.5" /><span className="num">{fmtKES(post.views_count, { compact: true, dp: 0 })}</span></span>
            <button onClick={toggleMark} className={cn('ml-auto rounded-lg p-1.5 transition hover:bg-amber-500/10 hover:text-amber-400', myMark && 'text-amber-400')} aria-label="Bookmark"><Bookmark className={cn('h-3.5 w-3.5', myMark && 'fill-current')} /></button>
            {post.user_email !== user?.email && <button onClick={() => setReportOpen(true)} className="rounded-lg p-1.5 transition hover:bg-slate-800 hover:text-slate-300" aria-label="Report"><Flag className="h-3.5 w-3.5" /></button>}
          </div>

          {showComments && (
            <div className="mt-3 space-y-3 border-t border-slate-800/70 pt-3">
              {comments.map((c) => {
                const ca = authorOf(c.user_email, user, profiles);
                return (
                  <div key={c.id} className="flex gap-2.5">
                    <Avatar name={ca.full_name} src={ca.src} size={26} gradient={ca.color} />
                    <div className="flex-1 rounded-xl bg-slate-900/60 px-3 py-2">
                      <p className="text-xs"><span className="font-semibold text-slate-200">{ca.full_name}</span> {c.is_pinned && <Badge tone="amber" className="ml-1 !py-0">pinned</Badge>}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{c.content}</p>
                    </div>
                  </div>
                );
              })}
              <form onSubmit={comment} className="flex gap-2">
                <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a thoughtful reply…" className="h-8 text-xs" />
                <Button size="icon" variant="primary" type="submit" aria-label="Reply"><Send className="h-3.5 w-3.5" /></Button>
              </form>
            </div>
          )}
        </div>
      </div>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} size="sm" icon={Flag} title="Report post"
        footer={<><Button variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button><Button variant="danger" onClick={submitReport}>Submit report</Button></>}>
        <div className="space-y-3">
          <Select value={report.reason} onChange={(e) => setReport({ ...report, reason: e.target.value })} options={['spam', 'harassment', 'inappropriate', 'misleading', 'other']} />
          <Textarea value={report.details} onChange={(e) => setReport({ ...report, details: e.target.value })} placeholder="Optional details for moderators" />
        </div>
      </Dialog>
    </article>
  );
}
