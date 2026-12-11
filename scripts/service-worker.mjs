import { readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const files = await readdir('dist', { recursive: true });
const assets = files
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => !f.endsWith('.map') && !f.endsWith('.DS_Store'))
  .filter((f) => f.includes('.') && f !== 'sw.js');
const version = createHash('sha256').update(assets.join('|')).digest('hex').slice(0, 12);
await writeFile(
  'dist/sw.js',
  `
const CACHE='orbit-${version}';
const ASSETS=${JSON.stringify(assets.map((f) => './' + f))};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('orbit-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(caches.match(event.request,{ignoreVary:true}).then(cached=>cached||fetch(event.request).catch(()=>event.request.mode==='navigate'?caches.match('./index.html',{ignoreVary:true}):Response.error())));
});
`,
);
