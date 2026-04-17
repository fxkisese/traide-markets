import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { UploadFile } from '@/api/upload';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Image, TrendingUp, FileText, Award, Sparkles, Upload, X } from 'lucide-react';
import { toast } from 'sonner';

export default function CreatePostModal({ open, onClose, currentUser, repostPost = null }) {
  const [content, setContent] = useState(repostPost ? '' : '');
  const [type, setType] = useState('normal');
  const [selectedTrade, setSelectedTrade] = useState(null);
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [tradeData, setTradeData] = useState({
    pair: '',
    bias: 'Buy',
    timeframe: '',
    zone: '',
    reason: '',
    entry: '',
    sl: '',
    tp: '',
    rr: ''
  });
  const queryClient = useQueryClient();

  const { data: recentTrades } = useQuery({
    queryKey: ['recent-trades', currentUser?.email],
    queryFn: async () => {
      const accounts = await entities.Account.filter({ user_id: currentUser.id });
      const allTrades = await entities.Trade.list('-created_date', 20);
      return allTrades.filter(t => accounts.some(a => a.id === t.account_id));
    },
    enabled: !!currentUser
  });

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    try {
      const urls = await Promise.all(
        files.map(async (file) => {
          const { file_url } = await UploadFile({ file });
          return file_url;
        })
      );
      setImages([...images, ...urls]);
    } catch (error) {
      toast.error('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const extractHashtags = (text) => {
    const regex = /#[a-zA-Z0-9_]+/g;
    return text.match(regex) || [];
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      // AI content check
      const aiCheck = await InvokeLLM({
        prompt: `Analyze this trading social post for quality and risk:

Content: "${content}"

Respond with:
1. Quality score (1-10)
2. AI labels: High Risk / Rule-Based / Emotional / Impulsive / Educational
3. Suggested improvements (if any)
4. Warning flags (revenge trading, gambling mentality, toxic behavior)

Be concise.`,
        response_json_schema: {
          type: "object",
          properties: {
            quality_score: { type: "number" },
            labels: { type: "array", items: { type: "string" } },
            improvements: { type: "string" },
            warnings: { type: "array", items: { type: "string" } }
          }
        }
      });

      if (aiCheck.warnings?.length > 0) {
        const confirm = window.confirm(
          `⚠️ AI Warning:\n${aiCheck.warnings.join('\n')}\n\nPost anyway?`
        );
        if (!confirm) return;
      }

      const postData = {
        user_email: currentUser.email,
        content,
        type,
        images,
        hashtags: extractHashtags(content),
        ai_labels: aiCheck.labels || [],
        trade_id: selectedTrade?.id,
        trade_data: type !== 'normal' ? tradeData : undefined,
        is_repost: !!repostPost,
        original_post_id: repostPost?.id,
        repost_comment: repostPost ? content : undefined
      };

      const post = await entities.SocialPost.create(postData);

      // Create notification for repost
      if (repostPost && repostPost.user_email !== currentUser.email) {
        await entities.SocialNotification.create({
          user_email: repostPost.user_email,
          type: 'repost',
          actor_email: currentUser.email,
          post_id: post.id,
          content: `${currentUser.full_name || currentUser.email} reposted your post`
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['social-posts'] });
      toast.success(repostPost ? 'Reposted!' : 'Posted!');
      onClose();
    }
  });

  const handleTradeSelect = (tradeId) => {
    const trade = recentTrades.find(t => t.id === tradeId);
    if (trade) {
      setSelectedTrade(trade);
      setTradeData({
        pair: trade.symbol,
        bias: trade.direction,
        timeframe: trade.timeframe || '',
        entry: trade.entry_price?.toString() || '',
        sl: trade.stop_loss?.toString() || '',
        tp: trade.take_profit?.toString() || '',
        rr: trade.rr_ratio?.toString() || '',
        zone: trade.setup_type || '',
        reason: trade.notes || ''
      });
    }
  };

  const charCount = content.length;
  const maxChars = 500;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-950 border border-slate-800 text-white max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg">
            {repostPost ? 'Quote Repost' : 'Create Post'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Post Type Selector */}
          {!repostPost && (
            <div className="flex gap-2">
              {[
                { key: 'normal', label: 'Normal', icon: FileText },
                { key: 'trade_idea', label: 'Trade Idea', icon: TrendingUp },
                { key: 'trade_execution', label: 'Execution', icon: Award },
                { key: 'trade_review', label: 'Review', icon: Sparkles }
              ].map(({ key, label, icon: Icon }) => (
                <Button
                  key={key}
                  variant={type === key ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setType(key)}
                  className={type === key ? 'bg-blue-600' : 'border-slate-700'}
                >
                  <Icon className="w-4 h-4 mr-1" />
                  {label}
                </Button>
              ))}
            </div>
          )}

          {/* Repost Preview */}
          {repostPost && (
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
              <p className="text-sm text-slate-300">{repostPost.content}</p>
            </div>
          )}

          {/* Content Input */}
          <div>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={repostPost ? "Add a comment..." : "What's happening in the markets?"}
              className="bg-slate-900 border-slate-800 text-white min-h-[120px] resize-none"
              maxLength={maxChars}
            />
            <div className="flex justify-between items-center mt-1">
              <span className="text-xs text-slate-500">
                Use #hashtags to categorize your post
              </span>
              <span className={`text-xs ${charCount > maxChars - 50 ? 'text-amber-400' : 'text-slate-500'}`}>
                {charCount}/{maxChars}
              </span>
            </div>
          </div>

          {/* Trade-specific fields */}
          {type !== 'normal' && !repostPost && (
            <div className="space-y-3 p-3 bg-slate-900 border border-slate-800 rounded-lg">
              <div className="flex gap-2">
                <Select value={selectedTrade?.id || ''} onValueChange={handleTradeSelect}>
                  <SelectTrigger className="bg-slate-800 border-slate-700">
                    <SelectValue placeholder="Link to trade (optional)" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {recentTrades?.map(trade => (
                      <SelectItem key={trade.id} value={trade.id} className="text-white">
                        {trade.symbol} - {trade.direction} - ${trade.pnl?.toFixed(2) || 0}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Pair (e.g., EURUSD)"
                  value={tradeData.pair}
                  onChange={(e) => setTradeData({ ...tradeData, pair: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
                <select
                  value={tradeData.bias}
                  onChange={(e) => setTradeData({ ...tradeData, bias: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                >
                  <option value="Buy">Buy</option>
                  <option value="Sell">Sell</option>
                </select>
                <input
                  placeholder="Timeframe"
                  value={tradeData.timeframe}
                  onChange={(e) => setTradeData({ ...tradeData, timeframe: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
                <input
                  placeholder="Zone"
                  value={tradeData.zone}
                  onChange={(e) => setTradeData({ ...tradeData, zone: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
                <input
                  placeholder="Entry"
                  value={tradeData.entry}
                  onChange={(e) => setTradeData({ ...tradeData, entry: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
                <input
                  placeholder="SL"
                  value={tradeData.sl}
                  onChange={(e) => setTradeData({ ...tradeData, sl: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
                <input
                  placeholder="TP"
                  value={tradeData.tp}
                  onChange={(e) => setTradeData({ ...tradeData, tp: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
                <input
                  placeholder="RR"
                  value={tradeData.rr}
                  onChange={(e) => setTradeData({ ...tradeData, rr: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded text-sm text-white"
                />
              </div>
              <Textarea
                placeholder="Reason for trade"
                value={tradeData.reason}
                onChange={(e) => setTradeData({ ...tradeData, reason: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white text-sm"
              />
            </div>
          )}

          {/* Images */}
          <div>
            {images.length > 0 && (
              <div className="flex gap-2 mb-2 flex-wrap">
                {images.map((url, idx) => (
                  <div key={idx} className="relative">
                    <img src={url} alt="" className="w-20 h-20 object-cover rounded" />
                    <button
                      onClick={() => setImages(images.filter((_, i) => i !== idx))}
                      className="absolute -top-2 -right-2 w-5 h-5 bg-rose-500 rounded-full flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <label className="cursor-pointer">
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <Button variant="outline" size="sm" className="border-slate-700" disabled={uploading} asChild>
                <span>
                  {uploading ? <Upload className="w-4 h-4 mr-2 animate-spin" /> : <Image className="w-4 h-4 mr-2" />}
                  {uploading ? 'Uploading...' : 'Add Image'}
                </span>
              </Button>
            </label>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} className="border-slate-700">
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!content.trim() || createMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {repostPost ? 'Repost' : 'Post'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}