import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { UploadFile } from '@/api/upload';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { X, Upload, TrendingUp, TrendingDown, Image as ImageIcon, Signal, FileText, AlertTriangle } from 'lucide-react';

export default function CreatePostModal({ currentUser, onClose, onSuccess }) {
  const [postType, setPostType] = useState('post'); // 'post' or 'signal'
  const [content, setContent] = useState('');
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [selectedTradeId, setSelectedTradeId] = useState('');
  const [riskLevel, setRiskLevel] = useState('medium');
  const [signalImageUrl, setSignalImageUrl] = useState('');
  const [uploadingSignalImage, setUploadingSignalImage] = useState(false);

  const { data: trades = [] } = useQuery({
    queryKey: ['myTrades'],
    queryFn: () => entities.Trade.filter({ status: 'closed' }, '-created_date', 50),
    initialData: []
  });

  const selectedTrade = trades.find(t => t.id === selectedTradeId);

  // Auto-populate signal image from trade chart
  const handleTradeSelect = (tradeId) => {
    setSelectedTradeId(tradeId);
    const trade = trades.find(t => t.id === tradeId);
    if (trade?.chart_image_url && !signalImageUrl) {
      setSignalImageUrl(trade.chart_image_url);
    }
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const result = await UploadFile({ file });
        uploadedUrls.push(result.file_url);
      }
      setImages([...images, ...uploadedUrls]);
    } finally {
      setUploading(false);
    }
  };

  const handleSignalImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSignalImage(true);
    try {
      const result = await UploadFile({ file });
      setSignalImageUrl(result.file_url);
    } finally {
      setUploadingSignalImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (postType === 'signal' && !selectedTradeId) return;

    await entities.Post.create({
      user_email: currentUser.email,
      content,
      images: postType === 'post' ? images : (signalImageUrl ? [signalImageUrl] : []),
      trade_id: selectedTradeId || null,
      post_type: postType,
      risk_level: postType === 'signal' ? riskLevel : null,
      likes_count: 0,
      comments_count: 0,
      reposts_count: 0
    });

    onSuccess();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-xl font-bold text-white">Create</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-800 text-slate-400 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Post Type Toggle */}
        <div className="p-5 border-b border-slate-800">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPostType('post')}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                postType === 'post'
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                  : 'border-slate-700 text-slate-400 hover:border-slate-600'
              }`}
            >
              <FileText className="w-4 h-4" />
              Post
            </button>
            <button
              type="button"
              onClick={() => setPostType('signal')}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                postType === 'signal'
                  ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                  : 'border-slate-700 text-slate-400 hover:border-slate-600'
              }`}
            >
              <Signal className="w-4 h-4" />
              Signal
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">

          {/* ── SIGNAL MODE ── */}
          {postType === 'signal' && (
            <>
              {/* Trade Selector */}
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">
                  Select Trade * <span className="text-slate-500 font-normal">(required for signals)</span>
                </label>
                <select
                  value={selectedTradeId}
                  onChange={(e) => handleTradeSelect(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-blue-500 outline-none"
                  required
                >
                  <option value="">Choose a trade...</option>
                  {trades.map(trade => (
                    <option key={trade.id} value={trade.id}>
                      {trade.symbol} · {trade.direction} · {trade.pnl >= 0 ? '+' : ''}${trade.pnl?.toFixed(2)} · {trade.setup_type || 'No setup'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Auto-populated Signal Preview */}
              {selectedTrade && (
                <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-3">Signal Preview</div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-slate-900/60 rounded-lg p-2.5">
                      <div className="text-xs text-slate-500 mb-1">Asset Type</div>
                      <div className="font-bold text-white capitalize">{selectedTrade.asset_type || 'N/A'}</div>
                    </div>
                    <div className={`rounded-lg p-2.5 ${selectedTrade.direction === 'Long' ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
                      <div className="text-xs text-slate-500 mb-1">Direction</div>
                      <div className={`font-bold flex items-center gap-1 ${selectedTrade.direction === 'Long' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {selectedTrade.direction === 'Long' ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                        {selectedTrade.direction}
                      </div>
                    </div>
                    <div className="bg-slate-900/60 rounded-lg p-2.5">
                      <div className="text-xs text-slate-500 mb-1">Entry Price</div>
                      <div className="font-bold text-white">{selectedTrade.entry_price}</div>
                    </div>
                    <div className="bg-slate-900/60 rounded-lg p-2.5">
                      <div className="text-xs text-slate-500 mb-1">Exit Price</div>
                      <div className="font-bold text-white">{selectedTrade.exit_price || '—'}</div>
                    </div>
                    {selectedTrade.take_profit && (
                      <div className="bg-emerald-500/10 rounded-lg p-2.5">
                        <div className="text-xs text-emerald-500 mb-1">Take Profit</div>
                        <div className="font-bold text-emerald-400">{selectedTrade.take_profit}</div>
                      </div>
                    )}
                    {selectedTrade.stop_loss && (
                      <div className="bg-rose-500/10 rounded-lg p-2.5">
                        <div className="text-xs text-rose-500 mb-1">Stop Loss</div>
                        <div className="font-bold text-rose-400">{selectedTrade.stop_loss}</div>
                      </div>
                    )}
                    {selectedTrade.trade_type && (
                      <div className="bg-slate-900/60 rounded-lg p-2.5">
                        <div className="text-xs text-slate-500 mb-1">Trade Type</div>
                        <div className="font-bold text-white">{selectedTrade.trade_type}</div>
                      </div>
                    )}
                    {selectedTrade.rr_ratio > 0 && (
                      <div className="bg-slate-900/60 rounded-lg p-2.5">
                        <div className="text-xs text-slate-500 mb-1">R:R Ratio</div>
                        <div className="font-bold text-white">{selectedTrade.rr_ratio}</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Risk Level */}
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-400" />
                  Risk Level
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'low', label: 'Low', color: 'emerald' },
                    { value: 'medium', label: 'Medium', color: 'yellow' },
                    { value: 'high', label: 'High', color: 'rose' }
                  ].map(({ value, label, color }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRiskLevel(value)}
                      className={`p-2.5 rounded-xl border-2 text-sm font-semibold transition-all ${
                        riskLevel === value
                          ? `border-${color}-500 bg-${color}-500/10 text-${color}-400`
                          : 'border-slate-700 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Setup Image Upload */}
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-2 block">
                  Setup Chart Image *
                  {selectedTrade?.chart_image_url && (
                    <span className="text-emerald-400 font-normal ml-2">(auto-filled from journal)</span>
                  )}
                </label>
                <div className="border-2 border-dashed border-slate-700 rounded-xl p-4 hover:border-blue-500/50 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSignalImageUpload}
                    className="hidden"
                    id="signal-img-upload"
                  />
                  <label htmlFor="signal-img-upload" className="cursor-pointer flex items-center gap-3">
                    <Upload className="w-6 h-6 text-slate-500" />
                    <span className="text-sm text-slate-400">
                      {uploadingSignalImage ? 'Uploading...' : signalImageUrl ? 'Replace setup image' : 'Upload setup chart image'}
                    </span>
                  </label>
                </div>
                {signalImageUrl && (
                  <div className="mt-3 relative inline-block">
                    <img src={signalImageUrl} alt="Setup" className="h-32 rounded-xl object-cover border border-slate-700" />
                    <button
                      type="button"
                      onClick={() => setSignalImageUrl('')}
                      className="absolute top-1 right-1 bg-rose-600 rounded-full p-1"
                    >
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ── POST MODE ── */}
          {postType === 'post' && (
            <>
              {/* Optional Trade Link */}
              {trades.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-slate-300 mb-2 block">Link a Trade (Optional)</label>
                  <select
                    value={selectedTradeId}
                    onChange={(e) => setSelectedTradeId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-emerald-500 outline-none"
                  >
                    <option value="">No trade</option>
                    {trades.map(trade => (
                      <option key={trade.id} value={trade.id}>
                        {trade.symbol} · {trade.direction} · {trade.pnl >= 0 ? '+' : ''}${trade.pnl?.toFixed(2)}
                      </option>
                    ))}
                  </select>
                  {/* Auto show chart image from journal */}
                  {selectedTradeId && trades.find(t => t.id === selectedTradeId)?.chart_image_url && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                      <ImageIcon className="w-3.5 h-3.5" />
                      Chart from journal will be included automatically
                    </div>
                  )}
                </div>
              )}

              {/* Image Upload */}
              <div>
                <label className="text-sm font-medium text-slate-300 mb-2 block">Add Images</label>
                <div className="border-2 border-dashed border-slate-700 rounded-xl p-5 text-center hover:border-emerald-500/50 transition-colors">
                  <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" id="image-upload" />
                  <label htmlFor="image-upload" className="cursor-pointer flex flex-col items-center gap-2">
                    <Upload className="w-7 h-7 text-slate-500" />
                    <span className="text-sm text-slate-400">{uploading ? 'Uploading...' : 'Click to upload images'}</span>
                  </label>
                </div>
                {images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {images.map((url, idx) => (
                      <div key={idx} className="relative aspect-square">
                        <img src={url} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover rounded-lg" />
                        <button type="button" onClick={() => setImages(images.filter((_, i) => i !== idx))} className="absolute top-1 right-1 bg-rose-500 rounded-full p-1">
                          <X className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Content */}
          <div>
            <label className="text-sm font-medium text-slate-300 mb-2 block">
              {postType === 'signal' ? 'Analysis / Commentary (Optional)' : 'What\'s on your mind? *'}
            </label>
            <Textarea
              placeholder={postType === 'signal' ? 'Add your analysis, reason for entry, market conditions...' : 'Share your trading insights, strategies, or results...'}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="bg-slate-800 border-slate-700 text-white min-h-[100px] rounded-xl"
              required={postType === 'post'}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-xl">Cancel</Button>
            <Button
              type="submit"
              className={`flex-1 rounded-xl ${postType === 'signal' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
              disabled={uploading || uploadingSignalImage || (postType === 'signal' && !selectedTradeId)}
            >
              {postType === 'signal' ? '📊 Post Signal' : '📝 Post'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}