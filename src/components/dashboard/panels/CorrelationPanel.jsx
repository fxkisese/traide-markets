import React from 'react';
import TerminalCorrelation from '../../terminal/TerminalCorrelation';

export default function CorrelationPanel({ settings }) {
  return <TerminalCorrelation defaultSymbols={settings?.symbols || []} />;
}