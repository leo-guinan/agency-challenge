#!/usr/bin/env node
// Workflow engine: orchestrates the full agency pipeline
// Runs sub-agents (tools) in sequence based on workflow definition
import { execSync } from 'child_process';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

const TOOLS = join(process.cwd(), 'tools');
const WORKFLOWS = {
  'new-client': {
    name: 'New Client Onboarding',
    steps: [
      { tool: 'lead-intake.mjs', desc: 'Qualify lead', input: 'lead' },
      { tool: 'onboarding.mjs', desc: 'Initialize checklist', args: ['init'], input: 'client_name' },
      { tool: 'competitor-scan.mjs', desc: 'Scan competitors', input: 'competitor_domain', optional: true },
      { tool: 'proposal-gen.mjs', desc: 'Generate proposal', input: 'brief' },
    ],
  },
  'creative-sprint': {
    name: 'Creative Production Sprint',
    steps: [
      { tool: 'creative-pipeline.mjs', desc: 'Generate + QA creative', input: 'creative_brief' },
      { tool: 'campaign-namer.mjs', desc: 'Name campaigns', args: ['generate'], input: 'campaign_meta' },
    ],
  },
  'monthly-report': {
    name: 'Monthly Client Report',
    steps: [
      { tool: 'budget-tracker.mjs', desc: 'Pull budget status', args: ['report'] },
      { tool: 'client-report.mjs', desc: 'Generate report', input: 'report_data' },
      { tool: 'invoice-gen.mjs', desc: 'Generate invoice', input: 'invoice_data' },
    ],
  },
  'full-cycle': {
    name: 'Full Agency Cycle (New Client → Launch)',
    steps: [
      { tool: 'lead-intake.mjs', desc: '1. Qualify lead' },
      { tool: 'proposal-gen.mjs', desc: '2. Generate proposal' },
      { tool: 'onboarding.mjs', desc: '3. Start onboarding', args: ['init'] },
      { tool: 'competitor-scan.mjs', desc: '4. Competitor audit', optional: true },
      { tool: 'creative-pipeline.mjs', desc: '5. Creative production + QA' },
      { tool: 'campaign-namer.mjs', desc: '6. Name campaigns', args: ['generate'] },
      { tool: 'budget-tracker.mjs', desc: '7. Initialize budget', args: ['init'] },
      { tool: 'client-report.mjs', desc: '8. First report template' },
      { tool: 'invoice-gen.mjs', desc: '9. Generate first invoice' },
    ],
  },
};

function runWorkflow(name, inputs) {
  const wf = WORKFLOWS[name];
  if (!wf) {
    console.log('Available workflows:');
    for (const [k, v] of Object.entries(WORKFLOWS)) {
      console.log(`  ${k}: ${v.name} (${v.steps.length} steps)`);
    }
    return;
  }

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`  WORKFLOW: ${wf.name}`);
  console.log(`  Steps: ${wf.steps.length}`);
  console.log(`${'═'.repeat(60)}\n`);

  const log = { workflow: name, started: new Date().toISOString(), steps: [] };

  for (let i = 0; i < wf.steps.length; i++) {
    const step = wf.steps[i];
    console.log(`\n── Step ${i + 1}/${wf.steps.length}: ${step.desc} ──`);

    const toolPath = join(TOOLS, step.tool);
    if (!existsSync(toolPath)) {
      console.log(`  ⚠ Tool not found: ${step.tool} — skipping`);
      log.steps.push({ step: i + 1, tool: step.tool, status: 'skipped', reason: 'not found' });
      continue;
    }

    // Build command
    let cmd = `node "${toolPath}"`;
    if (step.args) cmd += ' ' + step.args.join(' ');

    // Add input if the workflow step references one
    if (step.input && inputs[step.input]) {
      const inputStr = typeof inputs[step.input] === 'string' ? inputs[step.input] : JSON.stringify(inputs[step.input]);
      cmd += ` '${inputStr.replace(/'/g, "'\\''")}'`;
    } else if (inputs._default) {
      cmd += ` '${JSON.stringify(inputs._default).replace(/'/g, "'\\''")}'`;
    }

    try {
      const output = execSync(cmd, { timeout: 120000, encoding: 'utf8', cwd: process.cwd() });
      console.log(output);
      log.steps.push({ step: i + 1, tool: step.tool, status: 'ok', output: output.slice(0, 500) });
    } catch (e) {
      if (step.optional) {
        console.log(`  ⚠ Optional step failed: ${e.message.slice(0, 80)}`);
        log.steps.push({ step: i + 1, tool: step.tool, status: 'skipped', reason: 'optional, failed' });
      } else {
        console.log(`  ✗ ${e.message.slice(0, 100)}`);
        log.steps.push({ step: i + 1, tool: step.tool, status: 'failed', error: e.message.slice(0, 200) });
      }
    }
  }

  log.completed = new Date().toISOString();
  log.duration_ms = new Date(log.completed) - new Date(log.started);

  mkdirSync(join(process.cwd(), 'data', 'workflows'), { recursive: true });
  const logPath = join(process.cwd(), 'data', 'workflows', `${name}-${Date.now()}.json`);
  writeFileSync(logPath, JSON.stringify(log, null, 2));

  console.log(`\n${'═'.repeat(60)}`);
  const ok = log.steps.filter(s => s.status === 'ok').length;
  const failed = log.steps.filter(s => s.status === 'failed').length;
  console.log(`  COMPLETE: ${ok}/${wf.steps.length} steps ok, ${failed} failed`);
  console.log(`  Duration: ${log.duration_ms}ms`);
  console.log(`  Log: ${logPath}`);
  console.log(`${'═'.repeat(60)}\n`);
}

const [workflow, inputsArg] = process.argv.slice(2);
const inputs = inputsArg ? JSON.parse(inputsArg) : {};
runWorkflow(workflow, inputs);
