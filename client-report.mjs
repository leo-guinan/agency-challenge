#!/usr/bin/env node
// Client report generator: pulls data → generates weekly/monthly report markdown
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const data = JSON.parse(process.argv[2] || '{}');
if (!data.client) { console.log('Usage: node client-report.mjs \'{"client":"Acme","period":"Week 1","metrics":{...}}\''); process.exit(1); }

const m = data.metrics || {};
const prev = data.previous || {};

function delta(current, previous) {
  if (!previous) return '';
  const pct = ((current - previous) / previous * 100).toFixed(1);
  return pct > 0 ? ` (↑${pct}%)` : ` (↓${Math.abs(pct)}%)`;
}

const report = `# ${data.client} — ${data.period || 'Weekly'} Performance Report

**Generated:** ${new Date().toISOString().split('T')[0]}
**Prepared by:** MetaSPN Digital Agency (Automated)

---

## Summary

| Metric | Value | Change |
|--------|-------|--------|
| Ad Spend | $${(m.spend || 0).toLocaleString()} | ${delta(m.spend, prev.spend)} |
| Impressions | ${(m.impressions || 0).toLocaleString()} | ${delta(m.impressions, prev.impressions)} |
| Clicks | ${(m.clicks || 0).toLocaleString()} | ${delta(m.clicks, prev.clicks)} |
| CTR | ${m.ctr || '0'}% | ${delta(m.ctr, prev.ctr)} |
| Conversions | ${(m.conversions || 0).toLocaleString()} | ${delta(m.conversions, prev.conversions)} |
| CPA | $${(m.cpa || 0).toFixed(2)} | ${delta(m.cpa, prev.cpa)} |
| ROAS | ${(m.roas || 0).toFixed(1)}x | ${delta(m.roas, prev.roas)} |

## Channel Breakdown

${(data.channels || []).map(ch => `### ${ch.name}
- Spend: $${ch.spend} | Clicks: ${ch.clicks} | Conv: ${ch.conversions} | ROAS: ${ch.roas}x
`).join('\n') || '*No channel data provided*'}

## Top Performing Creative

${(data.top_creative || []).map((c, i) => `${i+1}. **${c.name}** — CTR: ${c.ctr}%, Conv: ${c.conversions}, Score: ${c.score}/10`).join('\n') || '*No creative data provided*'}

## Insights & Recommendations

${(data.insights || ['No insights generated yet.']).map(i => `- ${i}`).join('\n')}

## Next Week Plan

${(data.next_actions || ['Continue monitoring', 'Scale top performers', 'Test new creative variants']).map(a => `- [ ] ${a}`).join('\n')}

---

*Report generated automatically by MetaSPN signal bus. All data verifiable via public receipts.*
`;

const outDir = join(process.cwd(), 'reports');
mkdirSync(outDir, { recursive: true });
const slug = data.client.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const dateStr = new Date().toISOString().split('T')[0];
const outPath = join(outDir, `${slug}-${dateStr}.md`);
writeFileSync(outPath, report);
console.log(`✓ Report saved: ${outPath}`);
