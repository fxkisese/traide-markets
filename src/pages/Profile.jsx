import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { useMutation, useQuery } from '@tanstack/react-query';

import TraderIdentityHeader from '../components/profile/TraderIdentityHeader';
import TradingDNA from '../components/profile/TradingDNA';
import PsychologyProfile from '../components/profile/PsychologyProfile';
import StrategyPortfolio from '../components/profile/StrategyPortfolio';
import TraderAchievements from '../components/profile/TraderAchievements';
import CoachSettings from '../components/profile/CoachSettings';
import RiskProfileSettings from '../components/profile/RiskProfileSettings';
import AIPersonalInsight from '../components/profile/AIPersonalInsight';
import AccountControls from '../components/profile/AccountControls';
import ConnectedAccounts from '../components/providers/ConnectedAccounts';

export default function ProfilePage() {
  const { user: currentUser, updateProfile } = useAuth();
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (currentUser) {
      setFormData({
        username: currentUser.full_name || '',
        bio: currentUser._raw?.user_metadata?.bio || '',
        profile_picture: currentUser.avatar_url || '',
        trading_style: currentUser._raw?.user_metadata?.trading_style || '',
        primary_markets: currentUser._raw?.user_metadata?.primary_markets || [],
        experience: currentUser._raw?.user_metadata?.experience || '',
        coach_mode: currentUser._raw?.user_metadata?.coach_mode || 'balanced',
        max_risk_per_trade: currentUser._raw?.user_metadata?.max_risk_per_trade || '',
        max_daily_loss: currentUser._raw?.user_metadata?.max_daily_loss || '',
        max_weekly_loss: currentUser._raw?.user_metadata?.max_weekly_loss || '',
        target_rr: currentUser._raw?.user_metadata?.target_rr || '',
        preferred_duration: currentUser._raw?.user_metadata?.preferred_duration || '',
      });
    }
  }, [currentUser]);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser.id }),
    enabled: !!currentUser,
    initialData: []
  });

  const { data: allTrades = [] } = useQuery({
    queryKey: ['user-trades', currentUser?.email, accounts.map(a => a.id).join(',')],
    queryFn: async () => {
      const trades = await entities.Trade.list('-created_at');
      return trades.filter(t => accounts.some(a => a.id === t.account_id));
    },
    enabled: !!currentUser && accounts.length > 0,
    initialData: []
  });

  const saveMutation = useMutation({
    mutationFn: () => updateProfile(formData),
  });

  if (!currentUser) return null;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Profile</p>
        <h1 className="text-xl font-bold text-white tracking-tight">Trader Dossier</h1>
      </div>

      <TraderIdentityHeader
        currentUser={currentUser}
        trades={allTrades}
        formData={formData}
        setFormData={setFormData}
        onSave={() => saveMutation.mutate()}
        saving={saveMutation.isPending}
      />

      <TradingDNA trades={allTrades} />
      <PsychologyProfile trades={allTrades} />
      <StrategyPortfolio trades={allTrades} />
      <TraderAchievements trades={allTrades} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CoachSettings formData={formData} setFormData={setFormData} />
        <RiskProfileSettings formData={formData} setFormData={setFormData} />
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-sm transition-colors disabled:opacity-50"
        >
          {saveMutation.isPending ? 'Saving…' : 'Save Settings'}
        </button>
      </div>

      <AIPersonalInsight trades={allTrades} />
      <ConnectedAccounts accounts={accounts} />
      <AccountControls currentUser={currentUser} />
      <div className="h-6" />
    </div>
  );
}