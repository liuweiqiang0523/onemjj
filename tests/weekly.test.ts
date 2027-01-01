import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weeklyForPath } from '../src/weekly.ts';
import { refreshPublicContent } from '../src/content-refresh.ts';

import { onRequest } from '../functions/[[path]].ts';
import { onRequestPost } from '../functions/api/admin.ts';
import { createHmac } from 'node:crypto';
import { onRequestGet } from '../functions/api/data.ts';
test('latest and archived SSR, API and whitelist preserve issue-specific content', async () => {
 const env = { ONEMJJ_CONFIG: { get: async () => JSON.stringify(snapshot) }, ASSETS: { fetch: async (url: URL) => new Response(url.pathname === '/index.html' ? '<title>site</title><link rel="canonical" href="https://onemjj.com/"><div id="app"></div>' : '[]') } };
 const api = await (await onRequestGet({env, request: new Request('https://onemjj.com/api/data')})).json();
 assert.equal(api.weekly.issue, '018');
 for (const [path, issue] of [['/weekly/', '018'], ['/weekly/017/', '017'], ['/weekly/017', '017'], ['/weekly/016/', '016'], ['/weekly/016', '016'], ['/weekly/015/', '015'], ['/weekly/015', '015'], ['/weekly/014/', '014'], ['/weekly/014', '014'], ['/weekly/013/', '013'], ['/weekly/013', '013'], ['/weekly/012/', '012'], ['/weekly/012', '012'], ['/weekly/011/', '011'], ['/weekly/010/', '010'], ['/weekly/009/', '009'], ['/weekly/008/', '008'], ['/weekly/007/', '007'], ['/weekly/006/', '006'], ['/weekly/005/', '005'], ['/weekly/004/', '004'], ['/weekly/003/', '003'], ['/weekly/002/', '002'], ['/weekly/002', '002']]) {
  const r = await onRequest({env, request: new Request('https://onemjj.com'+path), next: async () => new Response('static')});
  assert.equal(r.status, 200);
  const html = await r.text(); assert.ok(html.includes('ISSUE '+issue));
  assert.ok(html.includes('https://onemjj.com'+path.replace(/\/+$/, '')+'/'));
  if (issue === '002') { assert.ok(html.includes(original.headlineBody)); for (const n of notes) assert.ok(html.includes(n.title)); assert.ok(html.includes('2026-08-06')); }
  else if (issue === '015') { assert.ok(html.includes('12 张合成图')); assert.ok(html.includes('/blog/teledeck-quote-crop/')); }
  else if (issue === '016') { assert.ok(html.includes('完整摘要')); assert.ok(html.includes('/blog/teledeck-sumplus-poster-delivery/')); }
  else if (issue === '018') { assert.ok(html.includes('浏览器左下角')); assert.ok(html.includes('/blog/keep-your-place-when-switching-languages/')); }
  else if (issue === '017') { assert.ok(html.includes('当天只有一份新快照')); assert.ok(html.includes('/blog/mac-mini-four-machines/')); }
  else if (issue === '014') { assert.ok(html.includes('minimatch')); assert.ok(html.includes('/blog/teledeck-npm-audit/')); }
  else if (issue === '013') { assert.ok(html.includes('断点')); assert.ok(html.includes('/blog/teledeck-restore-and-backfill/')); }
  else if (issue === '012') { assert.ok(html.includes('4:3')); assert.ok(html.includes('第五条')); assert.ok(html.includes('/blog/teledeck-sum-poster-4-3/')); }
  else if (issue === '011') { assert.ok(html.includes('木桥')); assert.ok(html.includes('推车测试')); }
  else if (issue === '010') { assert.ok(html.includes('票价')); assert.ok(html.includes('1536×1024')); }
  else if (issue === '009') { assert.ok(html.includes('停止报名')); assert.ok(html.includes('540/540')); }
  else if (issue === '008') { assert.ok(html.includes('不点名')); assert.ok(html.includes('/blog/telegram-group-rich-reports/')); }
  else if (issue === '007') { assert.ok(html.includes('群聊总结')); assert.ok(html.includes('/blog/telegram-group-rich-reports/')); }
  else if (issue === '006') { assert.ok(html.includes('模型目录')); assert.ok(html.includes('微信兼容')); assert.ok(!html.includes('2026-08-31')); }
  else { assert.ok(html.includes('/solutions/')); assert.ok(html.includes(issue === '003' ? 'CGNAT' : issue === '004' ? '共享记忆' : '观影档案')); assert.ok(!html.includes('2026-08-31')); }
 }
 for (const path of ['/weekly/999/', '/weekly/002/extra/']) assert.equal((await onRequest({env, request:new Request('https://onemjj.com'+path), next:async()=>new Response('static')})).status,404);
});

