#!/usr/bin/env node
// Budget tracker: tracks spend across campaigns, alerts on thresholds
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const DB_PATH = join(process.cwd(), 'data', 'budget.json');

function loadDB() {
  if (existsSync(DB_PATH)) return JSON.parse(readFileSync(DB_PATH, 'utf8'));
  return { campaigns: {}, alerts: [], total_budget: 0, total_spent: 0 };
}

function saveDB(db) {
  const { mkdirSync } = await import('fs');
  mkdirSync(join(process.cwd(), 'data'), { recursive: true });
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

const cmds = {
  init(args) {
    const db = loadDB();
    db.total_budget = parseInt(args.budget) || 10000;
    db.month = args.month || new Date().toISOString().slice(0, 7);
    saveDB(db);
    console.log(`✓ Budget initialized: $${db.total_budget} for ${db.month}`);
  },

  spend(args) {
    const db = loadDB();
    const { campaign, amount, channel, note } = args;
    if (!campaign || !amount) { console.error('Need: campaign, amount'); return; }
    if (!db.campaigns[campaign]) db.campaigns[campaign] = { spent: 0, entries: [] };
    const entry = { amount: parseFloat(amount), channel: channel || 'unknown', note: note || '', ts: new Date().toISOString() };
    db.campaigns[campaign].spent += entry.amount;
    db.campaigns[campaign].entries.push(entry);
    db.total_spent += entry.amount;

    // Check thresholds
    const pct = (db.total_spent / db.total_budget * 100).toFixed(1);
    if (pct >= 90) db.alerts.push({ ts: entry.ts, type: 'CRITICAL', msg: `Budget at ${pct}%` });
    else if (pct >= 75) db.alerts.push({ ts: entry.ts, type: 'WARNING', msg: `Budget at ${pct}%` });

    saveDB(db);
    console.log(`✓ $${amount} spent on ${campaign} (${channel}). Total: $${db.total_spent}/$${db.total_budget} (${pct}%)`);
    if (pct >= 75) console.log(`⚠️ ALERT: Budget at ${pct}%!`);
  },

  status() {
    const db = loadDB();
    const pct = db.total_budget ? (db.total_spent / db.total_budget * 100).toFixed(1) : 0;
    console.log(`Budget: $${db.total_spent}/$${db.total_budget} (${pct}%)`);
    console.log(`Campaigns:`);
    for (const [name, data] of Object.entries(db.campaigns)) {
      console.log(`  ${name}: $${data.spent} (${data.entries.length} entries)`);
    }
    if (db.alerts.length) {
      console.log(`\nAlerts:`);
      db.alerts.slice(-5).forEach(a => console.log(`  [${a.type}] ${a.msg}`));
    }
  },

  report() {
    const db = loadDB();
    const pct = db.total_budget ? (db.total_spent / db.total_budget * 100).toFixed(1) : 0;
    const report = {
      period: db.month || 'current',
      total_budget: db.total_budget,
      total_spent: db.total_spent,
      remaining: db.total_budget - db.total_spent,
      utilization: `${pct}%`,
      campaigns: Object.entries(db.campaigns).map(([name, data]) => ({
        name, spent: data.spent, entries: data.entries.length,
        pct_of_total: db.total_spent ? (data.spent / db.total_spent * 100).toFixed(1) + '%' : '0%',
      })),
      alerts: db.alerts.slice(-10),
    };
    console.log(JSON.stringify(report, null, 2));
  },
};

const [cmd, ...rest] = process.argv.slice(2);
if (cmds[cmd]) {
  const args = rest.length === 1 && rest[0].startsWith('{') ? JSON.parse(rest[0]) : 
    Object.fromEntries(rest.map(r => r.split('=')));
  await cmds[cmd](args);
} else {
  console.log('Usage: node budget-tracker.mjs <init|spend|status|report> [args]');
  console.log('  init budget=10000 month=2026-02');
  console.log('  spend campaign=yetihat_meta_conv amount=150 channel=meta note="Day 1 spend"');
  console.log('  status');
  console.log('  report');
}
