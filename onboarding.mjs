#!/usr/bin/env node
// Client onboarding checklist: tracks setup tasks, alerts on blockers
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const DB_DIR = join(process.cwd(), 'data', 'clients');
mkdirSync(DB_DIR, { recursive: true });

const CHECKLIST = [
  { id: 'access_ad_accounts', phase: 'setup', task: 'Get ad platform access (Meta/Google/TikTok)', agent: 'media', human: true },
  { id: 'tracking_pixels', phase: 'setup', task: 'Install tracking pixels on client website', agent: 'tech', human: true },
  { id: 'brand_assets', phase: 'setup', task: 'Collect brand assets (logo, fonts, colors, guidelines)', agent: 'creative', human: false },
  { id: 'competitor_audit', phase: 'research', task: 'Run competitor analysis', agent: 'research', human: false },
  { id: 'audience_research', phase: 'research', task: 'Define target audience segments', agent: 'strategy', human: false },
  { id: 'channel_strategy', phase: 'strategy', task: 'Create channel strategy document', agent: 'strategy', human: true },
  { id: 'creative_brief', phase: 'strategy', task: 'Write creative brief', agent: 'creative', human: true },
  { id: 'budget_plan', phase: 'strategy', task: 'Create budget allocation plan', agent: 'finance', human: true },
  { id: 'kpis_defined', phase: 'strategy', task: 'Define KPIs and success metrics', agent: 'analytics', human: true },
  { id: 'creative_v1', phase: 'production', task: 'Generate first round of creative assets', agent: 'design', human: false },
  { id: 'creative_qa', phase: 'production', task: 'QA check all creative against brand rules', agent: 'qa', human: false },
  { id: 'creative_approved', phase: 'production', task: 'Client approves creative', agent: 'account', human: true },
  { id: 'campaigns_built', phase: 'launch', task: 'Build campaigns in ad platforms', agent: 'media', human: false },
  { id: 'campaigns_reviewed', phase: 'launch', task: 'Review campaign structure and targeting', agent: 'qa', human: true },
  { id: 'launch_approved', phase: 'launch', task: 'Client approves launch', agent: 'account', human: true },
  { id: 'campaigns_live', phase: 'launch', task: 'Launch campaigns', agent: 'media', human: false },
  { id: 'monitoring_setup', phase: 'post-launch', task: 'Set up performance monitoring and alerts', agent: 'analytics', human: false },
  { id: 'report_template', phase: 'post-launch', task: 'Create reporting template', agent: 'analytics', human: false },
  { id: 'first_report', phase: 'post-launch', task: 'Deliver first performance report', agent: 'reporting', human: false },
];

function getClient(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const path = join(DB_DIR, `${slug}.json`);
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'));
  return { name, slug, created: new Date().toISOString(), tasks: {} };
}

function saveClient(client) {
  writeFileSync(join(DB_DIR, `${client.slug}.json`), JSON.stringify(client, null, 2));
}

const cmds = {
  init(args) {
    const client = getClient(args.client);
    CHECKLIST.forEach(t => { if (!client.tasks[t.id]) client.tasks[t.id] = { status: 'pending' }; });
    saveClient(client);
    console.log(`✓ Onboarding initialized for ${args.client} (${CHECKLIST.length} tasks)`);
  },

  complete(args) {
    const client = getClient(args.client);
    if (!client.tasks[args.task]) { console.error(`Unknown task: ${args.task}`); return; }
    client.tasks[args.task] = { status: 'done', completed: new Date().toISOString(), note: args.note || '' };
    saveClient(client);
    const item = CHECKLIST.find(t => t.id === args.task);
    console.log(`✓ Completed: ${item?.task || args.task}`);
  },

  block(args) {
    const client = getClient(args.client);
    if (!client.tasks[args.task]) { console.error(`Unknown task: ${args.task}`); return; }
    client.tasks[args.task] = { status: 'blocked', reason: args.reason || 'unknown', blocked_at: new Date().toISOString() };
    saveClient(client);
    console.log(`🚫 Blocked: ${args.task} — ${args.reason || 'no reason given'}`);
  },

  status(args) {
    const client = getClient(args.client);
    let done = 0, pending = 0, blocked = 0;
    const phases = {};

    for (const t of CHECKLIST) {
      const s = client.tasks[t.id]?.status || 'pending';
      if (s === 'done') done++;
      else if (s === 'blocked') blocked++;
      else pending++;

      if (!phases[t.phase]) phases[t.phase] = [];
      const icon = s === 'done' ? '✅' : s === 'blocked' ? '🚫' : t.human ? '👤' : '🤖';
      phases[t.phase].push(`  ${icon} ${t.task}${s === 'blocked' ? ' — BLOCKED: ' + (client.tasks[t.id]?.reason || '') : ''}`);
    }

    console.log(`\n📋 ${client.name} Onboarding: ${done}/${CHECKLIST.length} complete (${blocked} blocked)\n`);
    for (const [phase, items] of Object.entries(phases)) {
      console.log(`[${phase.toUpperCase()}]`);
      items.forEach(i => console.log(i));
      console.log('');
    }
  },
};

const [cmd, ...rest] = process.argv.slice(2);
if (cmds[cmd]) {
  const args = rest.length === 1 && rest[0].startsWith('{') ? JSON.parse(rest[0]) : Object.fromEntries(rest.map(r => r.split('=')));
  cmds[cmd](args);
} else {
  console.log('Usage: node onboarding.mjs <init|complete|block|status> client=<name> [task=<id>] [reason=<text>]');
  console.log('\nTasks:');
  CHECKLIST.forEach(t => console.log(`  ${t.id} — ${t.task} [${t.agent}] ${t.human ? '(needs human)' : '(auto)'}`));
}
