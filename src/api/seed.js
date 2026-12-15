/** Browser-only demo (npm run dev:demo): fills this browser with demo data the first time. */
import { base44, isSeeded, markSeeded, getCurrentUser } from './localClient';
import { buildDemoData } from './demoData';

export async function seedIfNeeded() {
  if (isSeeded()) return;
  const data = buildDemoData({ userEmail: getCurrentUser().email });
  for (const [name, rows] of Object.entries(data)) await base44.entities[name].bulkCreate(rows, { silent: true });
  markSeeded();
}
