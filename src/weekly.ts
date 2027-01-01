import legacy from './weekly-002.json';
import latest from './weekly-003.json';
import issue004 from './weekly-004.json';
import issue005 from './weekly-005.json';
import issue006 from './weekly-006.json';
import issue018 from './weekly-018.json';
import issue017 from './weekly-017.json';
import issue016 from './weekly-016.json';
import issue015 from './weekly-015.json';
import issue014 from './weekly-014.json';
import issue013 from './weekly-013.json';
import issue012 from './weekly-012.json';
import issue011 from './weekly-011.json';
import issue010 from './weekly-010.json';
import issue009 from './weekly-009.json';
import issue008 from './weekly-008.json';
import issue007 from './weekly-007.json';
import originals from './weekly-originals.json';
import type { SiteData, Weekly } from './data';

const issues: Record<string, Weekly> = Object.fromEntries([
 legacy, latest, issue004, issue005, issue006, issue007, issue008, issue009, issue010,
 issue011, issue012, issue013, issue014, issue015, issue016, issue017, issue018,
].map(paper => [paper.issue, paper]));

function refreshIssue(paper: Weekly) {
 const previous = originals[paper.issue as keyof typeof originals];
 const current = issues[paper.issue];
 if (!previous || !current || paper.date !== current.date || paper.headlineTag !== current.headlineTag ||
     paper.headlineTitle !== previous.headlineTitle || paper.headlineBody !== previous.headlineBody) return;
 if ('firstSection' in previous) {
  const section = paper.sections?.[0];
  if (!section || section.title !== previous.firstSection.title || section.body !== previous.firstSection.body || !current.sections) return;
  Object.assign(section, current.sections[0]);
 }
 paper.headlineTitle = current.headlineTitle;
 paper.headlineBody = current.headlineBody;
}

/** Read-time promotion only: no KV writes, exact known editorial fields, admin 003 edits win. */
export function promoteWeekly<T extends Record<string, any>>(data: T): T {
 const w = data.weekly;
 if (w) refreshIssue(w);
 for (const archive of data.weeklyArchives ?? []) refreshIssue(archive);
 if (w && !w.sections && !w.tools && !w.notes
  && Object.keys(w).every(key => key in legacy)
  && (!w.updated || w.updated === legacy.updated)
  && (!w.archiveNotice || w.archiveNotice === legacy.archiveNotice)
  && ['issue', 'date', 'headlineTag', 'headlineTitle', 'headlineBody'].every(key => w[key] === (legacy as Record<string, any>)[key])) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(latest),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '002') ? archives : [...archives, { ...structuredClone(w), tools: structuredClone((data.tools ?? []).slice(0, 8)), notes: structuredClone(data.notes ?? []) }],
  });
 }
 // Match the complete known 003 snapshot, including sections; unknown custom fields win.
 const current = data.weekly;
 const equal = (a: any, b: any): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && equal(a[k], b[k]));
 };
 if (equal(current, latest)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue004),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '003') ? archives : [...archives, structuredClone(current)],
  });
 }
 if (equal(data.weekly, issue004)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue005),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '004') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue005)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue006),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '005') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue006)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue007),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '006') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue007)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue008),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '007') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue008)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue009),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '008') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue009)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue010),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '009') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue010)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue011),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '010') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue011)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue012),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '011') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue012)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue013),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '012') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue013)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue014),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '013') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue014)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue015),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '014') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue015)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue016),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '015') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue016)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue017),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '016') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 if (equal(data.weekly, issue017)) {
  const archives = data.weeklyArchives ?? [];
  Object.assign(data, {
   weekly: structuredClone(issue018),
   weeklyArchives: archives.some((a: Weekly) => a.issue === '017') ? archives : [...archives, structuredClone(data.weekly)],
  });
 }
 return data;
}

