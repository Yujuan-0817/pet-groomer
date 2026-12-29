// Copies public/ to dist/ and writes the service worker with a list of files to keep offline.
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), dist = root + 'dist/';
await rm(dist, { recursive: true, force: true });
await cp(root + 'public', dist, { recursive: true });

const skip = /^(screenshots\/|.*LICENSE)/;            // only needed online
const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter(f => f.isFile())
  .map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split('/dist/').pop().replace(/^\/+/, '')).filter(f => !skip.test(f)).sort();
const template = await readFile(root + 'scripts/sw.template.js', 'utf8'), hash = createHash('sha256').update(template);
for (const f of files) hash.update(f).update(await readFile(dist + f));
const version = hash.digest('hex').slice(0, 12), urls = files.map(f => f === 'index.html' ? '/' : '/' + f);
await writeFile(dist + 'sw.js', template.replace("'__VERSION__'", `'${version}'`).replace('__FILES__', JSON.stringify(urls)));
console.log(`Built dist/ (${files.length} offline files, version ${version})`);
