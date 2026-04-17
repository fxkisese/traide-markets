import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  TrendingUp, TrendingDown, Target, Award, ThumbsUp, Send, Sparkles, Trash2, AlertTriangle, ShieldAlert, ShieldCheck
} from 'lucide-react';
import { format } from 'date-fns';

const RISK_CONFIG = {
  low: { label: 'Low Risk', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', icon: ShieldCheck },
  medium: { label: 'Medium Risk', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', icon: AlertTriangle },
  high: { label: 'High Risk', color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/30', icon: ShieldAlert }
};

export default function SignalCard({ post, trade, onViewAnalytics, users, currentUser }) {
  const [commentText, setCommentText] = useState('');
  const [showComments, setShowComments] = useState(false);
  const queryClient = useQueryClient();

  const { data: ratings = [] } = useQuery({
    queryKey: ['ratings', post.id],
    queryFn: () => entities.SignalRating.filter({ post_id: post.id }),
    initialData: []
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', post.id],
    queryFn: () => entities.Comment.filter({ post_id: post.id }, '-created_date'),
    initialData: [],
    enabled: showComments
  });

  const handleRating = (type) => {
    const existing = ratings.find(r => r.user_email === currentUser?.email && r.rating_type === type);
    if (existing) {
      entities.SignalRating.delete(existing.id).then(() => queryClient.invalidateQueries({ queryKey: ['ratings', post.id] }));
    } else {
      entities.SignalRating.create({ post_id: post.id, user_email: currentUser.email, rating_type: type })
        .then(() => queryClient.invalidateQueries({ queryKey: ['ratings', post.id] }));
    }
  };

  const commentMutation = useMutation({
    mutationFn: () => entities.Comment.create({ post_id: post.id, user_email: currentUser.email, content: commentText }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['comments', post.id] }); setCommentText(''); }
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const [postComments, postRatings] = await Promise.all([
        entities.Comment.filter({ post_id: post.id }),
        entities.SignalRating.filter({ post_id: post.id })
      ]);
      await Promise.all([
        ...postComments.map(c => entities.Comment.delete(c.id)),
        ...postRatings.map(r => entities.SignalRating.delete(r.id))
      ]);
      await entities.Post.delete(post.id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] })
  });

  const postUser = users?.find(u => u.email === post.user_email);
  const isCurrentUser = currentUser?.email === post.user_email;
  const risk = RISK_CONFIG[post.risk_level] || RISK_CONFIG.medium;
  const RiskIcon = risk.icon;

  const chartImage = post.images?.[0];

  if (!trade) return null;

  const ratingTypes = [
    { key: 'accurate', label: 'Accurate', icon: Target },
    { key: 'helpful', label: 'Helpful', icon: ThumbsUp },
    { key: 'insightful', label: 'Insightful', icon: Award }
  ];

  return (
    <div className="p-4 border-b border-slate-800/60">
      {/* Header: author + signal badge */}
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {(postUser?.username || postUser?.full_name || 'T')[0].toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-white text-sm">
              @{postUser?.username || postUser?.full_name?.toLowerCase().replace(/\s/g, '_') || 'trader'}
            </span>
            <Badge className="bg-blue-500/20 text-blue-400 border border-blue-500/30 text-xs">
              📊 Signal
            </Badge>
            <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${risk.bg} ${risk.color}`}>
              <RiskIcon className="w-3 h-3" />
              {risk.label}
            </span>
          </div>
          <span className="text-xs text-slate-500">{format(new Date(post.created_date), 'MMM d, HH:mm')}</span>
        </div>
        {isCurrentUser && (
          <button
            onClick={() => { if (confirm('Delete this signal?')) deleteMutation.mutate(); }}
            className="text-slate-600 hover:text-rose-400 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Signal Card Body */}
      <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl overflow-hidden">
        {/* Chart Image */}
        {chartImage && (
          <div className="relative">
            <img
              src={chartImage}
              alt="Setup Chart"
              className="w-full max-h-64 object-cover cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => window.open(chartImage, '_blank')}
            />
            <div className="absolute top-2 left-2">
              <Badge className="bg-black/60 text-white text-xs border-0 backdrop-blur-sm">
                📈 Setup Chart
              </Badge>
            </div>
          </div>
        )}

        {/* Signal Data */}
        <div className="p-4">
          {/* Symbol + Direction + P&L */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${trade.direction === 'Long' ? 'bg-emerald-500/20' : 'bg-rose-500/20'}`}>
                {trade.direction === 'Long'
                  ? <TrendingUp className="w-5 h-5 text-emerald-400" />
                  : <TrendingDown className="w-5 h-5 text-rose-400" />}
              </div>
              <div>
                <div className="text-xl font-bold text-white">{trade.symbol}</div>
                <div className="text-xs text-slate-400 capitalize">{trade.asset_type} · {trade.direction}</div>
              </div>
            </div>
            <div className="text-right">
              <div className={`text-xl font-bold ${trade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {trade.pnl >= 0 ? '+' : ''}${trade.pnl?.toFixed(2)}
              </div>
              <Badge className={trade.win ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border-rose-500/30'}>
                {trade.win ? '✓ Win' : '✗ Loss'}
              </Badge>
            </div>
          </div>

          {/* Key Signal Fields Grid */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="bg-slate-900/60 rounded-lg p-2.5">
              <div className="text-xs text-slate-500 mb-0.5">Entry</div>
              <div className="text-sm font-bold text-white">{trade.entry_price}</div>
            </div>
            <div className="bg-emerald-500/10 rounded-lg p-2.5">
              <div className="text-xs text-emerald-500 mb-0.5">Take Profit</div>
              <div className="text-sm font-bold text-emerald-400">{trade.take_profit || '—'}</div>
            </div>
            <div className="bg-rose-500/10 rounded-lg p-2.5">
              <div className="text-xs text-rose-500 mb-0.5">Stop Loss</div>
              <div className="text-sm font-bold text-rose-400">{trade.stop_loss || '—'}</div>
            </div>
          </div>

          {/* Extra details row */}
          <div className="flex flex-wrap gap-2 mb-3">
            {trade.trade_type && (
              <span className="text-xs bg-slate-700 text-slate-300 px-2.5 py-1 rounded-full">
                {trade.trade_type}
              </span>
            )}
            {trade.timeframe && (
              <span className="text-xs bg-slate-700 text-slate-300 px-2.5 py-1 rounded-full">
                {trade.timeframe}
              </span>
            )}
            {trade.session && (
              <span className="text-xs bg-slate-700 text-slate-300 px-2.5 py-1 rounded-full">
                {trade.session}
              </span>
            )}
            {trade.rr_ratio > 0 && (
              <span className="text-xs bg-purple-500/20 text-purple-300 px-2.5 py-1 rounded-full">
                R:R {trade.rr_ratio}
              </span>
            )}
            {trade.setup_type && (
              <span className="text-xs bg-blue-500/20 text-blue-300 px-2.5 py-1 rounded-full">
                {trade.setup_type}
              </span>
            )}
          </div>

          {/* Analysis */}
          {(post.content || trade.notes || trade.reason_for_entry) && (
            <div className="p-3 bg-black/20 rounded-lg border border-white/5">
              <div className="text-xs font-semibold text-blue-300 mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Analysis
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                {post.content || trade.reason_for_entry || trade.notes}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Ratings */}
      <div className="flex items-center gap-2 mt-3 flex-wrap">
        {ratingTypes.map(({ key, label, icon: Icon }) => {
          const count = ratings.filter(r => r.rating_type === key).length;
          const hasRated = ratings.some(r => r.rating_type === key && r.user_email === currentUser?.email);
          return (
            <button
              key={key}
              onClick={() => handleRating(key)}
              disabled={!currentUser}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-all ${
                hasRated ? 'bg-blue-500/20 text-blue-400 border border-blue-500/50' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3 h-3" />
              {label} {count > 0 && <span className="font-bold">{count}</span>}
            </button>
          );
        })}
        <button
          onClick={() => setShowComments(!showComments)}
          className="text-xs text-slate-500 hover:text-slate-300 ml-auto transition-colors"
        >
          {comments.length > 0 ? `${comments.length} comments` : 'Comment'}
        </button>
      </div>

      {/* Comments */}
      {showComments && (
        <div className="mt-3 space-y-2 pl-2 border-l-2 border-slate-800">
          {comments.map(c => {
            const cu = users?.find(u => u.email === c.user_email);
            return (
              <div key={c.id} className="flex gap-2">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center text-white text-xs flex-shrink-0 mt-0.5">
                  {(cu?.username || cu?.full_name || 'T')[0].toUpperCase()}
                </div>
                <div>
                  <span className="text-xs font-semibold text-blue-400 mr-1">
                    @{cu?.username || cu?.full_name?.toLowerCase().replace(/\s/g, '_') || 'trader'}
                  </span>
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
            <Button onClick={() => commentMutation.mutate()} disabled={!commentText} size="sm" className="rounded-full h-8 bg-blue-600 hover:bg-blue-700">
              <Send className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}