import React from 'react';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Users, CheckCircle2 } from 'lucide-react';

export default function TraderRecommendations({ currentUser }) {
  const { data: recommendations, isLoading } = useQuery({
    queryKey: ['trader-recommendations', currentUser?.email],
    queryFn: async () => {
      // Get current user's trades
      const accounts = await entities.Account.filter({ user_id: currentUser.id });
      const accountIds = accounts.map(a => a.id);
      const myTrades = await entities.Trade.filter({ account_id: { $in: accountIds } });
      
      // Get all users and their trades
      const allUsers = await entities.User.list();
      const allTrades = await entities.Trade.list();
      const allAccounts = await entities.Account.list();
      
      // Analyze current user's profile
      const myStrategies = [...new Set(myTrades.map(t => t.setup_type).filter(Boolean))];
      const myAssets = [...new Set(myTrades.map(t => t.symbol).filter(Boolean))];
      const myAssetTypes = [...new Set(myTrades.map(t => t.asset_type).filter(Boolean))];
      
      const myWinRate = myTrades.length > 0 
        ? (myTrades.filter(t => t.win).length / myTrades.length) * 100 
        : 0;

      // Find similar traders using AI
      const prompt = `Analyze trader similarity:

MY PROFILE:
- Strategies: ${myStrategies.join(', ')}
- Assets Traded: ${myAssets.slice(0, 10).join(', ')}
- Asset Types: ${myAssetTypes.join(', ')}
- Win Rate: ${myWinRate.toFixed(1)}%
- Total Trades: ${myTrades.length}

OTHER TRADERS:
${allUsers.filter(u => u.email !== currentUser.email).slice(0, 20).map(user => {
  const userAccounts = allAccounts.filter(a => a.user_id === user.email);
  const userTrades = allTrades.filter(t => userAccounts.some(a => a.id === t.account_id));
  const userStrategies = [...new Set(userTrades.map(t => t.setup_type).filter(Boolean))];
  const userAssets = [...new Set(userTrades.map(t => t.symbol).filter(Boolean))];
  
  return `
  User: ${user.full_name || user.email}
  Email: ${user.email}
  Strategies: ${userStrategies.join(', ') || 'None'}
  Assets: ${userAssets.slice(0, 5).join(', ') || 'None'}
  Trades: ${userTrades.length}
  `;
}).join('\n')}

Find TOP 5 most similar traders based on:
1. Overlapping strategies
2. Similar assets/markets
3. Similar performance levels
4. Active traders (more trades = better)

Return similarity score (0-100) and reason for each.`;

      const aiResult = await InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            recommendations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  email: { type: "string" },
                  similarity_score: { type: "number" },
                  reason: { type: "string" }
                }
              }
            }
          }
        }
      });

      // Enrich with user data
      return aiResult.recommendations.map(rec => ({
        ...rec,
        user: allUsers.find(u => u.email === rec.email),
        trades: allTrades.filter(t => 
          allAccounts.filter(a => a.user_id === rec.email).some(acc => acc.id === t.account_id)
        )
      }));
    },
    enabled: !!currentUser,
    staleTime: 5 * 60 * 1000 // Cache for 5 minutes
  });

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-16 bg-slate-800 rounded" />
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
          <Users className="w-5 h-5 text-blue-400" />
          Suggested Traders
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations?.slice(0, 5).map((rec) => {
          const user = rec.user;
          if (!user) return null;
          
          const winRate = rec.trades.length > 0
            ? (rec.trades.filter(t => t.win).length / rec.trades.length) * 100
            : 0;

          return (
            <div
              key={user.email}
              className="p-3 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-3">
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={user.avatar_url} />
                    <AvatarFallback className="bg-slate-700 text-white">
                      {user.full_name?.charAt(0) || user.email.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-white font-semibold">
                        {user.full_name || user.email.split('@')[0]}
                      </span>
                      {user.verified_trader && (
                        <CheckCircle2 className="w-4 h-4 text-blue-400" />
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {rec.trades.length} trades • {winRate.toFixed(1)}% WR
                    </div>
                  </div>
                </div>
                <Badge className="bg-blue-500/20 text-blue-400">
                  {rec.similarity_score}% match
                </Badge>
              </div>
              <p className="text-xs text-slate-400 mb-2">{rec.reason}</p>
              <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700">
                Follow
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}