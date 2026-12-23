// Package only changes from the verified d379595 frontend release; AWS is not called here.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const [oldDir, newDir, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: node prepareFrontendDelta.cjs BASE_BUILD NEW_BUILD EMPTY_OUTPUT');
const digest = (file, algorithm = 'sha256') => crypto.createHash(algorithm).update(fs.readFileSync(file)).digest('hex');
function tree(dir, prefix = '') {
  const result = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = prefix + entry.name;
    assert(!entry.isSymbolicLink());
    if (entry.isDirectory()) Object.assign(result, tree(path.join(dir, entry.name), name + '/'));
    else { assert(entry.isFile()); result[name] = digest(path.join(dir, entry.name)); }
  }
  return result;
}
const old = tree(oldDir), current = tree(newDir);
const ngsw = JSON.parse(fs.readFileSync(path.join(newDir, 'ngsw.json'), 'utf8'));
for (const [url, hash] of Object.entries(ngsw.hashTable)) {
  assert.equal(digest(path.join(newDir, url.slice(1)), 'sha1'), hash, url);
}
const copied = Object.keys(current).filter(name => current[name] !== old[name]);
const unchanged = Object.keys(current).filter(name => current[name] === old[name]);
fs.mkdirSync(output);
for (const name of copied) {
  const dest = path.join(output, 'frontend-delta', name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(newDir, name), dest);
}
fs.writeFileSync(path.join(output, 'frontend-manifest.json'), JSON.stringify({ base: '/releases/d379595', revision: 'e9729df', current, copied, unchanged }, null, 2));
console.log(`PASS manifest: ${Object.keys(current).length} files, ${copied.length} changed, ${unchanged.length} reusable, ${Object.keys(ngsw.hashTable).length} verified service-worker hashes`);