test('authenticated admin JSON save retains editable latest sections and archived snapshot', async () => {
 const edited = refreshPublicContent(structuredClone(snapshot));
 edited.weekly.sections[0].body = '后台编辑保存的正文';
 edited.weeklyArchives[0].headlineTitle = '归档勘误';
 let stored = '';
 const payload = Buffer.from(JSON.stringify({username:'test',expires:Math.floor(Date.now()/1000)+60})).toString('base64url');
 const signature = createHmac('sha256','test-session-only').update(payload).digest('base64url');
 const env = {ADMIN_SESSION_SECRET:'test-session-only', ADMIN_PASSWORD:'configured-test-only', ONEMJJ_CONFIG:{put:async (key:string,value:string) => {assert.equal(key,'siteData'); stored=value;},get:async()=>stored}};
 const response = await onRequestPost({env,request:new Request('https://onemjj.com/api/admin',{method:'POST',headers:{'x-onemjj-admin':'1','content-type':'application/json',cookie:'__Host-onemjj_admin='+payload+'.'+signature},body:JSON.stringify({action:'save',data:edited})})});
 assert.equal(response.status,200); assert.deepEqual(JSON.parse(stored),edited);
 const readback = await onRequestGet({env,request:new Request('https://onemjj.com/api/data')});
 assert.deepEqual(await readback.json(),edited);
});
const data = JSON.parse(readFileSync(new URL('../src/default-data.json', import.meta.url), 'utf8'));
const archive = JSON.parse(readFileSync(new URL('../src/weekly-002.json', import.meta.url), 'utf8'));
const { tools, notes, ...original } = archive;
const snapshot = { ...structuredClone(data), weekly: original, tools: [...tools, ...data.tools.slice(8)], notes, weeklyArchives: [] };
test('previous editorial copy upgrades on read, including KV 002, without replacing archive corrections', () => {
 const previous = JSON.parse(readFileSync(new URL('../src/weekly-originals.json', import.meta.url), 'utf8'));
 const stored = structuredClone(snapshot);
 Object.assign(stored.weekly, previous['002']);
 assert.deepEqual(refreshPublicContent(stored), refreshPublicContent(snapshot));
 for (const paper of data.weeklyArchives.slice(1)) {
  const archived = structuredClone(paper);
  const { firstSection, ...headline } = previous[paper.issue];
  Object.assign(archived, headline);
  archived.sections[0] = firstSection;
  const record = { weeklyArchives: [archived] };
  assert.deepEqual(refreshPublicContent(record).weeklyArchives[0], paper);
  archived.sections[0].body += '勘误';
  assert.deepEqual(refreshPublicContent(record), record);
 }
});
test('Arena migration changes only the known link in the AI tool and issue 002', async () => {
 const stored = structuredClone(snapshot);
 const oldURL = 'https://lmarena.ai/';
 const findLink = (tools: any[]) => tools.find(t => t.id === 'ai-api').links.find((l: any) => l.label === 'LM Arena');
 const link = findLink(stored.tools);
 assert.equal(link.url, 'https://arena.ai/');
 assert.equal(findLink(archive.tools).url, link.url);
 assert.equal(findLink(data.weeklyArchives[0].tools).url, link.url);
 link.url = oldURL;
 const custom = { ...link, note: '自定义入口' };
 stored.tools.find((t: any) => t.id === 'ai-api').links.push(custom, { ...link, url: oldURL + 'other' });
 stored.tools[0].links.push({ ...link });
 const expected = structuredClone(stored);
 findLink(expected.tools).url = 'https://arena.ai/';
 const env = { ONEMJJ_CONFIG: { get: async () => JSON.stringify(stored) }, ASSETS: { fetch: async () => new Response('<div id="app"></div>') } };
 const api = await (await onRequestGet({ env, request: new Request('https://onemjj.com/api/data') })).json();
 assert.deepEqual(api, refreshPublicContent(expected));
 assert.equal(findLink(api.weeklyArchives[0].tools).url, 'https://arena.ai/');
 assert.equal(link.url, oldURL);
 const saved = structuredClone(api);
 findLink(saved.weeklyArchives[0].tools).url = oldURL;
 assert.deepEqual(refreshPublicContent(saved), api);
 assert.deepEqual(refreshPublicContent(api), api);
 const page = await onRequest({ env, request: new Request('https://onemjj.com/tools/ai-api/'), next: async () => new Response('static') });
 assert.match(await page.text(), /href="https:\/\/arena\.ai\/"/);
});

test('known KV 002 promotes once, snapshots full original issue and leaves unrelated data alone', () => {
 const updated = refreshPublicContent(snapshot);
 assert.equal(updated.weekly.issue, '018');
 assert.equal(updated.weekly.date, '2027-01-01');
 assert.deepEqual(updated.weeklyArchives[0], { ...original, tools: snapshot.tools.slice(0, 8), notes: snapshot.notes });
 for (const key of ['tools', 'scripts', 'notes', 'heroLinks']) assert.deepEqual(updated[key], snapshot[key]);
 assert.deepEqual(refreshPublicContent(updated), updated);
 updated.weekly.headlineBody = '后台修改后的正文';
 assert.equal(refreshPublicContent(updated).weekly.headlineBody, '后台修改后的正文');
 assert.deepEqual(snapshot.weekly, original);
 const sectionEdit = structuredClone(snapshot); sectionEdit.weekly.sections = [{title:'自定义',body:'编辑正文'}];
 assert.deepEqual(refreshPublicContent(sectionEdit), sectionEdit);
 const custom = structuredClone(snapshot); custom.weekly.headlineTitle = '自定义旧刊';
 assert.deepEqual(refreshPublicContent(custom), custom);
 assert.equal(weeklyForPath(custom, '/weekly/002/')?.headlineTitle, '自定义旧刊');
 assert.deepEqual(weeklyForPath(custom, '/weekly/')?.notes, custom.notes);
 custom.weekly.updated = '2026-10-08';
 assert.deepEqual(refreshPublicContent(custom), custom);
});
