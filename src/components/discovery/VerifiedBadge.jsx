import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export default function VerifiedBadge({ user, size = 'default' }) {
  if (!user?.verified_trader) return null;
  
  const sizeClass = size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <CheckCircle2 className={`${sizeClass} text-blue-400 cursor-help`} />
        </TooltipTrigger>
        <TooltipContent className="bg-slate-800 border-slate-700">
          <p className="text-xs">
            Verified Trader
            <br />
            Consistent performance with 50+ tracked trades
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}