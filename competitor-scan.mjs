#!/usr/bin/env node
// Competitor scanner: analyzes competitor web presence and ad activity
import { writeFileSync, mkdirSync } from 'fs';

const target = process.argv[2];
if (!target) { console.log('Usage: node competitor-scan.mjs "competitor.com"'); process.exit(1); }

async function scanCompetitor(domain) {
  const results = { domain, scanned: new Date().toISOString(), data: {} };

  // 1. Check website
  console.log(`Scanning ${domain}...`);
  try {
    const res = await fetch(`https://${domain}`, { redirect: 'follow', signal: AbortSignal.timeout(10000) });
    results.data.website = {
      status: res.status,
      headers: {
        server: res.headers.get('server'),
        powered_by: res.headers.get('x-powered-by'),
      },
      reachable: true,
    };
    const html = await res.text();
    // Extract meta
    const title = html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1] || '';
    const desc = html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)">/i)?.[1] || '';
    results.data.website.title = title;
    results.data.website.description = desc;
    // Detect tech
    const tech = [];
    if (html.includes('react')) tech.push('React');
    if (html.includes('next')) tech.push('Next.js');
    if (html.includes('wp-content')) tech.push('WordPress');
    if (html.includes('shopify')) tech.push('Shopify');
    if (html.includes('gtag') || html.includes('gtm')) tech.push('Google Analytics/GTM');
    if (html.includes('fbq')) tech.push('Meta Pixel');
    if (html.includes('tiktok')) tech.push('TikTok Pixel');
    results.data.website.tech = tech;
    console.log(`  Website: ${res.status} | ${title.slice(0, 50)}`);
    console.log(`  Tech: ${tech.join(', ') || 'none detected'}`);
  } catch (e) {
    results.data.website = { reachable: false, error: e.message };
    console.log(`  Website: unreachable`);
  }

  // 2. Check social presence
  const socials = {};
  for (const [platform, urlPattern] of [
    ['twitter', `https://x.com/${domain.replace(/\.com$/, '')}`],
    ['linkedin', `https://linkedin.com/company/${domain.replace(/\.com$/, '')}`],
    ['facebook', `https://facebook.com/${domain.replace(/\.com$/, '')}`],
  ]) {
    try {
      const r = await fetch(urlPattern, { redirect: 'follow', signal: AbortSignal.timeout(5000) });
      socials[platform] = { url: urlPattern, status: r.status, exists: r.status < 400 };
    } catch {
      socials[platform] = { url: urlPattern, exists: false };
    }
  }
  results.data.social = socials;
  const activeSocials = Object.entries(socials).filter(([,v]) => v.exists).map(([k]) => k);
  console.log(`  Social: ${activeSocials.join(', ') || 'none found'}`);

  // 3. Check Facebook Ad Library (page link)
  results.data.ad_library = {
    facebook: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=${domain}`,
    note: 'Manual check required — Facebook Ad Library requires browser interaction',
  };
  console.log(`  Ad Library: check manually at FB Ad Library link`);

  return results;
}

const results = await scanCompetitor(target);
const outDir = 'data/competitors';
mkdirSync(outDir, { recursive: true });
const slug = target.replace(/[^a-z0-9]+/g, '-');
writeFileSync(`${outDir}/${slug}.json`, JSON.stringify(results, null, 2));
console.log(`\n✓ Saved: ${outDir}/${slug}.json`);
