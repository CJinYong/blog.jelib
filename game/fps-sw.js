/* 성운 전선: 최전선 — 한 번 연 뒤에는 인터넷이 없어도 켜지게 한다
 * 화면을 열 때 새 파일에 닿으면 모두 새것으로, 닿지 않으면 모두 간직해 둔 것으로 연다. 새것과 옛것이 섞이면 게임이 켜지지 않기 때문이다.
 * 간직하는 일은 게임이 무사히 켜진 뒤 한꺼번에 한다. 하나라도 받지 못하면 전에 간직한 것을 그대로 둔다. */
'use strict';
const BOX = 'nf-fps', WAIT = 5000, old = new Set(); // old: 간직한 것으로 연 화면들
// 이 게임의 파일만 맡는다
const at = new URL('./', self.location).pathname;
const mine = (url) => { const u = new URL(url); if (u.origin !== self.location.origin || !u.pathname.startsWith(at)) return null; const f = u.pathname.slice(at.length) || 'index.html'; return /^(fps\.html|fps\.webmanifest|js\/[\w./-]+\.js|icons\/[\w.-]+)$/.test(f) ? at + f : null; };

// 첫 화면이 부르는 파일을 읽어 목록을 만든다. 파일이 늘어도 여기를 고칠 필요가 없다
async function keep() {
  const page = await fetch('fps.html', { cache: 'no-cache' }); if (!page.ok) return;
  const files = [...new Set([...(await page.text()).matchAll(/(?:src|href)="((?:js|icons)\/[^"?#]+|fps\.webmanifest)"/g)].map((m) => m[1]))];
  const box = await caches.open(BOX); await box.addAll(['fps.html', ...files].map((f) => new Request(at + f, { cache: 'no-cache' })));
  for (const q of await box.keys()) { const p = new URL(q.url).pathname; if (p !== at + 'fps.html' && !files.includes(p.slice(at.length))) await box.delete(q); } // 이제 쓰지 않는 파일
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'keep') e.waitUntil(keep().catch(() => {})); });
self.addEventListener('fetch', (e) => {
  const key = e.request.method === 'GET' && mine(e.request.url); if (!key) return;
  const open = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const kept = await (await caches.open(BOX)).match(key); if (!kept) return fetch(e.request);
    if (!open && old.has(e.clientId)) return kept;
    const stop = new AbortController(), late = open ? setTimeout(() => stop.abort(), WAIT) : 0;
    try { const got = await fetch(open ? key : e.request, { signal: stop.signal }); if (got.status < 500) return got; } catch (_) { /* 닿지 않는다 */ } finally { clearTimeout(late); }
    if (open) old.add(e.resultingClientId); return kept;
  })());
});
