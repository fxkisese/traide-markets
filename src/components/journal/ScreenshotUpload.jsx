import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { UploadFile } from '@/api/upload';
import { Upload, Loader2, AlertCircle } from 'lucide-react';

export default function ScreenshotUpload({ onAnalysisComplete }) {
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploading(true);

    try {
      // Upload file
      const { file_url } = await UploadFile({ file });
      setUploading(false);
      setAnalyzing(true);

      // Analyze with LLM vision
      const analysis = await InvokeLLM({
        prompt: `You are analyzing a trading chart screenshot. Extract the following details if clearly visible:
- Symbol/pair (e.g., EURUSD, AAPL, BTCUSD)
- Timeframe (e.g., M15, H1, H4, D1)
- Trade direction (Long/Short or Buy/Sell)
- Entry price (exact number if visible)
- Stop loss price (exact number if visible)
- Take profit price (exact number if visible)
- Chart timestamp if visible
- Platform hints (MT4/MT5/TradingView/etc)
- Setup type if detectable (e.g., supply zone, demand zone, breakout, trend continuation)

CRITICAL RULES:
- Only extract values you can confidently read from the image
- If a price is blurry or unclear, mark it as "uncertain"
- If a field is not visible, return null
- Do not guess or fabricate values
- Be conservative and precise`,
        file_urls: [file_url],
        response_json_schema: {
          type: 'object',
          properties: {
            symbol: { type: 'string' },
            timeframe: { type: 'string' },
            direction: { type: 'string', enum: ['Long', 'Short', 'uncertain'] },
            entry_price: { type: 'number' },
            stop_loss: { type: 'number' },
            take_profit: { type: 'number' },
            chart_timestamp: { type: 'string' },
            platform: { type: 'string' },
            setup_type: { type: 'string' },
            confidence: { type: 'object', properties: {
              symbol: { type: 'string', enum: ['high', 'medium', 'low'] },
              prices: { type: 'string', enum: ['high', 'medium', 'low'] },
              direction: { type: 'string', enum: ['high', 'medium', 'low'] },
            }},
            notes: { type: 'string' },
          },
        },
      });

      setAnalyzing(false);
      onAnalysisComplete?.({ screenshot_url: file_url, analysis });
    } catch (err) {
      setUploading(false);
      setAnalyzing(false);
      setError(err.message || 'Failed to analyze screenshot');
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <input
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          disabled={uploading || analyzing}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
        <div className={`p-6 border-2 border-dashed rounded-sm text-center transition-all ${
          uploading || analyzing
            ? 'border-blue-800/40 bg-blue-950/20'
            : 'border-slate-800/60 bg-slate-900/30 hover:border-slate-700/60 hover:bg-slate-900/50'
        }`}>
          {uploading && (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
              <span className="text-[10px] text-slate-500">Uploading screenshot…</span>
            </div>
          )}
          {analyzing && (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
              <span className="text-[10px] text-slate-500">Analyzing chart with AI…</span>
            </div>
          )}
          {!uploading && !analyzing && (
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-6 h-6 text-slate-600" />
              <div className="text-[11px] text-slate-400">Drop chart screenshot or click to upload</div>
              <div className="text-[9px] text-slate-700">AI will auto-extract trade details</div>
            </div>
          )}
        </div>
      </div>
      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-950/20 border border-rose-800/30 rounded-sm">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
          <span className="text-[10px] text-rose-400">{error}</span>
        </div>
      )}
    </div>
  );
}