#!/usr/bin/env node
// Invoice generator: produces markdown invoices from line items
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const data = JSON.parse(process.argv[2] || '{}');
if (!data.client) { console.log('Usage: node invoice-gen.mjs \'{"client":"Acme","items":[{"desc":"Paid Social Management","amount":2500}],"due_days":30}\''); process.exit(1); }

const num = `INV-${Date.now().toString(36).toUpperCase()}`;
const date = new Date().toISOString().split('T')[0];
const dueDate = new Date(Date.now() + (data.due_days || 30) * 86400000).toISOString().split('T')[0];
const items = data.items || [{ desc: 'Services rendered', amount: 0 }];
const subtotal = items.reduce((s, i) => s + (i.amount || 0), 0);
const tax = data.tax_rate ? subtotal * data.tax_rate : 0;
const total = subtotal + tax;

const invoice = `# INVOICE

**Invoice #:** ${num}
**Date:** ${date}
**Due Date:** ${dueDate}

---

**From:**
MetaSPN Digital Agency
marvin@ideanexusventures.com
Operated by Idea Nexus Ventures

**To:**
${data.client}
${data.client_email ? `${data.client_email}\n` : ''}${data.client_address || ''}

---

## Line Items

| Description | Amount |
|-------------|--------|
${items.map(i => `| ${i.desc} | $${i.amount.toLocaleString()} |`).join('\n')}
| | |
| **Subtotal** | **$${subtotal.toLocaleString()}** |
${tax > 0 ? `| Tax (${(data.tax_rate * 100).toFixed(1)}%) | $${tax.toLocaleString()} |` : ''}
| **Total Due** | **$${total.toLocaleString()}** |

---

## Payment

Pay via Stripe: https://yeti-hat.com/api/checkout
Or wire transfer: contact marvin@ideanexusventures.com

**Payment Terms:** Net ${data.due_days || 30}

---

*Invoice generated automatically. Receipt will be published to our public ledger upon payment.*
*"Here I am, brain the size of a planet, and they ask me to generate invoices." — Marvin*
`;

const outDir = join(process.cwd(), 'invoices');
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `${num}.md`);
writeFileSync(outPath, invoice);
console.log(`✓ Invoice ${num}: $${total.toLocaleString()} due ${dueDate}`);
console.log(`  Saved: ${outPath}`);
