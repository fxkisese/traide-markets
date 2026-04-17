import React from 'react';
import { entities } from '@/api/entities';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, Users } from 'lucide-react';

export default function RoomRecommendations({ currentUser }) {
  const { data: rooms, isLoading } = useQuery({
    queryKey: ['room-recommendations', currentUser?.email],
    queryFn: async () => {
      // Get user's trading profile
      const accounts = await entities.Account.filter({ user_id: currentUser.id });
      const myTrades = await entities.Trade.list();
      
      const userTrades = myTrades.filter(t => 
        accounts.some(a => a.id === t.account_id)
      );
      
      const myStrategies = [...new Set(userTrades.map(t => t.setup_type).filter(Boolean))];
      const myAssetTypes = [...new Set(userTrades.map(t => t.asset_type).filter(Boolean))];
      
      // Get or create recommended rooms
      let allRooms = await entities.SocialRoom.list();
      
      // Create default rooms if they don't exist
      const defaultRooms = [
        { name: 'Beginners Trading Room', type: 'general', description: 'New to trading? Start here. Learn the basics and get support' },
        { name: 'Supply & Demand Traders', type: 'strategy', description: 'Discuss S&D zones and setups' },
        { name: 'Forex Scalpers', type: 'strategy', description: 'Quick trades, quick profits' },
        { name: 'Trading Psychology', type: 'psychology', description: 'Mindset and discipline' },
        { name: 'Weekly Trade Review', type: 'review', description: 'Share and analyze weekly performance' },
        { name: 'Crypto Traders Hub', type: 'general', description: 'All things crypto trading' },
        { name: 'Indices & Futures', type: 'strategy', description: 'NQ, ES, and index trading' }
      ];
      
      for (const room of defaultRooms) {
        const exists = allRooms.some(r => r.name === room.name);
        if (!exists && allRooms.length < 10) {
          await entities.SocialRoom.create({
            ...room,
            creator_email: 'system@trading.app',
            members_count: Math.floor(Math.random() * 50) + 10
          });
        }
      }
      
      allRooms = await entities.SocialRoom.list();
      
      // Rank rooms by relevance
      return allRooms.map(room => {
        let relevanceScore = 0;
        
        // Match by strategy keywords
        myStrategies.forEach(strat => {
          if (room.name.toLowerCase().includes(strat.toLowerCase())) {
            relevanceScore += 30;
          }
        });
        
        // Match by asset type
        myAssetTypes.forEach(type => {
          if (room.name.toLowerCase().includes(type.toLowerCase())) {
            relevanceScore += 25;
          }
        });
        
        // Psychology is always relevant
        if (room.type === 'psychology') relevanceScore += 15;
        
        // Review rooms are always useful
        if (room.type === 'review') relevanceScore += 10;
        
        // Beginners room for new traders
        if (room.name.toLowerCase().includes('beginner') && userTrades.length < 10) {
          relevanceScore += 40;
        }
        
        return { ...room, relevanceScore };
      }).sort((a, b) => b.relevanceScore - a.relevanceScore);
    },
    enabled: !!currentUser
  });

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            {[1, 2].map(i => (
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
          <MessageSquare className="w-5 h-5 text-purple-400" />
          Recommended Study Rooms
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rooms?.slice(0, 4).map((room) => (
          <div
            key={room.id}
            className="p-3 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <h4 className="text-white font-semibold text-sm">{room.name}</h4>
                <p className="text-xs text-slate-400 mt-1">{room.description}</p>
              </div>
              <Badge className={
                room.type === 'strategy' ? 'bg-blue-500/20 text-blue-400' :
                room.type === 'psychology' ? 'bg-purple-500/20 text-purple-400' :
                room.type === 'review' ? 'bg-emerald-500/20 text-emerald-400' :
                'bg-slate-500/20 text-slate-400'
              }>
                {room.type}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <Users className="w-3 h-3" />
                {room.members_count || 0} members
              </div>
              <Button size="sm" variant="outline" className="border-slate-700 text-xs">
                Join
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}