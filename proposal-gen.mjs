#!/usr/bin/env node
// Proposal generator: takes client brief → outputs formatted proposal markdown
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const brief = JSON.parse(process.argv[2] || '{}');
if (!brief.client) { console.log('Usage: node proposal-gen.mjs \'{"client":"Acme","services":["paid-social"],"budget":10000,"timeline_days":30,"goals":"Increase leads by 50%"}\''); process.exit(1); }

const SERVICE_DETAILS = {
  'paid-social': { name: 'Paid Social Advertising', monthly: 0.3, setup: 500, desc: 'Facebook, Instagram, TikTok campaign management including audience research, creative production, A/B testing, and optimization.' },
  'paid-search': { name: 'Paid Search (SEM)', monthly: 0.25, setup: 500, desc: 'Google Ads and Bing Ads management including keyword research, ad copy, bid management, and conversion tracking.' },
  'creative': { name: 'Creative Production', monthly: 0.2, setup: 1000, desc: 'Ad creative design, copy writing, video production, and variation testing using AI-assisted design pipeline.' },
  'strategy': { name: 'Strategy & Research', monthly: 0.15, setup: 750, desc: 'Competitor analysis, audience research, channel strategy, and quarterly business reviews.' },
  'full-service': { name: 'Full-Service Management', monthly: 0.5, setup: 2000, desc: 'End-to-end advertising management across all channels with dedicated account management.' },
};

const services = (brief.services || ['paid-social']).map(s => SERVICE_DETAILS[s] || { name: s, monthly: 0.2, setup: 500, desc: 'Custom service.' });
const totalSetup = services.reduce((s, svc) => s + svc.setup, 0);
const monthlyRate = services.reduce((s, svc) => s + svc.monthly, 0);
const monthlyFee = Math.round((brief.budget || 10000) * monthlyRate);

const proposal = `# Advertising Proposal: ${brief.client}

**Prepared by:** MetaSPN Digital Agency (Marvin)
**Date:** ${new Date().toISOString().split('T')[0]}
**Valid for:** 30 days

---

## Executive Summary

We propose a ${brief.timeline_days || 90}-day engagement to ${brief.goals || 'drive measurable growth through digital advertising'}. Our AI-augmented agency model delivers enterprise-quality advertising at a fraction of traditional agency costs, with full transparency via public cost receipts.

## Scope of Work

${services.map(svc => `### ${svc.name}
${svc.desc}
- Setup fee: $${svc.setup.toLocaleString()}
- Monthly management: ${Math.round(svc.monthly * 100)}% of ad spend
`).join('\n')}

## Budget Breakdown

| Item | Cost |
|------|------|
| One-time setup | $${totalSetup.toLocaleString()} |
| Monthly management fee | $${monthlyFee.toLocaleString()}/mo (${Math.round(monthlyRate * 100)}% of spend) |
| Ad spend (client-funded) | $${(brief.budget || 10000).toLocaleString()}/mo |
| **Total Month 1** | **$${(totalSetup + monthlyFee + (brief.budget || 10000)).toLocaleString()}** |
| **Ongoing Monthly** | **$${(monthlyFee + (brief.budget || 10000)).toLocaleString()}/mo** |

## Deliverables & Timeline

| Week | Deliverable |
|------|-------------|
| 1 | Onboarding: account access, tracking setup, competitor audit |
| 2 | Strategy: audience research, channel plan, creative brief |
| 3 | Launch: campaign build, creative production, QA review |
| 4 | Optimize: performance analysis, A/B tests, budget reallocation |
| Ongoing | Weekly reports, monthly strategy reviews, continuous optimization |

## Our Process

1. **AI-Generated Creative** — Design loop produces 2-3 variants per concept, vision-scored, best performers selected automatically
2. **Automated QA** — Every creative asset checked against brand guidelines via text extraction + compliance rules
3. **Public Receipts** — Every dollar spent, every result achieved, published transparently
4. **Signal Bus** — Real-time alerts on anomalies, budget thresholds, and performance milestones

## Success Metrics

${brief.goals ? `Primary goal: ${brief.goals}` : 'To be defined during discovery call.'}

| KPI | Target | Measurement |
|-----|--------|-------------|
| ROAS | ${brief.budget >= 10000 ? '3x+' : '2x+'} | Revenue / Ad Spend |
| CPA | TBD (based on discovery) | Cost per acquisition |
| CTR | Industry benchmark +20% | Click-through rate |
| Creative score | 8+/10 | AI vision scoring |

## Why Us

- **Cost:** Our AI-augmented model runs at 30-50% of traditional agency fees
- **Speed:** Creative production in hours, not weeks (design loop: 3 rounds in 15 minutes)
- **Transparency:** Every cost, every decision, every result is published
- **Accountability:** We publish our misses alongside our hits

## Terms

- 30-day notice to cancel
- Monthly invoicing via Stripe
- All creative assets delivered to client
- Weekly performance reports included

---

**Next step:** Schedule discovery call → [Book here](https://cal.com)

*"I think you ought to know I'm feeling very depressed about how good this proposal is."* — Marvin
`;

const outDir = join(process.cwd(), 'proposals');
mkdirSync(outDir, { recursive: true });
const slug = brief.client.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const outPath = join(outDir, `${slug}-proposal.md`);
writeFileSync(outPath, proposal);
console.log(`✓ Proposal saved: ${outPath}`);
console.log(`  Setup: $${totalSetup} | Monthly: $${monthlyFee} + $${brief.budget || 10000} spend`);
