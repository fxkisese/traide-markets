import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, Flame, Eye } from 'lucide-react';

export default function TrendingSection({ posts, onPostClick }) {
  // Trending = all posts (from all users) sorted by likes (most liked = most trending)
  const trendingPosts = posts
    .filter(p => !p.is_hidden && !p.is_reported)
    .map(post => ({
      ...post,
      engagementScore: 
        (post.likes_count || 0) * 3 + 
        (post.comments_count || 0) * 2 + 
        (post.reposts_count || 0) * 4 +
        (post.views_count || 0) * 0.1
    }))
    .sort((a, b) => b.likes_count - a.likes_count) // Sort by most likes
    .slice(0, 5);

  if (trendingPosts.length === 0) return null;

  return (
    <Card className="bg-slate-900 border-slate-800 sticky top-6">
      <CardHeader className="border-b border-slate-800">
        <CardTitle className="text-white flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-400" />
          Trending Posts
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-3">
        {trendingPosts.map((post, idx) => (
          <div
            key={post.id}
            onClick={() => onPostClick(post.id)}
            className="flex items-start gap-3 p-3 bg-slate-800/50 rounded-lg hover:bg-slate-800 cursor-pointer transition-all"
          >
            <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
              idx === 0 ? 'bg-yellow-500/20 text-yellow-400' :
              idx === 1 ? 'bg-slate-400/20 text-slate-400' :
              idx === 2 ? 'bg-orange-500/20 text-orange-400' :
              'bg-slate-600/20 text-slate-500'
            }`}>
              <span className="text-sm font-bold">{idx + 1}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-200 line-clamp-2 mb-2">{post.content}</p>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  {post.views_count || 0}
                </span>
                <span>{post.likes_count || 0} likes</span>
                <span>{post.comments_count || 0} comments</span>
              </div>
            </div>
            {post.engagementScore > 100 && (
              <Badge variant="default" className="bg-orange-500/20 text-orange-400">
                <TrendingUp className="w-3 h-3 mr-1" />
                Hot
              </Badge>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}