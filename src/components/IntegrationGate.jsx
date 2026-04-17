import React from 'react';
import { WifiOff } from 'lucide-react';

function isIntegrationLimitError(error) {
  if (!error) return false;
  const msg = error?.message || error?.toString() || '';
  return msg.includes('limit of integrations') || msg.includes('upgrade your plan');
}

export default function IntegrationGate({ error, children }) {
  const isOffline = isIntegrationLimitError(error);

  return (
    <div className="relative">
      {/* Blur the content when offline */}
      <div className={isOffline ? 'blur-sm pointer-events-none select-none' : ''}>
        {children}
      </div>

      {/* Overlay card */}
      {isOffline && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="bg-[#0d1117] border border-slate-700/60 rounded-sm px-6 py-5 max-w-xs w-full mx-4 shadow-2xl text-center">
            <div className="w-9 h-9 rounded-sm bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto mb-3">
              <WifiOff className="w-4 h-4 text-slate-500" />
            </div>
            <p className="text-xs font-semibold text-slate-300 mb-1">Currently Not Available</p>
            <p className="text-[10px] text-slate-600 leading-relaxed">
              This feature will be restored once the integration is back online.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}