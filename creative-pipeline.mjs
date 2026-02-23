#!/usr/bin/env node
// Creative pipeline: brief → generate variants → score → select winners → QA check
// Combines design-loop + extract-text into a single ad creative workflow
import { execSync } from 'child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';

const BRAIN_DIR = join(process.env.HOME, 'clawd/architecture-brain');
const SKILL_DIR = join(process.env.HOME, 'Library/pnpm/global/5/.pnpm/openclaw@2026.2.19-2_@napi-rs+canvas@0.1.90_@types+express@5.0.6_hono@4.11.8_node-llama_14b61379551a9753e62583bb29a05fba/node_modules/openclaw/skills/nano-banana-pro');

const brief = JSON.parse(process.argv[2] || '{}');
if (!brief.client) {
  console.log(`Usage: node creative-pipeline.mjs '{
  "client": "Yeti Hat",
  "product": "AI agent sticker packs",
  "audience": "crypto/AI enthusiasts",
  "tone": "playful, tech-savvy",
  "formats": ["social-square", "social-story"],
  "variants": 3,
  "brand_rules": {"banned_text": ["sigil"], "required_text": []},
  "cta": "Get your agent stickers"
}'`);
  process.exit(1);
}

const FORMAT_SPECS = {
  'social-square': { res: '1K', aspect: '1:1', desc: '1080x1080 social media post' },
  'social-story': { res: '1K', aspect: '9:16', desc: '1080x1920 story/reel' },
  'banner': { res: '1K', aspect: '16:9', desc: '1920x1080 banner/header' },
  'thumbnail': { res: '1K', aspect: '1:1', desc: '512x512 thumbnail' },
};

const outDir = join(process.cwd(), 'creative', brief.client.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
mkdirSync(outDir, { recursive: true });

const formats = brief.formats || ['social-square'];
const variants = brief.variants || 3;
const results = { client: brief.client, generated: [], scored: [], passed_qa: [], failed_qa: [] };

console.log(`\n🎨 Creative Pipeline: ${brief.client}`);
console.log(`   Formats: ${formats.join(', ')} | Variants: ${variants} per format\n`);

// Phase 1: Generate
for (const format of formats) {
  const spec = FORMAT_SPECS[format] || FORMAT_SPECS['social-square'];
  console.log(`--- ${format} (${spec.desc}) ---`);

  for (let v = 1; v <= variants; v++) {
    const fname = `${format}-v${v}.png`;
    const outPath = join(outDir, fname);

    if (existsSync(outPath)) {
      console.log(`  v${v}: exists, skipping`);
      results.generated.push(fname);
      continue;
    }

    const prompt = `Professional ${spec.desc} advertisement for ${brief.product || brief.client}. Target audience: ${brief.audience || 'general'}. Tone: ${brief.tone || 'professional'}. ${brief.cta ? 'Call to action: ' + brief.cta + '.' : ''} Clean modern design, high contrast, attention-grabbing. Variant ${v} of ${variants} — ${v === 1 ? 'bold and punchy' : v === 2 ? 'minimal and elegant' : 'playful and eye-catching'}.`;

    console.log(`  v${v}: generating...`);
    try {
      execSync(`uv run "${SKILL_DIR}/scripts/generate_image.py" --prompt "${prompt.replace(/"/g, '\\"')}" --filename "${outPath}" --resolution ${spec.res}`, { timeout: 60000, encoding: 'utf8' });
      if (existsSync(outPath)) {
        console.log(`  v${v}: ✓`);
        results.generated.push(fname);
      } else {
        console.log(`  v${v}: ✗ no file`);
      }
    } catch (e) {
      console.log(`  v${v}: ✗ ${e.message.slice(0, 60)}`);
    }
  }
}

// Phase 2: QA (text extraction + brand rules)
if (brief.brand_rules && results.generated.length > 0) {
  console.log(`\n🔍 QA Check (${results.generated.length} images)...`);
  const rulesArg = JSON.stringify(brief.brand_rules).replace(/"/g, '\\"');
  try {
    const qaOutput = execSync(`node "${BRAIN_DIR}/extract-text.mjs" "${outDir}" --rules '${JSON.stringify(brief.brand_rules)}'`, { timeout: 120000, encoding: 'utf8' });
    console.log(qaOutput);

    // Parse results
    for (const line of qaOutput.split('\n')) {
      const match = line.match(/^\s+(\S+\.png): (✓|✗) "(.*)"/);
      if (match) {
        const [, file, status, text] = match;
        if (status === '✓') results.passed_qa.push({ file, text });
        else results.failed_qa.push({ file, text });
      }
    }
  } catch (e) {
    console.log(`  QA error: ${e.message.slice(0, 100)}`);
  }
}

// Summary
console.log(`\n${'='.repeat(50)}`);
console.log(`CREATIVE PIPELINE COMPLETE: ${brief.client}`);
console.log(`  Generated: ${results.generated.length}`);
console.log(`  Passed QA: ${results.passed_qa.length}`);
console.log(`  Failed QA: ${results.failed_qa.length}`);
console.log(`  Output: ${outDir}`);

writeFileSync(join(outDir, 'pipeline-results.json'), JSON.stringify(results, null, 2));
console.log(`  Results: ${join(outDir, 'pipeline-results.json')}`);
