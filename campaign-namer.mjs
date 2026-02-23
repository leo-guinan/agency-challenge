#!/usr/bin/env node
// Campaign naming convention enforcer
// Format: {client}_{platform}_{objective}_{audience}_{creative}_{date}
// Example: yetihat_meta_conv_crypto-enthusiasts_lobster-v2_20260222

const PLATFORMS = ['meta', 'google', 'tiktok', 'linkedin', 'twitter'];
const OBJECTIVES = ['aware', 'traffic', 'conv', 'retarget', 'brand'];

function generateName(opts) {
  const client = (opts.client || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const platform = PLATFORMS.includes(opts.platform) ? opts.platform : 'other';
  const objective = OBJECTIVES.includes(opts.objective) ? opts.objective : 'other';
  const audience = (opts.audience || 'broad').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
  const creative = (opts.creative || 'v1').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20);
  const date = opts.date || new Date().toISOString().split('T')[0].replace(/-/g, '');
  return `${client}_${platform}_${objective}_${audience}_${creative}_${date}`;
}

function validateName(name) {
  const parts = name.split('_');
  if (parts.length !== 6) return { valid: false, error: `Expected 6 parts, got ${parts.length}` };
  const [client, platform, objective, audience, creative, date] = parts;
  const issues = [];
  if (!PLATFORMS.includes(platform) && platform !== 'other') issues.push(`Unknown platform: ${platform}`);
  if (!OBJECTIVES.includes(objective) && objective !== 'other') issues.push(`Unknown objective: ${objective}`);
  if (!/^\d{8}$/.test(date)) issues.push(`Date should be YYYYMMDD: ${date}`);
  return { valid: issues.length === 0, parts: { client, platform, objective, audience, creative, date }, issues };
}

if (process.argv[2] === 'generate') {
  const opts = JSON.parse(process.argv[3] || '{}');
  console.log(generateName(opts));
} else if (process.argv[2] === 'validate') {
  console.log(JSON.stringify(validateName(process.argv[3] || ''), null, 2));
} else {
  console.log('Usage:');
  console.log('  node campaign-namer.mjs generate \'{"client":"Acme","platform":"meta","objective":"conv","audience":"crypto fans","creative":"lobster-v2"}\'');
  console.log('  node campaign-namer.mjs validate "acme_meta_conv_crypto-fans_lobster-v2_20260222"');
}

export { generateName, validateName };
