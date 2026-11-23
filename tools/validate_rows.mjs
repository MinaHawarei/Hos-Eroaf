import fs from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';

const root = process.cwd();
const oldRoot = path.join(root, 'content-staging');
const rowRoot = path.resolve(process.argv[2] || path.join(oldRoot, 'row-v2'));
const sourceDerived = process.argv.includes('--source-derived');
const schema = JSON.parse(fs.readFileSync(path.join(oldRoot, 'liturgical-unit-v2.schema.json'), 'utf8'));
const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
const coptic = /[\u2C80-\u2CFF\u03E2-\u03EF]/u;
const arabic = /[\u0600-\u06FF]/u;
const nav = JSON.parse(fs.readFileSync(path.join(rowRoot, 'navigation_index.json'), 'utf8'));
const groups = new Map((nav.groups || []).map((group) => [group.id, group]));
const navIds = new Set();
const provenanceDir = path.join(rowRoot, 'provenance');
let units = 0;
let rows = 0;
const errors = [];

function skeleton(value) {
  return [...value].filter((ch) => /[\p{L}\p{M}\p{N}]/u.test(ch)).join('');
}

function collectFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const full = path.join(dir, item.name);
    return item.isDirectory() ? collectFiles(full) : item.name.endsWith('.json') ? [full] : [];
  });
}

for (const familyItems of Object.values(nav.families || {})) {
  for (const item of familyItems) {
    if (navIds.has(item.id)) errors.push(`duplicate navigation id ${item.id}`);
    navIds.add(item.id);
    if (item.showOnHome !== false) errors.push(`unit exposed as home item ${item.id}`);
    if (item.parent && !groups.has(item.parent)) errors.push(`missing parent ${item.parent} for ${item.id}`);
  }
}
for (const [family, items] of Object.entries(nav.families || {})) {
  for (const item of items) if (!item.parent) errors.push(`orphan family entry ${family}/${item.id}`);
}
for (const group of groups.values()) {
  for (const family of group.families || []) if (!nav.families?.[family]) errors.push(`group ${group.id} references absent family ${family}`);
}

const ignoredDirs = new Set(['sequences', 'provenance']);
for (const file of collectFiles(rowRoot)) {
  const rel = path.relative(rowRoot, file);
  if (ignoredDirs.has(rel.split(path.sep)[0])) continue;
  const unit = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(unit.content)) continue;
  units++;
  const provenanceFile = path.join(provenanceDir, `${unit.id}.json`);
  if (!fs.existsSync(provenanceFile)) errors.push(`${rel}: missing provenance`);
  if (unit.schemaVersion !== '2.0.0') errors.push(`${rel}: schemaVersion ${unit.schemaVersion}`);
  if (!validate(unit)) errors.push(`${rel}: schema error ${JSON.stringify(validate.errors?.slice(0, 2))}`);
  for (const block of unit.content) {
    if (!Array.isArray(block.rows)) errors.push(`${rel}: missing rows`);
    for (const row of block.rows || []) {
      rows++;
      const present = ['co', 'arCo', 'ar'].filter((key) => typeof row[key] === 'string' && row[key].length > 0);
      if (row.unresolved?.text) present.push('unresolved');
      if (!present.length) errors.push(`${rel}: empty row ${row.id}`);
      if (row.co && arabic.test(row.co) && !row.flags?.includes('language-field-script-mismatch')) errors.push(`${rel}: Arabic in co without flag ${row.id}`);
      if ((row.ar || row.arCo) && coptic.test(row.ar || row.arCo) && !row.flags?.includes('language-field-script-mismatch')) errors.push(`${rel}: Coptic in Arabic field without flag ${row.id}`);
    }
  }
  const oldPath = path.join(oldRoot, rel);
  if (!sourceDerived && fs.existsSync(oldPath)) {
    const oldUnit = JSON.parse(fs.readFileSync(oldPath, 'utf8'));
    for (const [oldKey, newKey] of [['text_co', 'co'], ['text_ar_co', 'arCo'], ['text_ar', 'ar']]) {
      const before = (oldUnit.content || []).flatMap((block) => block[oldKey] || []).join('');
      const after = (unit.content || []).flatMap((block) => (block.rows || []).map((row) => row[newKey] || '')).join('');
      if (skeleton(before) !== skeleton(after)) errors.push(`${rel}: ${newKey} letters-skeleton mismatch`);
    }
  }
}

for (const id of navIds) {
  const candidates = ['agpeya', 'feasts', 'hymns', 'liturgy', 'readings_daily', 'readings_sundays'];
  if (!candidates.some((family) => fs.existsSync(path.join(rowRoot, family, `${id}.json`)))) errors.push(`navigation id has no unit file ${id}`);
}

for (const group of groups.values()) {
  if (group.showOnHome && group.parent) errors.push(`nested group shown on home ${group.id}`);
  if (!Number.isInteger(group.order)) errors.push(`group missing integer order ${group.id}`);
}
console.log(`Validated ${units} units and ${rows} rows; ${groups.size} groups.`);
if (errors.length) {
  console.error(errors.slice(0, 100).join('\n'));
  console.error(`Total validation errors: ${errors.length}`);
  process.exitCode = 1;
}
