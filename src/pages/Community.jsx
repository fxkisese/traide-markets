import React, { useState, useRef } from 'react';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, SlidersHorizontal, X, VolumeX, EyeOff } from 'lucide-react';
import CreatePostModal from '../components/community/CreatePostModal';
import PostCard from '../components/community/PostCard';
import TrendingSection from '../components/community/TrendingSection';
import SignalCard from '../components/community/SignalCard';
import StoryCard from '../components/community/StoryCard';
import AIInsights from '../components/community/AIInsights';
import TraderRecommendations from '../components/discovery/TraderRecommendations';
// This will be removed, but keeping import for now if not explicitly removed by the outline
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function CommunityPage() {
  const [showCreatePost, setShowCreatePost] = useState(false);
  /** @type {[any, (v: any) => void]} */
  const [currentUser, setCurrentUser] = useState(null);
  const [feedFilter, setFeedFilter] = useState('for-you'); // Changed from 'all' to 'for-you'
  const queryClient = useQueryClient();
  const postRefs = useRef({});
  const navigate = useNavigate();
  /** @type {[any, (v: any) => void]} */
  const [userPreferences, setUserPreferences] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    assetTypes: [],
    strategies: [],
    sentiment: null,
    sortBy: 'relevance'
  });
  const [showMuteModal, setShowMuteModal] = useState(false);
  const [muteInput, setMuteInput] = useState('');

  // Fetch current user and preferences
  // User is available from useAuth() hook - no useEffect needed

  // Fetch all posts (for community feed and trending)
  const { data: posts = [] } = useQuery({
    queryKey: ['posts'],
    queryFn: () => entities.Post.list('-created_date', 100),
    enabled: !!currentUser,
    initialData: []
  });
  
  // Fetch follows for personalized feed
  const { data: follows = [] } = useQuery({
    queryKey: ['follows', currentUser?.email],
    queryFn: () => entities.Follow.filter({ follower_email: currentUser.email }),
    enabled: !!currentUser,
    initialData: []
  });
  
  // Fetch likes for engagement tracking
  const { data: likes = [] } = useQuery({
    queryKey: ['likes', currentUser?.email],
    queryFn: () => entities.Like.filter({ user_email: currentUser.email }),
    enabled: !!currentUser,
    initialData: []
  });
  
  // Fetch comments for engagement tracking
  const { data: userComments = [] } = useQuery({
    queryKey: ['user-comments', currentUser?.email],
    queryFn: () => entities.Comment.filter({ user_email: currentUser.email }),
    enabled: !!currentUser,
    initialData: []
  });
  
  // Fetch muted users
  const { data: mutedUsers = [] } = useQuery({
    queryKey: ['muted-users', currentUser?.email],
    queryFn: () => entities.MutedUser.filter({ user_email: currentUser.email }),
    enabled: !!currentUser,
    initialData: []
  });
  
  // Fetch muted topics
  const { data: mutedTopics = [] } = useQuery({
    queryKey: ['muted-topics', currentUser?.email],
    queryFn: () => entities.MutedTopic.filter({ user_email: currentUser.email }),
    enabled: !!currentUser,
    initialData: []
  });
  
  // Mute user mutation
  const muteUserMutation = useMutation({
    mutationFn: (mutedEmail) => entities.MutedUser.create({
      user_email: currentUser.email,
      muted_user_email: mutedEmail
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['muted-users'] });
    }
  });
  
  // Unmute user mutation
  const unmuteUserMutation = useMutation({
    mutationFn: (muteId) => entities.MutedUser.delete(muteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['muted-users'] });
    }
  });
  
  // Mute topic mutation
  const muteTopicMutation = useMutation({
    mutationFn: (topic) => entities.MutedTopic.create({
      user_email: currentUser.email,
      topic: topic.toLowerCase()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['muted-topics'] });
      setMuteInput('');
    }
  });
  
  // Unmute topic mutation
  const unmuteTopicMutation = useMutation({
    mutationFn: (muteId) => entities.MutedTopic.delete(muteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['muted-topics'] });
    }
  });

  // Fetch ALL users so we can display names/avatars for anyone's post
  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => entities.User.list(),
    enabled: !!currentUser,
    initialData: []
  });

  // Fetch ALL trades so signals from any user can be resolved
  const { data: allTrades = [] } = useQuery({
    queryKey: ['all-trades'],
    queryFn: () => entities.Trade.list('-created_date', 500),
    enabled: !!currentUser,
    initialData: []
  });

  // Fetch market intelligence for story card
  const { data: marketData, isLoading: marketLoading } = useQuery({
    queryKey: ['market-intel-story'],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `Provide concise real-time market intelligence:
        
1. FLASH ALERTS (top 2 breaking events):
   - ticker, headline, price_change_percent, probability_score

2. SENTIMENT SNAPSHOT:
   - market_mood (extreme_fear/fear/neutral/greed/extreme_greed), vix_level,
   - bullish_percent, bearish_percent, neutral_percent,
   - trending_assets (top 5)

3. PREDICTIVE INSIGHTS (top 2 AI predictions):
   - asset, direction (bullish/bearish), confidence_score (0-100)

Use REAL current data with specific numbers.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            flash_alerts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  ticker: { type: "string" },
                  headline: { type: "string" },
                  price_change_percent: { type: "number" },
                  probability_score: { type: "number" }
                }
              }
            },
            sentiment: {
              type: "object",
              properties: {
                market_mood: { type: "string" },
                vix_level: { type: "number" },
                bullish_percent: { type: "number" },
                bearish_percent: { type: "number" },
                neutral_percent: { type: "number" },
                trending_assets: { type: "array", items: { type: "string" } }
              }
            },
            predictive_insights: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  asset: { type: "string" },
                  direction: { type: "string" },
                  confidence_score: { type: "number" }
                }
              }
            }
          }
        }
      });
      return result;
    },
    staleTime: 1000 * 60 * 2,
    refetchInterval: 1000 * 60 * 2
  });

  // Track post views with error handling
  const trackView = async (postId) => {
    const post = posts.find(p => p.id === postId);
    if (!post) return; // Post was deleted
    try {
      await entities.Post.update(postId, {
        views_count: (post.views_count || 0) + 1
      });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    } catch (error) {
      // Post was deleted, invalidate cache
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    }
  };

  // Filter posts by type and visibility
  let visiblePosts = posts.filter(p => !p.is_hidden);
  
  // Apply mute filters
  visiblePosts = visiblePosts.filter(post => {
    // Filter muted users
    const isMutedUser = mutedUsers.some(m => m.muted_user_email === post.user_email);
    if (isMutedUser) return false;
    
    // Filter muted topics
    const postText = (post.content || '').toLowerCase();
    const hasMutedTopic = mutedTopics.some(m => postText.includes(m.topic.toLowerCase()));
    if (hasMutedTopic) return false;
    
    return true;
  });
  
  const signalPosts = visiblePosts.filter(p => p.trade_id);
  const discussionPosts = visiblePosts.filter(p => !p.trade_id);
  
  // Calculate trending topics from recent posts
  const getTrendingTopics = () => {
    const recentPosts = visiblePosts.filter(p => {
      const ageInHours = (Date.now() - new Date(p.created_date)) / (1000 * 60 * 60);
      return ageInHours < 24;
    });
    
    const symbolCounts = {};
    recentPosts.forEach(p => {
      const trade = p.trade_id ? allTrades.find(t => t.id === p.trade_id) : null;
      if (trade?.symbol) {
        symbolCounts[trade.symbol] = (symbolCounts[trade.symbol] || 0) + 1;
      }
      // Extract hashtags and symbols from text
      const matches = (p.content || '').match(/#\w+|\$[A-Z]+/g) || [];
      matches.forEach(m => {
        symbolCounts[m] = (symbolCounts[m] || 0) + 1;
      });
    });
    
    return Object.entries(symbolCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([topic]) => topic.toLowerCase());
  };
  
  const trendingTopics = getTrendingTopics();
  
  // Enhanced "For You" algorithm
  const getPersonalizedScore = (post) => {
    if (!userPreferences) return 0;
    let score = 0;
    const postText = (post.content || '').toLowerCase();
    const trade = post.trade_id ? allTrades.find(t => t.id === post.trade_id) : null;
    
    // 1. BASE ENGAGEMENT METRICS (30% weight)
    const engagementScore = (
      (post.likes_count || 0) * 2 +
      (post.comments_count || 0) * 3 +
      (post.reposts_count || 0) * 2.5 +
      (post.views_count || 0) * 0.1
    );
    score += engagementScore * 0.3;
    
    // 2. USER INTERACTION HISTORY (25% weight)
    const userLikedPost = likes.some(l => l.post_id === post.id);
    const userCommentedOnPost = userComments.some(c => c.post_id === post.id);
    if (userLikedPost) score += 100;
    if (userCommentedOnPost) score += 150;
    
    // Check if user interacts with posts from this author
    const authorPosts = visiblePosts.filter(p => p.user_email === post.user_email);
    const userInteractionWithAuthor = authorPosts.filter(p => 
      likes.some(l => l.post_id === p.id) || userComments.some(c => c.post_id === p.id)
    ).length;
    score += userInteractionWithAuthor * 15;
    
    // 3. FOLLOWING & SOCIAL GRAPH (20% weight)
    const isFollowing = follows.some(f => f.following_email === post.user_email);
    if (isFollowing) score += 80;
    
    // Boost posts from traders similar to those you follow
    if (!isFollowing && follows.length > 0) {
      const followedTrades = allTrades.filter(t => 
        follows.some(f => {
          const followedAccounts = allTrades.filter(at => at.user_id === f.following_email);
          return followedAccounts.some(a => a.id === t.account_id);
        })
      );
      
      if (trade) {
        const hasSharedAsset = followedTrades.some(t => t.asset_type === trade.asset_type);
        const hasSharedSetup = followedTrades.some(t => t.setup_type === trade.setup_type);
        if (hasSharedAsset) score += 25;
        if (hasSharedSetup) score += 30;
      }
    }
    
    // 4. CONTENT RELEVANCE (25% weight)
    if (trade) {
      if (userPreferences.preferredAssets.includes(trade.asset_type)) score += 50;
      if (userPreferences.preferredSetups.includes(trade.setup_type)) score += 45;
      if (userPreferences.preferredSymbols.includes(trade.symbol)) score += 60;
      
      // Sentiment alignment
      const userWinRate = userPreferences.winRate;
      if (trade.win && userWinRate > 50) score += 20;
      if (!trade.win && userWinRate <= 50) score += 15; // Learn from losses
    }
    
    // Text-based relevance
    userPreferences.preferredSymbols.forEach(symbol => {
      if (symbol && postText.includes(symbol.toLowerCase())) score += 30;
    });
    userPreferences.preferredSetups.forEach(setup => {
      if (setup && postText.includes(setup.toLowerCase())) score += 25;
    });
    
    // 5. TRENDING TOPICS (15% weight)
    const matchedTrendingTopics = trendingTopics.filter(topic => {
      const topicMatch = postText.includes(topic) || 
                         (trade?.symbol && trade.symbol.toLowerCase().includes(topic));
      return topicMatch;
    });
    score += matchedTrendingTopics.length * 35;
    
    // 6. RECENCY & FRESHNESS (10% weight)
    const ageInHours = (Date.now() - new Date(post.created_date)) / (1000 * 60 * 60);
    if (ageInHours < 1) score += 40;
    else if (ageInHours < 6) score += 25;
    else if (ageInHours < 24) score += 15;
    else if (ageInHours > 72) score -= 20;
    
    // 7. QUALITY SIGNALS
    const hasImage = post.images && post.images.length > 0;
    const hasGoodEngagementRatio = (post.likes_count + post.comments_count) > post.views_count * 0.1;
    if (hasImage) score += 10;
    if (hasGoodEngagementRatio) score += 15;
    
    // 8. EXPERIENCE LEVEL MATCHING
    if (userPreferences.experience === 'beginner') {
      if (postText.includes('beginner') || postText.includes('basics')) score += 40;
      if (postText.includes('advanced') || postText.includes('expert')) score -= 20;
    } else if (userPreferences.experience === 'advanced') {
      if (postText.includes('advanced') || postText.includes('strategy')) score += 35;
    }
    
    // 9. DIVERSITY PENALTY (prevent echo chamber)
    // Slightly reduce score for very similar consecutive posts
    const authorRecentPosts = visiblePosts.filter(p => 
      p.user_email === post.user_email &&
      (Date.now() - new Date(p.created_date)) / (1000 * 60 * 60) < 24
    );
    if (authorRecentPosts.length > 3) score -= 10;
    
    return Math.max(0, score);
  };
  
  // Apply advanced filters
  let advancedFilteredPosts = [...visiblePosts];
  
  // Filter by asset type
  if (filters.assetTypes.length > 0) {
    advancedFilteredPosts = advancedFilteredPosts.filter(post => {
      const trade = post.trade_id ? allTrades.find(t => t.id === post.trade_id) : null;
      return trade && filters.assetTypes.includes(trade.asset_type);
    });
  }
  
  // Filter by strategy
  if (filters.strategies.length > 0) {
    advancedFilteredPosts = advancedFilteredPosts.filter(post => {
      const trade = post.trade_id ? allTrades.find(t => t.id === post.trade_id) : null;
      return trade && filters.strategies.includes(trade.setup_type);
    });
  }
  
  // Filter by sentiment
  if (filters.sentiment) {
    advancedFilteredPosts = advancedFilteredPosts.filter(post => {
      const trade = post.trade_id ? allTrades.find(t => t.id === post.trade_id) : null;
      if (!trade) return false;
      if (filters.sentiment === 'bullish') return trade.direction === 'Long';
      if (filters.sentiment === 'bearish') return trade.direction === 'Short';
      return true;
    });
  }
  
  const personalizedPosts = [...advancedFilteredPosts]
    .map(post => ({ ...post, personalizedScore: getPersonalizedScore(post) }))
    .sort((a, b) => {
      if (filters.sortBy === 'engagement') {
        const engagementA = (a.likes_count || 0) + (a.comments_count || 0) * 2 + (a.reposts_count || 0);
        const engagementB = (b.likes_count || 0) + (b.comments_count || 0) * 2 + (b.reposts_count || 0);
        return engagementB - engagementA;
      }
      if (filters.sortBy === 'recent') {
        return new Date(b.created_date) - new Date(a.created_date);
      }
      return b.personalizedScore - a.personalizedScore;
    });

  const filteredPosts = feedFilter === 'for-you' ? personalizedPosts :
                        feedFilter === 'following' ? advancedFilteredPosts.filter(p => follows.some(f => f.following_email === p.user_email)) :
                        feedFilter === 'signals' ? advancedFilteredPosts.filter(p => p.trade_id) : 
                        feedFilter === 'discussions' ? advancedFilteredPosts.filter(p => !p.trade_id) : 
                        advancedFilteredPosts;
  
  // Get all unique asset types and strategies from trades
  const allAssetTypes = [...new Set(allTrades.map(t => t.asset_type).filter(Boolean))];
  const allStrategies = [...new Set(allTrades.map(t => t.setup_type).filter(Boolean))];

  const scrollToPost = (postId) => {
    postRefs.current[postId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleViewAnalytics = (trade) => {
    localStorage.setItem('selectedAccountId', trade.account_id);
    localStorage.setItem('highlightedTradeId', trade.id);
    navigate(createPageUrl('Analytics'));
  };

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Twitter-style Header */}
      <div className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between px-4 py-3">
            <h1 className="text-2xl font-bold text-white">Community</h1>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowFilters(!showFilters)}
                className={`rounded-full ${showFilters ? 'bg-blue-600 text-white' : ''}`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </Button>
              <Button
                onClick={() => setShowCreatePost(true)}
                className="bg-blue-600 hover:bg-blue-700 rounded-full px-6"
              >
                Post
              </Button>
            </div>
          </div>
          
          {/* Advanced Filters Panel */}
          {showFilters && (
            <div className="px-4 py-4 border-b border-slate-800 bg-slate-900/50 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Filters & Sorting</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilters({ assetTypes: [], strategies: [], sentiment: null, sortBy: 'relevance' })}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Clear All
                </Button>
              </div>
              
              {/* Sort By */}
              <div>
                <label className="text-xs text-slate-400 mb-2 block">Sort By</label>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { value: 'relevance', label: 'Relevance' },
                    { value: 'engagement', label: 'Most Engaging' },
                    { value: 'recent', label: 'Most Recent' }
                  ].map(opt => (
                    <Button
                      key={opt.value}
                      variant="outline"
                      size="sm"
                      onClick={() => setFilters(prev => ({ ...prev, sortBy: opt.value }))}
                      className={filters.sortBy === opt.value ? 'bg-blue-600 text-white border-blue-600' : ''}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>
              
              {/* Asset Type Filter */}
              <div>
                <label className="text-xs text-slate-400 mb-2 block">Asset Type</label>
                <div className="flex gap-2 flex-wrap">
                  {allAssetTypes.map(asset => (
                    <Button
                      key={asset}
                      variant="outline"
                      size="sm"
                      onClick={() => setFilters(prev => ({
                        ...prev,
                        assetTypes: prev.assetTypes.includes(asset)
                          ? prev.assetTypes.filter(a => a !== asset)
                          : [...prev.assetTypes, asset]
                      }))}
                      className={filters.assetTypes.includes(asset) ? 'bg-blue-600 text-white border-blue-600' : ''}
                    >
                      {asset}
                    </Button>
                  ))}
                </div>
              </div>
              
              {/* Strategy Filter */}
              {allStrategies.length > 0 && (
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">Trading Strategy</label>
                  <div className="flex gap-2 flex-wrap">
                    {allStrategies.slice(0, 6).map(strategy => (
                      <Button
                        key={strategy}
                        variant="outline"
                        size="sm"
                        onClick={() => setFilters(prev => ({
                          ...prev,
                          strategies: prev.strategies.includes(strategy)
                            ? prev.strategies.filter(s => s !== strategy)
                            : [...prev.strategies, strategy]
                        }))}
                        className={filters.strategies.includes(strategy) ? 'bg-blue-600 text-white border-blue-600' : ''}
                      >
                        {strategy}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Sentiment Filter */}
              <div>
                <label className="text-xs text-slate-400 mb-2 block">Sentiment</label>
                <div className="flex gap-2">
                  {[
                    { value: 'bullish', label: '📈 Bullish' },
                    { value: 'bearish', label: '📉 Bearish' }
                  ].map(opt => (
                    <Button
                      key={opt.value}
                      variant="outline"
                      size="sm"
                      onClick={() => setFilters(prev => ({ 
                        ...prev, 
                        sentiment: prev.sentiment === opt.value ? null : opt.value 
                      }))}
                      className={filters.sentiment === opt.value ? 'bg-blue-600 text-white border-blue-600' : ''}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>
              
              {/* Mute Management */}
              <div className="pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs text-slate-400">Muted Content</label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowMuteModal(true)}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    <VolumeX className="w-3 h-3 mr-1" />
                    Manage
                  </Button>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {mutedTopics.slice(0, 3).map(topic => (
                    <Badge key={topic.id} variant="outline" className="bg-slate-800">
                      {topic.topic}
                      <button
                        onClick={() => unmuteTopicMutation.mutate(topic.id)}
                        className="ml-2 hover:text-red-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                  {mutedTopics.length > 3 && (
                    <Badge variant="outline" className="bg-slate-800 text-slate-400">
                      +{mutedTopics.length - 3} more
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {/* Twitter-style Tabs */}
          <div className="flex border-b border-slate-800">
            <button
              onClick={() => setFeedFilter('for-you')}
              className={`flex-1 py-4 text-sm font-semibold transition-all relative ${
                feedFilter === 'for-you'
                  ? 'text-white'
                  : 'text-slate-500 hover:bg-slate-800/50'
              }`}
            >
              For You
              {feedFilter === 'for-you' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-t" />
              )}
            </button>
            <button
              onClick={() => setFeedFilter('following')}
              className={`flex-1 py-4 text-sm font-semibold transition-all relative ${
                feedFilter === 'following'
                  ? 'text-white'
                  : 'text-slate-500 hover:bg-slate-800/50'
              }`}
            >
              Following
              {feedFilter === 'following' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-t" />
              )}
            </button>
            <button
              onClick={() => setFeedFilter('signals')}
              className={`flex-1 py-4 text-sm font-semibold transition-all relative ${
                feedFilter === 'signals'
                  ? 'text-white'
                  : 'text-slate-500 hover:bg-slate-800/50'
              }`}
            >
              Signals
              {feedFilter === 'signals' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-t" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3">
          {/* Main Feed */}
          <div className="lg:col-span-2 border-r border-slate-800">

            {/* Twitter-style Feed */}
            <div className="divide-y divide-slate-800">
              {feedFilter === 'for-you' && userPreferences && (
                <div className="p-4 bg-blue-500/10 border-b border-blue-500/20">
                  <div className="text-sm text-blue-400">
                    🎯 Personalized feed based on your {userPreferences.preferredAssets.join(', ')} trading
                  </div>
                </div>
              )}

              {filteredPosts.length === 0 ? (
                <div className="text-center py-20 px-4">
                  <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4">
                    <TrendingUp className="w-10 h-10 text-slate-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">
                    {feedFilter === 'following' ? 'Follow traders to see their posts' : 'No posts yet'}
                  </h3>
                  <p className="text-slate-400 mb-6">
                    {feedFilter === 'following' 
                      ? 'Start following traders from the Discover page' 
                      : 'Be the first to share a trade signal'}
                  </p>
                  <Button onClick={() => setShowCreatePost(true)} className="bg-blue-600 hover:bg-blue-700 rounded-full">
                    Post
                  </Button>
                </div>
              ) : (
                filteredPosts.map(post => {
                  const trade = post.trade_id ? allTrades.find(t => t.id === post.trade_id) : null;
                  
                  return (
                    <div key={post.id} ref={el => postRefs.current[post.id] = el} className="hover:bg-slate-900/30 transition-colors">
                      {trade ? (
                        <SignalCard 
                          post={post} 
                          trade={trade}
                          onViewAnalytics={handleViewAnalytics}
                          users={users}
                          currentUser={currentUser}
                        />
                      ) : (
                        <PostCard 
                          post={post} 
                          currentUser={currentUser}
                          users={users}
                          onView={() => trackView(post.id)}
                          onMuteUser={(email) => muteUserMutation.mutate(email)}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Twitter-style Sidebar */}
          <div className="lg:col-span-1 px-4 py-4 space-y-4">
            {/* Market Intelligence Story */}
            <StoryCard data={marketData} isLoading={marketLoading} />
            
            {/* What's Happening */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden">
              <h3 className="text-lg font-bold text-white p-4 border-b border-slate-800">What's happening</h3>
              <div className="divide-y divide-slate-800">
                <div className="p-4 hover:bg-slate-800/50 cursor-pointer transition-colors">
                  <div className="text-xs text-slate-500 mb-1">Live Trading</div>
                  <div className="font-semibold text-white text-sm mb-1">{signalPosts.length} signals posted today</div>
                  <div className="text-xs text-slate-500">{visiblePosts.reduce((sum, p) => sum + (p.likes_count || 0), 0)} interactions</div>
                </div>
                <div className="p-4 hover:bg-slate-800/50 cursor-pointer transition-colors">
                  <div className="text-xs text-slate-500 mb-1">Community</div>
                  <div className="font-semibold text-white text-sm mb-1">{users.length} traders online</div>
                  <div className="text-xs text-slate-500">Active now</div>
                </div>
              </div>
            </div>

            {/* Who to Follow */}
            <TraderRecommendations currentUser={currentUser} />
            
            {/* Trending */}
            <TrendingSection posts={visiblePosts} onPostClick={scrollToPost} />
            
            {/* AI Insights */}
            <AIInsights posts={visiblePosts} />
          </div>
        </div>

        {/* Create Post Modal */}
        {showCreatePost && (
          <CreatePostModal
            currentUser={currentUser}
            onClose={() => setShowCreatePost(false)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['posts'] });
              setShowCreatePost(false);
            }}
          />
        )}
        
        {/* Mute Management Modal */}
        {showMuteModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 rounded-2xl border border-slate-800 max-w-md w-full max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Manage Muted Content</h3>
                <Button variant="ghost" size="icon" onClick={() => setShowMuteModal(false)}>
                  <X className="w-5 h-5" />
                </Button>
              </div>
              
              <div className="p-4 space-y-4 overflow-y-auto max-h-[60vh]">
                {/* Add Topic to Mute */}
                <div>
                  <label className="text-sm text-slate-400 mb-2 block">Mute Topic/Keyword</label>
                  <div className="flex gap-2">
                    <Input
                      value={muteInput}
                      onChange={(e) => setMuteInput(e.target.value)}
                      placeholder="e.g., EURUSD, scalping..."
                      className="bg-slate-800 border-slate-700"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && muteInput.trim()) {
                          muteTopicMutation.mutate(muteInput.trim());
                        }
                      }}
                    />
                    <Button
                      onClick={() => muteInput.trim() && muteTopicMutation.mutate(muteInput.trim())}
                      disabled={!muteInput.trim()}
                    >
                      Mute
                    </Button>
                  </div>
                </div>
                
                {/* Muted Topics List */}
                <div>
                  <h4 className="text-sm font-semibold text-white mb-2">Muted Topics ({mutedTopics.length})</h4>
                  <div className="space-y-2">
                    {mutedTopics.length === 0 ? (
                      <div className="text-sm text-slate-500 text-center py-4">No muted topics</div>
                    ) : (
                      mutedTopics.map(topic => (
                        <div key={topic.id} className="flex items-center justify-between p-2 bg-slate-800 rounded-lg">
                          <div className="flex items-center gap-2">
                            <VolumeX className="w-4 h-4 text-slate-400" />
                            <span className="text-sm text-white">{topic.topic}</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => unmuteTopicMutation.mutate(topic.id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            Unmute
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                
                {/* Muted Users List */}
                <div>
                  <h4 className="text-sm font-semibold text-white mb-2">Muted Users ({mutedUsers.length})</h4>
                  <div className="space-y-2">
                    {mutedUsers.length === 0 ? (
                      <div className="text-sm text-slate-500 text-center py-4">No muted users</div>
                    ) : (
                      mutedUsers.map(mute => {
                        const mutedUser = users.find(u => u.email === mute.muted_user_email);
                        return (
                          <div key={mute.id} className="flex items-center justify-between p-2 bg-slate-800 rounded-lg">
                            <div className="flex items-center gap-2">
                              <EyeOff className="w-4 h-4 text-slate-400" />
                              <span className="text-sm text-white">
                                {mutedUser?.full_name || mute.muted_user_email}
                              </span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => unmuteUserMutation.mutate(mute.id)}
                              className="text-red-400 hover:text-red-300"
                            >
                              Unmute
                            </Button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}