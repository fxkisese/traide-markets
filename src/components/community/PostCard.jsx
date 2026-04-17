import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Heart, MessageCircle, Repeat2, Send, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import ReportModal from './ReportModal';

export default function PostCard({ post, currentUser, users, onView, onMuteUser }) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (onView) {
      const timer = setTimeout(() => onView(), 2000);
      return () => clearTimeout(timer);
    }
  }, [onView]);

  const postUser = users?.find(u => u.email === post.user_email);
  const displayName = postUser?.username
    ? `@${postUser.username}`
    : `@${postUser?.full_name?.toLowerCase().replace(/\s/g, '_') || 'trader'}`;

  const { data: likes = [] } = useQuery({
    queryKey: ['likes', post.id],
    queryFn: () => entities.Like.filter({ post_id: post.id }),
    initialData: []
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', post.id],
    queryFn: () => entities.Comment.filter({ post_id: post.id }, '-created_date'),
    initialData: [],
    enabled: showComments
  });

  // Fetch trade to get chart image from journal
  const { data: linkedTrade } = useQuery({
    queryKey: ['trade', post.trade_id],
    queryFn: () => entities.Trade.filter({ id: post.trade_id }),
    enabled: !!post.trade_id,
    select: (data) => data?.[0]
  });

  const hasLiked = likes.some(l => l.user_email === currentUser?.email);
  const isCurrentUser = currentUser?.email === post.user_email;

  // Images to show: explicit post images + journal chart if linked trade has one
  const displayImages = [
    ...(post.images || []),
    ...(linkedTrade?.chart_image_url && !(post.images || []).includes(linkedTrade.chart_image_url)
      ? [linkedTrade.chart_image_url]
      : [])
  ];

  const likeMutation = useMutation({
    mutationFn: async () => {
      if (hasLiked) {
        const like = likes.find(l => l.user_email === currentUser.email);
        await entities.Like.delete(like.id);
        await entities.Post.update(post.id, { likes_count: Math.max(0, (post.likes_count || 0) - 1) });
      } else {
        await entities.Like.create({ user_email: currentUser.email, post_id: post.id });
        await entities.Post.update(post.id, { likes_count: (post.likes_count || 0) + 1 });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['likes', post.id] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    }
  });

  const commentMutation = useMutation({
    mutationFn: async () => {
      await entities.Comment.create({ user_email: currentUser.email, post_id: post.id, content: commentText });
      await entities.Post.update(post.id, { comments_count: (post.comments_count || 0) + 1 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', post.id] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      setCommentText('');
    }
  });

  const repostMutation = useMutation({
    mutationFn: async () => {
      await entities.Post.create({
        user_email: currentUser.email,
        content: `Reposted from ${displayName}`,
        images: post.images,
        trade_id: post.trade_id,
        repost_of: post.id,
        likes_count: 0, comments_count: 0, reposts_count: 0
      });
      await entities.Post.update(post.id, { reposts_count: (post.reposts_count || 0) + 1 });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] })
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const [postComments, postLikes] = await Promise.all([
        entities.Comment.filter({ post_id: post.id }).catch(() => []),
        entities.Like.filter({ post_id: post.id }).catch(() => [])
      ]);
      await Promise.all([
        ...postComments.map(c => entities.Comment.delete(c.id)),
        ...postLikes.map(l => entities.Like.delete(l.id))
      ]).catch(() => {});
      await entities.Post.delete(post.id);
    },
    onSuccess: () => {
      setIsDeleting(false);
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: () => { setIsDeleting(false); queryClient.invalidateQueries({ queryKey: ['posts'] }); }
  });

  return (
    <div className="p-4 border-b border-slate-800/60 hover:bg-slate-900/20 transition-colors">
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {postUser?.profile_picture
            ? <img src={postUser.profile_picture} alt="pfp" className="w-full h-full object-cover rounded-full" />
            : (postUser?.username || postUser?.full_name || 'T')[0].toUpperCase()
          }
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-white text-sm">{displayName}</span>
            <Badge className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 text-xs">📝 Post</Badge>
            {linkedTrade && (
              <Badge className="bg-slate-700 text-slate-300 text-xs border-0">
                {linkedTrade.symbol} {linkedTrade.direction}
              </Badge>
            )}
          </div>
          <span className="text-xs text-slate-500">{format(new Date(post.created_date), 'MMM d, HH:mm')}</span>
        </div>
        {isCurrentUser && (
          <button
            onClick={() => { if (confirm('Delete this post?')) { setIsDeleting(true); deleteMutation.mutate(); } }}
            disabled={isDeleting}
            className="text-slate-600 hover:text-rose-400 transition-colors"
          >
            <Trash2 className={`w-4 h-4 ${isDeleting ? 'animate-pulse text-rose-600' : ''}`} />
          </button>
        )}
      </div>

      {/* Content */}
      <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap mb-3">{post.content}</p>

      {/* Images (including journal chart) */}
      {displayImages.length > 0 && (
        <div className={`grid gap-2 mb-3 ${displayImages.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {displayImages.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt={`Image ${idx + 1}`}
              className="w-full rounded-xl object-cover max-h-72 cursor-pointer hover:opacity-90 transition-opacity border border-slate-700/50"
              onClick={() => window.open(url, '_blank')}
            />
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-4 text-slate-500">
        <button
          onClick={() => likeMutation.mutate()}
          className={`flex items-center gap-1.5 text-sm transition-colors ${hasLiked ? 'text-rose-400' : 'hover:text-slate-300'}`}
        >
          <Heart className={`w-4 h-4 ${hasLiked ? 'fill-current' : ''}`} />
          {post.likes_count > 0 && <span>{post.likes_count}</span>}
        </button>
        <button
          onClick={() => setShowComments(!showComments)}
          className="flex items-center gap-1.5 text-sm hover:text-slate-300 transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          {post.comments_count > 0 && <span>{post.comments_count}</span>}
        </button>
        <button
          onClick={() => repostMutation.mutate()}
          className="flex items-center gap-1.5 text-sm hover:text-slate-300 transition-colors"
        >
          <Repeat2 className="w-4 h-4" />
          {post.reposts_count > 0 && <span>{post.reposts_count}</span>}
        </button>
      </div>

      {/* Comments */}
      {showComments && (
        <div className="mt-3 space-y-2 pl-2 border-l-2 border-slate-800">
          {comments.map(c => {
            const cu = users?.find(u => u.email === c.user_email);
            const cName = cu?.username ? `@${cu.username}` : `@${cu?.full_name?.toLowerCase().replace(/\s/g, '_') || 'trader'}`;
            return (
              <div key={c.id} className="flex gap-2">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center text-white text-xs flex-shrink-0 mt-0.5">
                  {(cu?.username || cu?.full_name || 'T')[0].toUpperCase()}
                </div>
                <div>
                  <span className="text-xs font-semibold text-emerald-400 mr-1">{cName}</span>
                  <span className="text-sm text-slate-300">{c.content}</span>
                </div>
              </div>
            );
          })}
          <div className="flex gap-2 mt-2">
            <Input
              placeholder="Reply..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && commentText && commentMutation.mutate()}
              className="bg-slate-800 border-slate-700 text-white text-sm rounded-full h-8"
            />
            <Button onClick={() => commentMutation.mutate()} disabled={!commentText} size="sm" className="rounded-full h-8 bg-emerald-600 hover:bg-emerald-700">
              <Send className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}

      {showReportModal && (
        <ReportModal post={post} currentUser={currentUser} onClose={() => setShowReportModal(false)}
          onSuccess={() => { setShowReportModal(false); queryClient.invalidateQueries({ queryKey: ['posts'] }); }} />
      )}
    </div>
  );
}