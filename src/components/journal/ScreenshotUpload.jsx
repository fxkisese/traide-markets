import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { base44 } from '../../api/base44Client';
import { useToast } from '../ui/toast';

export default function ScreenshotUpload({ value, onChange }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const onFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onChange(file_url);
    } catch (e) {
      toast({ title: 'Upload failed', description: e.message, tone: 'rose' });
    } finally { setBusy(false); }
  };
  if (value) {
    return (
      <div className="group relative overflow-hidden rounded-lg border border-slate-800">
        <img src={value} alt="Chart screenshot" className="max-h-56 w-full object-cover" />
        <button type="button" onClick={() => onChange('')} className="absolute right-2 top-2 rounded-md bg-black/70 p-1 text-slate-300 opacity-0 transition group-hover:opacity-100"><X className="h-3.5 w-3.5" /></button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => ref.current?.click()}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}
      className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-700 bg-slate-950/40 py-6 text-xs text-slate-500 transition hover:border-blue-500/50 hover:text-slate-300">
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
      <span>Drop chart screenshot or click to upload</span>
      <span className="text-2xs text-slate-600">PNG / JPG · max 1.5 MB in local mode</span>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files[0])} />
    </button>
  );
}
