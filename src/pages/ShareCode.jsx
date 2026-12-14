import { useMemo, useState } from 'react';
import { Share2, Copy, Download, Check, Route, Database, Boxes, Palette } from 'lucide-react';
import { Card, CardHeader, PageHeader, Button, Badge, Stat } from '../components/ui';
import { ALL_ROUTES } from '../nav';
import { ENTITY_NAMES } from '../api/base44Client';
import { downloadFile } from '../lib/utils';

export default function ShareCode() {
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => {
    const L = '='.repeat(64), l = '-'.repeat(64);
    return [
      L, '  TRAIDE MARKETS', '  Kenyan-first trading intelligence platform & journal', L, '',
      'Market focus : Nairobi Securities Exchange (NSE) (Kenya)', `Generated    : ${new Date().toLocaleString('en-GB')}`, '',
      l, '1. TECHNOLOGY STACK', l,
      ...['React 18 (JSX)', 'Vite build tooling', 'Tailwind CSS (dark theme, slate palette)', 'react-router-dom v6', '@tanstack/react-query v5', 'recharts (charts)', 'lucide-react (icons)', 'Base44-compatible local client (entities, auth, integrations)'].map((x) => `  - ${x}`), '',
      l, `2. ROUTES (${ALL_ROUTES.length})`, l,
      ...ALL_ROUTES.flatMap((r) => [`  ${r.path.padEnd(22)} ${r.label}`, `  ${''.padEnd(22)} ${r.desc}`]), '',
      l, `3. DATA MODEL — ${ENTITY_NAMES.length + 1} ENTITIES`, l,
      ...ENTITY_NAMES.map((e) => `  [${e}]`), '  [User] (platform-managed)', '',
      l, '4. DESIGN SYSTEM', l,
      '  - Dark theme: ink #05070b base, #0d1117 surfaces, slate-800 borders',
      '  - Inter for UI, JetBrains Mono for numerics; uppercase micro-labels',
      '  - Accents: blue primary, emerald gain, rose loss, amber caution, purple psychology',
      '  - Command palette (Ctrl+K), live ticker strip, collapsible sidebar', '',
      L, '  END OF BLUEPRINT', L,
    ].join('\n');
  }, []);
  const copy = async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  return (
    <div className="space-y-4">
      <PageHeader icon={Share2} eyebrow="Account" title="Share Code" subtitle="Copy the app blueprint to share or rebuild elsewhere" tone="blue"
        actions={<><Button icon={Download} onClick={() => downloadFile('traide-blueprint.txt', text, 'text/plain')}>Download</Button><Button variant="primary" icon={copied ? Check : Copy} onClick={copy}>{copied ? 'Copied' : 'Copy blueprint'}</Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Routes" value={ALL_ROUTES.length} icon={Route} />
        <Stat label="Entities" value={ENTITY_NAMES.length + 1} icon={Database} tone="emerald" />
        <Stat label="Panels" value={12} icon={Boxes} tone="purple" />
        <Stat label="Theme" value="Dark" icon={Palette} tone="amber" />
      </div>
      <Card>
        <CardHeader label="Blueprint" title="traide-blueprint.txt" icon={Share2} actions={<Badge tone="slate">{text.split('\n').length} lines</Badge>} />
        <pre className="max-h-[60vh] overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-400">{text}</pre>
      </Card>
    </div>
  );
}
