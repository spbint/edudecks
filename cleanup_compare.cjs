/* eslint-disable @typescript-eslint/no-require-imports -- This inventory tool runs as CommonJS. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
async function main() {
  const records = [];
  const byHash = new Map();
  for await (const line of readline.createInterface({input: fs.createReadStream('cleanup_zip_inventory.jsonl')})) {
    if (!line.trim()) continue;
    const r = JSON.parse(line.replace(/^\uFEFF/, '')); records.push(r);
    let s = byHash.get(r.sha256); if (!s) byHash.set(r.sha256, s = new Set()); s.add(r.archive);
  }
  const local = new Map();
  const root = process.cwd();
  for (const r of records) {
    if (local.has(r.path)) continue;
    const file = path.resolve(root, r.path);
    if (!file.startsWith(root + path.sep)) { local.set(r.path, null); continue; }
    try {
      const st = fs.statSync(file); if (!st.isFile()) { local.set(r.path, null); continue; }
      local.set(r.path, crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'));
    } catch { local.set(r.path, null); }
  }
  const localHashes = new Set([...local.values()].filter(Boolean));
  function walk(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
      if (e.isDirectory()) {
        if (!['.git','.next','node_modules'].includes(e.name)) walk(path.join(dir,e.name));
      } else if (e.isFile() && /\.(pdf|docx?|pptx?|xlsx?|epub)$/i.test(e.name)) {
        try { localHashes.add(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,e.name))).digest('hex')); } catch {}
      }
    }
  }
  walk(root);
  const summaries = new Map(); const uniqueResources = []; const unmatched = [];
  for (const r of records) {
    let s = summaries.get(r.archive); if (!s) summaries.set(r.archive, s = {entries:0, samePath:0, otherArchive:0, unique:0, uniqueResources:0});
    s.entries++;
    if (local.get(r.path) === r.sha256) s.samePath++;
    else if (byHash.get(r.sha256).size > 1 || localHashes.has(r.sha256)) s.otherArchive++;
    else {
      s.unique++;
      unmatched.push(r);
      if ((/\.(pdf|docx?|pptx?|xlsx?|epub)$/i.test(r.path) || /(^|\/)(worksheets?|resources?|lessons?|curriculum)\//i.test(r.path)) && !/(^|\/)(node_modules|\.next|\.git)\//i.test(r.path)) {
        s.uniqueResources++; uniqueResources.push(r);
      }
    }
  }
  fs.writeFileSync('cleanup_zip_comparison.json', JSON.stringify({summaries:Object.fromEntries(summaries),uniqueResources}, null, 2));
  fs.writeFileSync('cleanup_zip_unmatched.jsonl', unmatched.map(r=>JSON.stringify(r)).join('\n')+'\n');
  console.log(JSON.stringify(Object.fromEntries(summaries), null, 2));
}
main().catch(e => {console.error(e); process.exitCode = 1});
