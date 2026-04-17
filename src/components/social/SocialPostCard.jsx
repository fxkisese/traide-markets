import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Heart, MessageCircle, Repeat2, Bookmark, Share2, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import CreatePostModal from './CreatePostModal';

export default function SocialPostCard({ post, currentUser, allUsers }) {
  const [showComments, setShowComments] = useState(false);
  const [showRepost, setShowRepost] = useState(false);
  const queryClient = useQueryClient();

  const author = allUsers?.find(u => u.email === post.user_email);
  const originalPost = post.is_repost ? null : null; // Would fetch if needed

  const { data: isLiked } = useQuery({
    queryKey: ['is-liked', post.id, currentUser?.email],
    queryFn: async () => {
      const likes = await entities.SocialLike.filter({
        user_email: currentUser.email,
        post_id: post.id
      });
      return likes.length > 0;
    },
    enabled: !!currentUser
  });

  const { data: isBookmarked } = useQuery({
    queryKey: ['is-bookmarked', post.id, currentUser?.email],
    queryFn: async () => {
      const bookmarks = await entities.SocialBookmark.filter({
        user_email: currentUser.email,
        post_id: post.id
      });
      return bookmarks.length > 0;
    },
    enabled: !!currentUser
  });

  const likeMutation = useMutation({
    mutationFn: async () => {
      if (isLiked) {
        const likes = await entities.SocialLike.filter({
          user_email: currentUser.email,
          post_id: post.id
        });
        await entities.SocialLike.delete(likes[0].id);
        await entities.SocialPost.update(post.id, {
          likes_count: Math.max(0, (post.likes_count || 0) - 1)
        });
      } else {
        await entities.SocialLike.create({
          user_email: currentUser.email,
          post_id: post.id
        });
        await entities.SocialPost.update(post.id, {
          likes_count: (post.likes_count || 0) + 1
        });
        if (post.user_email !== currentUser.email) {
          await entities.SocialNotification.create({
            user_email: post.user_email,
            type: 'like',
            actor_email: currentUser.email,
            post_id: post.id,
            content: `${currentUser.full_name || currentUser.email} liked your post`
          });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['is-liked'] });
      queryClient.invalidateQueries({ queryKey: ['social-posts'] });
    }
  });

  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      if (isBookmarked) {
        const bookmarks = await entities.SocialBookmark.filter({
          user_email: currentUser.email,
          post_id: post.id
        });
        await entities.SocialBookmark.delete(bookmarks[0].id);
      } else {
        await entities.SocialBookmark.create({
          user_email: currentUser.email,
          post_id: post.id
        });
        toast.success('Bookmarked!');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['is-bookmarked'] });
    }
  });

  const sharePost = () => {
    const url = window.location.origin + `?post=${post.id}`;
    navigator.clipboard.writeText(url);
    toast.success('Link copied!');
  };

  return (
    <>
      <Card className="bg-slate-950 border border-slate-800 p-4 hover:border-slate-700 transition-colors">
        {/* Header */}
        <div className="flex items-start gap-3 mb-3">
          <Avatar className="w-10 h-10">
            <AvatarImage src={author?.avatar_url} />
            <AvatarFallback className="bg-slate-800 text-white">
              {author?.full_name?.charAt(0) || post.user_email.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-white">
                  {author?.full_name || post.user_email.split('@')[0]}
                </span>
                <span className="text-slate-500 text-sm ml-2">
                  {new Date(post.created_date).toLocaleString()}
                </span>
              </div>
              <Button variant="ghost" size="sm" className="text-slate-500">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </div>
            {post.ai_labels?.length > 0 && (
              <div className="flex gap-1 mt-1">
                {post.ai_labels.map((label, idx) => (
                  <Badge
                    key={idx}
                    className={`text-xs ${
                      label.includes('Risk') ? 'bg-rose-500/20 text-rose-400' :
                      label.includes('Rule') ? 'bg-emerald-500/20 text-emerald-400' :
                      label.includes('Emotional') ? 'bg-amber-500/20 text-amber-400' :
                      'bg-blue-500/20 text-blue-400'
                    }`}
                  >
                    {label}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="mb-3">
          <p className="text-white whitespace-pre-wrap">{post.content}</p>
          {post.hashtags?.length > 0 && (
            <div className="flex gap-2 mt-2">
              {post.hashtags.map((tag, idx) => (
                <span key={idx} className="text-blue-400 text-sm">{tag}</span>
              ))}
            </div>
          )}
        </div>

        {/* Trade Data */}
        {post.trade_data && (
          <div className="mb-3 p-3 bg-slate-900 border border-slate-800 rounded-lg">
            <div className="grid grid-cols-2 gap-2 text-sm">
              {post.trade_data.pair && (
                <div>
                  <span className="text-slate-500">Pair:</span>
                  <span className="text-white ml-2 font-semibold">{post.trade_data.pair}</span>
                </div>
              )}
              {post.trade_data.bias && (
                <div>
                  <span className="text-slate-500">Bias:</span>
                  <Badge className={post.trade_data.bias === 'Buy' ? 'bg-emerald-500/20 text-emerald-400 ml-2' : 'bg-rose-500/20 text-rose-400 ml-2'}>
                    {post.trade_data.bias}
                  </Badge>
                </div>
              )}
              {post.trade_data.entry && (
                <div>
                  <span className="text-slate-500">Entry:</span>
                  <span className="text-white ml-2">{post.trade_data.entry}</span>
                </div>
              )}
              {post.trade_data.sl && (
                <div>
                  <span className="text-slate-500">SL:</span>
                  <span className="text-rose-400 ml-2">{post.trade_data.sl}</span>
                </div>
              )}
              {post.trade_data.tp && (
                <div>
                  <span className="text-slate-500">TP:</span>
                  <span className="text-emerald-400 ml-2">{post.trade_data.tp}</span>
                </div>
              )}
              {post.trade_data.rr && (
                <div>
                  <span className="text-slate-500">RR:</span>
                  <span className="text-amber-400 ml-2">{post.trade_data.rr}</span>
                </div>
              )}
            </div>
            {post.trade_data.reason && (
              <div className="mt-2 pt-2 border-t border-slate-800">
                <p className="text-xs text-slate-400">{post.trade_data.reason}</p>
              </div>
            )}
          </div>
        )}

        {/* Images */}
        {post.images?.length > 0 && (
          <div className="mb-3 grid grid-cols-2 gap-2">
            {post.images.map((url, idx) => (
              <img key={idx} src={url} alt="" className="w-full rounded-lg" />
            ))}
          </div>
        )}

        {/* Engagement Bar */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => likeMutation.mutate()}
            className={isLiked ? 'text-rose-500' : 'text-slate-500'}
          >
            <Heart className={`w-4 h-4 mr-1 ${isLiked ? 'fill-current' : ''}`} />
            {post.likes_count || 0}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowComments(!showComments)}
            className="text-slate-500"
          >
            <MessageCircle className="w-4 h-4 mr-1" />
            {post.comments_count || 0}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowRepost(true)}
            className="text-slate-500"
          >
            <Repeat2 className="w-4 h-4 mr-1" />
            {post.reposts_count || 0}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => bookmarkMutation.mutate()}
            className={isBookmarked ? 'text-blue-500' : 'text-slate-500'}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={sharePost}
            className="text-slate-500"
          >
            <Share2 className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {showRepost && (
        <CreatePostModal
          open={showRepost}
          onClose={() => setShowRepost(false)}
          currentUser={currentUser}
          repostPost={post}
        />
      )}
    </>
  );
}