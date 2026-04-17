import React, { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function LivePriceIndicator({ price, change, changePercent, direction, className = '' }) {
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (change !== 0) {
      setFlash(true);
      const timer = setTimeout(() => setFlash(false), 500);
      return () => clearTimeout(timer);
    }
  }, [price]);

  const isPositive = direction === 'up';
  const isNegative = direction === 'down';

  return (
    <motion.div
      className={`inline-flex items-center gap-2 ${className}`}
      animate={{
        backgroundColor: flash
          ? isPositive
            ? 'rgba(16, 185, 129, 0.2)'
            : isNegative
            ? 'rgba(239, 68, 68, 0.2)'
            : 'transparent'
          : 'transparent'
      }}
      transition={{ duration: 0.3 }}
    >
      <span className={`text-2xl font-bold ${
        isPositive ? 'text-emerald-400' : isNegative ? 'text-rose-400' : 'text-slate-300'
      }`}>
        {price !== null ? price.toFixed(5) : '--'}
      </span>
      
      <AnimatePresence mode="wait">
        {direction !== 'neutral' && (
          <motion.div
            key={direction}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className={`flex items-center gap-1 ${
              isPositive ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {isPositive ? (
              <TrendingUp className="w-5 h-5" />
            ) : (
              <TrendingDown className="w-5 h-5" />
            )}
            <span className="text-sm font-semibold">
              {Math.abs(changePercent).toFixed(2)}%
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}