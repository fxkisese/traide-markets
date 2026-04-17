import React, { useState } from 'react';
import { X, Wrench } from 'lucide-react';

export default function GlobalDevBanner() {
  const [hidden, setHidden] = useState(false);

  if (hidden) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-40 bg-amber-950/90 backdrop-blur-sm border-b border-amber-800/40 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Wrench className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
          <span className="text-[10px] text-amber-300 font-medium">
            <strong className="font-bold">Development Notice:</strong> Traide Markets is under active development. 
            Full features will be available soon. Thank you for your patience.
          </span>
        </div>
        <button onClick={() => setHidden(true)} 
          className="flex-shrink-0 p-1 text-amber-600 hover:text-amber-400 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}