import React from 'react';
import { useQuery } from '@tanstack/react-query';
import TraderRecommendations from '../components/discovery/TraderRecommendations';
import TrendingForYou from '../components/discovery/TrendingForYou';
import RoomRecommendations from '../components/discovery/RoomRecommendations';
import { Sparkles } from 'lucide-react';

export default function DiscoveryPage() {
  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => null /* TODO: replace with useAuth() */
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-white mb-2 flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-blue-400" />
          Discover
        </h1>
        <p className="text-slate-400">
          Personalized recommendations based on your trading profile
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TraderRecommendations currentUser={currentUser} />
        <RoomRecommendations currentUser={currentUser} />
      </div>

      <TrendingForYou currentUser={currentUser} />
    </div>
  );
}