#!/usr/bin/env node
// Lead intake agent: scores and qualifies inbound leads
// Input: lead JSON (name, company, budget, services, timeline)
// Output: qualification score, recommended next step, SOW outline

const THRESHOLDS = {
  budget: { hot: 10000, warm: 3000, cold: 0 },
  timeline: { hot: 30, warm: 90, cold: 365 }, // days
  services: ['paid-social', 'paid-search', 'creative', 'strategy', 'full-service'],
};

function scoreLead(lead) {
  let score = 0;
  const notes = [];

  // Budget scoring (0-40 points)
  const budget = parseInt(lead.budget) || 0;
  if (budget >= THRESHOLDS.budget.hot) { score += 40; notes.push('Budget: HOT'); }
  else if (budget >= THRESHOLDS.budget.warm) { score += 25; notes.push('Budget: WARM'); }
  else if (budget > 0) { score += 10; notes.push('Budget: COLD'); }
  else { notes.push('Budget: UNKNOWN'); }

  // Timeline scoring (0-30 points)
  const days = parseInt(lead.timeline_days) || 999;
  if (days <= THRESHOLDS.timeline.hot) { score += 30; notes.push('Timeline: URGENT'); }
  else if (days <= THRESHOLDS.timeline.warm) { score += 20; notes.push('Timeline: NEAR'); }
  else { score += 5; notes.push('Timeline: LONG'); }

  // Service match (0-20 points)
  const services = (lead.services || []).filter(s => THRESHOLDS.services.includes(s));
  score += Math.min(services.length * 5, 20);
  if (services.length > 0) notes.push(`Services: ${services.join(', ')}`);

  // Company size signal (0-10 points)
  if (lead.company_size === 'enterprise') { score += 10; notes.push('Enterprise'); }
  else if (lead.company_size === 'mid-market') { score += 7; notes.push('Mid-market'); }
  else if (lead.company_size === 'smb') { score += 3; notes.push('SMB'); }

  // Determine tier
  let tier, action;
  if (score >= 70) { tier = 'HOT'; action = 'Schedule discovery call within 24h'; }
  else if (score >= 40) { tier = 'WARM'; action = 'Send case study + book call this week'; }
  else { tier = 'NURTURE'; action = 'Add to email drip, check back in 30 days'; }

  return { score, tier, action, notes, lead };
}

function generateSOWOutline(lead) {
  return {
    client: lead.company || lead.name,
    services: lead.services || [],
    estimated_budget: lead.budget,
    timeline: lead.timeline_days ? `${lead.timeline_days} days` : 'TBD',
    sections: [
      'Executive Summary',
      'Scope of Work',
      'Deliverables & Timeline',
      'Team & Resources',
      'Budget Breakdown',
      'Success Metrics & KPIs',
      'Terms & Conditions',
    ],
  };
}

// CLI or module
if (process.argv[2]) {
  const lead = JSON.parse(process.argv[2]);
  const result = scoreLead(lead);
  const sow = result.tier !== 'NURTURE' ? generateSOWOutline(lead) : null;
  console.log(JSON.stringify({ qualification: result, sow_outline: sow }, null, 2));
} else {
  console.log('Usage: node lead-intake.mjs \'{"name":"Acme","budget":5000,"services":["paid-social"],"timeline_days":30}\'');
}

export { scoreLead, generateSOWOutline };
