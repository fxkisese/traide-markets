import React from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Flame } from 'lucide-react';

export default function TrendingForYou({ currentUser }) {
  const { data: trendingPosts, isLoading } = useQuery({
    queryKey: ['trending-for-you', currentUser?.email],
    queryFn: async () => {
      // Get user's trading data
      const accounts = await entities.Account.filter({ user_id: currentUser.id });
      const myTrades = await entities.Trade.filter({ 
        account_id: { $in: accounts.map(a => a.id) }
      });
      
      const myAssets = [...new Set(myTrades.map(t => t.symbol).filter(Boolean))];
      const myStrategies = [...new Set(myTrades.map(t => t.setup_type).filter(Boolean))];
      
      // Get all posts
      const allPosts = await entities.SocialPost.list('-created_date', 100);
      
      // Filter and rank posts
      const relevantPosts = allPosts.filter(post => {
        // Check if post mentions user's assets
        const mentionsMyAssets = myAssets.some(asset => 
          post.content?.toLowerCase().includes(asset.toLowerCase())
        );
        
        // Check hashtags
        const hasRelevantHashtags = post.hashtags?.some(tag =>
          myStrategies.some(strat => tag.toLowerCase().includes(strat.toLowerCase()))
        );
        
        // Check trade data
        const hasRelevantTrade = myAssets.includes(post.trade_data?.pair);
        
        return mentionsMyAssets || hasRelevantHashtags || hasRelevantTrade;
      });
      
      // Sort by engagement
      return relevantPosts
        .sort((a, b) => {
          const aScore = (a.likes_count || 0) + (a.comments_count || 0) * 2 + (a.reposts_count || 0) * 3;
          const bScore = (b.likes_count || 0) + (b.comments_count || 0) * 2 + (b.reposts_count || 0) * 3;
          return bScore - aScore;
        })
        .slice(0, 5);
    },
    enabled: !!currentUser,
    staleTime: 2 * 60 * 1000
  });

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-slate-800 rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-400" />
          Trending For You
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {trendingPosts?.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-4">
            No trending posts for your assets yet
          </p>
        ) : (
          trendingPosts?.map((post) => (
            <div
              key={post.id}
              className="p-3 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <p className="text-sm text-white mb-2 line-clamp-2">
                {post.content}
              </p>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <div className="flex gap-3">
                  <span>❤️ {post.likes_count || 0}</span>
                  <span>💬 {post.comments_count || 0}</span>
                  <span>🔁 {post.reposts_count || 0}</span>
                </div>
                {post.trade_data?.pair && (
                  <Badge className="bg-blue-500/20 text-blue-400 text-xs">
                    {post.trade_data.pair}
                  </Badge>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}