export function weeklyForPath(data: SiteData, path: string): Weekly | undefined {
 const clean = path.replace(/\/+$/, '');
 const current = data.weekly;
 const currentPaper = current && !current.sections ? { ...current, tools: current.tools ?? data.tools.slice(0, 8), notes: current.notes ?? data.notes } : current;
 if (clean === '/weekly') return currentPaper;
 if (clean === '/weekly/002') return data.weeklyArchives?.find(w => w.issue === '002') ?? (current?.issue === '002' ? currentPaper : legacy);
 if (clean === '/weekly/004') return data.weeklyArchives?.find(w => w.issue === '004') ?? (current?.issue === '004' ? currentPaper : issue004);
 if (clean === '/weekly/005') return data.weeklyArchives?.find(w => w.issue === '005') ?? (current?.issue === '005' ? currentPaper : issue005);
 if (clean === '/weekly/006') return data.weeklyArchives?.find(w => w.issue === '006') ?? (current?.issue === '006' ? currentPaper : issue006);
 if (clean === '/weekly/007') return data.weeklyArchives?.find(w => w.issue === '007') ?? (current?.issue === '007' ? currentPaper : issue007);
 if (clean === '/weekly/008') return data.weeklyArchives?.find(w => w.issue === '008') ?? (current?.issue === '008' ? currentPaper : issue008);
 if (clean === '/weekly/009') return data.weeklyArchives?.find(w => w.issue === '009') ?? (current?.issue === '009' ? currentPaper : issue009);
 if (clean === '/weekly/010') return data.weeklyArchives?.find(w => w.issue === '010') ?? (current?.issue === '010' ? currentPaper : issue010);
 if (clean === '/weekly/011') return data.weeklyArchives?.find(w => w.issue === '011') ?? (current?.issue === '011' ? currentPaper : issue011);
 if (clean === '/weekly/012') return data.weeklyArchives?.find(w => w.issue === '012') ?? (current?.issue === '012' ? currentPaper : issue012);
 if (clean === '/weekly/013') return data.weeklyArchives?.find(w => w.issue === '013') ?? (current?.issue === '013' ? currentPaper : issue013);
 if (clean === '/weekly/014') return data.weeklyArchives?.find(w => w.issue === '014') ?? (current?.issue === '014' ? currentPaper : issue014);
 if (clean === '/weekly/015') return data.weeklyArchives?.find(w => w.issue === '015') ?? (current?.issue === '015' ? currentPaper : issue015);
 if (clean === '/weekly/016') return data.weeklyArchives?.find(w => w.issue === '016') ?? (current?.issue === '016' ? currentPaper : issue016);
 if (clean === '/weekly/017') return data.weeklyArchives?.find(w => w.issue === '017') ?? (current?.issue === '017' ? currentPaper : issue017);
 if (clean === '/weekly/003') return data.weeklyArchives?.find(w => w.issue === '003') ?? (current?.issue === '003' ? currentPaper : latest);
 return undefined;
}
export const weeklyTitle = (w: Weekly) => `第${w.issue}期 · ${w.headlineTitle}｜OneMJJ 小报`;
const esc = (v: unknown) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export function renderWeeklyPaper(data: SiteData, path: string): string {
 const w = weeklyForPath(data, path);
 if (!w) return '<section class="empty glass"><h1>404 · 小报未找到</h1><a href="/weekly/" data-route>返回最新一期</a></section>';
 const archived = /^\/weekly\/(002|003|004|005|006|007|008|009|010|011|012|013|014|015|016|017)\/?$/.test(path);
 return `<section class="weekly">
 <header><div><span class="issue-label">ONE MJJ WEEKLY</span><h1>OneMJJ 小报</h1><p>工具、选型与低维护生存手册。</p></div><code>ISSUE ${esc(w.issue)}<br/><time datetime="${esc(w.date)}">${esc(w.date.replaceAll('-', '.'))}</time></code></header>
 ${w.archiveNotice ? `<p class="archive-notice">${esc(w.archiveNotice)}${w.updated ? ` 本次仅修正文案；最后更新：${esc(w.updated)}，未重新实测历史优惠或服务状态。` : ''}</p>` : `<p>本期发布：${esc(w.date)} · 实用选型与验收，不提供实时优惠或行情。</p>`}
 <article class="headline"><span>${esc(w.headlineTag)}</span><h2>${esc(w.headlineTitle)}</h2><p>${esc(w.headlineBody)}</p></article>
 ${w.sections ? `<div class="notes">${w.sections.map(s => `<article class="note-card"><h2>${esc(s.title)}</h2>${s.body.split('\n').filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</article>`).join('')}</div><p><a href="/solutions/" data-route>打开自托管方案向导 →</a></p>` : ''}
 ${w.tools ? `<div class="grid tools-grid paper">${w.tools.map(t => `<a class="tool-card" href="/tools/${encodeURIComponent(t.id)}/" data-route><span class="tool-icon">${esc(t.icon)}</span><span class="tool-name">${esc(t.name)}</span><small>${esc(t.desc)}</small>${t.badge ? `<em>${esc(t.badge)}</em>` : ''}</a>`).join('')}</div>` : ''}
 ${w.notes ? `<div class="notes">${w.notes.map(n => `<details class="note-card"><summary><span>${esc(n.tag)}</span><h3>${esc(n.title)}</h3></summary><div class="note-body">${n.body.split('\n').map(p => p.trim()).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</div></details>`).join('')}</div>` : ''}
 ${w.links ? `<p>${w.links.map(l => `<a href="${esc(l.url)}"${l.url.startsWith('/') ? ' data-route' : ' target="_blank" rel="noopener noreferrer"'}>${esc(l.label)}</a>`).join(' · ')}</p>` : ''}
 <nav aria-label="小报归档">${archived ? '<a href="/weekly/" data-route>返回最新一期 →</a>' : '<a href="/weekly/017/" data-route>第017期归档 · 2026-12-31 →</a> · <a href="/weekly/016/" data-route>第016期归档 · 2026-12-30 →</a> · <a href="/weekly/015/" data-route>第015期归档 · 2026-12-27 →</a> · <a href="/weekly/014/" data-route>第014期归档 · 2026-12-27 →</a> · <a href="/weekly/013/" data-route>第013期归档 · 2026-12-27 →</a> · <a href="/weekly/012/" data-route>第012期归档 · 2026-12-26 →</a> · <a href="/weekly/011/" data-route>第011期归档 · 2026-12-24 →</a> · <a href="/weekly/010/" data-route>第010期归档 · 2026-12-24 →</a> · <a href="/weekly/009/" data-route>第009期归档 · 2026-12-23 →</a> · <a href="/weekly/008/" data-route>第008期归档 · 2026-12-23 →</a> · <a href="/weekly/007/" data-route>第007期归档 · 2026-12-23 →</a> · <a href="/weekly/006/" data-route>第006期归档 · 2026-12-14 →</a> · <a href="/weekly/005/" data-route>第005期归档 · 2026-11-26 →</a> · <a href="/weekly/004/" data-route>第004期归档 · 2026-11-06 →</a> · <a href="/weekly/003/" data-route>第003期归档 · 2026-10-07 →</a> · <a href="/weekly/002/" data-route>第002期归档 · 2026-08-06 →</a>'} · <a href="/" data-route>返回首页</a></nav>
 </section>`;
}
