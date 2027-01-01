import { readFile, writeFile } from 'node:fs/promises';

const BLOG_ORIGIN = 'https://blog.onemjj.com';
const SITE_ORIGIN = 'https://onemjj.com';
const ALLOWED_CATEGORIES = new Set(['技术', '工程笔记']);
const LEGACY_BLOG_PATHS = new Set(['/blog/saferelay-telegram-private-chat-bot/']);
const SITEMAP_PATH = new URL('../public/sitemap.xml', import.meta.url);
const REQUEST_TIMEOUT_MS = 15_000;

const log = (message) => console.log(`[sync-blog] ${message}`);

function validDate(value) {
  const text = String(value ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : '';
}

function estimateReadMinutes(post) {
  const plain = String(post.content ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#>*_|~\-\[\]()]/g, ' ');
  return Math.max(1, Math.ceil(plain.length / 450));
}

function normalizeRemotePost(input) {
  const slug = String(input?.slug ?? '').trim();
  const title = String(input?.title ?? '').trim();
  const content = String(input?.content ?? '').trim();
  const category = String(input?.category ?? '').trim();
  const date = validDate(input?.createdAt);
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug) || !title || !content || !date || !ALLOWED_CATEGORIES.has(category)) return null;
  return {
    slug,
    title,
    excerpt: String(input?.excerpt ?? '').trim(),
    date,
    category,
    tags: [...new Set((Array.isArray(input?.tags) ? input.tags : [])
      .filter((tag) => typeof tag === 'string' && tag.trim())
      .map((tag) => tag.trim()))],
    readMinutes: estimateReadMinutes(input),
    content,
    origin: `${BLOG_ORIGIN}/posts/${encodeURIComponent(slug)}`,
    sourceUpdatedAt: String(input?.updatedAt ?? input?.createdAt ?? '').trim(),
    syncManaged: true,
  };
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'onemjj-site-sync/1.0' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.json();
}

function sorted(posts) {
  return [...posts].sort((a, b) => {
    const byDate = String(b?.date ?? '').localeCompare(String(a?.date ?? ''));
    return byDate || String(a?.slug ?? '').localeCompare(String(b?.slug ?? ''));
  });
}

function xmlEscape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function isManagedBlogUrl(line) {
  const match = line.match(/<loc>([^<]+)<\/loc>/);
  if (!match) return false;
  try {
    const path = new URL(match[1]).pathname;
    const bare = path.replace(/^\/(zh-tw|en|ja)(?=\/)/, '');
    return bare.startsWith('/blog/') && bare !== '/blog/' && !LEGACY_BLOG_PATHS.has(bare);
  } catch {
    return false;
  }
}

function updateSitemap(source, posts) {
  let cleaned = source.replace(/  <!-- blog-posts:start -->[\s\S]*?  <!-- blog-posts:end -->\n?/g, '');
  const lines = cleaned.split('\n').filter((line) => !isManagedBlogUrl(line));
  const blogIndex = lines.findIndex((line) => line.includes(`<loc>${SITE_ORIGIN}/blog/</loc>`));
  if (blogIndex < 0) throw new Error('sitemap is missing the /blog/ index entry');
  const locales = [['zh-CN', ''], ['zh-TW', '/zh-tw'], ['en', '/en'], ['ja', '/ja']];
  const entries = sorted(posts)
    .filter((post) => /^[a-z0-9][a-z0-9-]*$/i.test(String(post?.slug ?? '')))
    .flatMap((post) => {
      const lastmod = validDate(post.sourceUpdatedAt) || validDate(post.date);
      const alternates = locales
        .map(([lang, prefix]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${SITE_ORIGIN}${prefix}/blog/${xmlEscape(post.slug)}/"/>`)
        .join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}/blog/${xmlEscape(post.slug)}/"/>`;
      return locales.map(([, prefix]) =>
        `  <url><loc>${SITE_ORIGIN}${prefix}/blog/${xmlEscape(post.slug)}/</loc>${alternates}${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.8</priority></url>`);
    });
  lines.splice(blogIndex + 1, 0, '  <!-- blog-posts:start -->', ...entries, '  <!-- blog-posts:end -->');
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
}

const localeNames = ['zh-CN', 'zh-TW', 'en', 'ja'];
const pathFor = (lang) => new URL('../public/data/posts' + (lang === 'zh-CN' ? '' : '-' + lang.toLowerCase()) + '.json', import.meta.url);
const fields = ['title', 'excerpt', 'content'];
const complete = (entry) => fields.every(field => typeof entry?.[field] === 'string' && entry[field].trim());
const publicPost = (entry) => entry && (entry.published === undefined || entry.published === true)
  && (entry.listed === undefined || entry.listed === true) && !entry.draft && !entry.private
  && (entry.visibility === undefined || entry.visibility === 'public')
  && (entry.status === undefined || ['published', 'public'].includes(entry.status))
  && (!entry.publishAt || Date.parse(entry.publishAt) <= Date.now());

async function main() {
  const data = {};
  for (const lang of localeNames) {
    const rows = JSON.parse(await readFile(pathFor(lang), 'utf8'));
    if (!Array.isArray(rows) || new Set(rows.map(row => row.slug)).size !== rows.length) throw new Error('invalid or duplicate rows');
    data[lang] = rows;
  }
  const originals = data['zh-CN'];
  const sitemap = await readFile(SITEMAP_PATH, 'utf8');
  if (process.argv.includes('--check')) {
    const labels = JSON.parse(await readFile(new URL('../public/data/post-tags.json', import.meta.url), 'utf8'));
    const translated = tag => typeof tag === 'string' && tag.trim() && Object.hasOwn(labels, tag)
      && Array.isArray(labels[tag]) && labels[tag].length === localeNames.length
      && labels[tag].every(value => typeof value === 'string' && value.trim());
    const ready = originals.every(post => publicPost(post) && complete(post) && validDate(post.date) && Array.isArray(post.tags) && post.tags.every(translated)
      && /^[a-z0-9][a-z0-9-]*$/i.test(post.slug) && !LEGACY_BLOG_PATHS.has('/blog/' + post.slug + '/'))
      && localeNames.every(lang => data[lang].length === originals.length && originals.every(post => {
        const row = data[lang].find(item => item.slug === post.slug);
        return complete(row) && publicPost(row);
      })) && updateSitemap(sitemap, originals) === sitemap;
    console.log(ready ? 'ready' : 'pending');
    return;
  }
  if (!process.argv.includes('--sitemap')) {
    const listed = await fetchJson(BLOG_ORIGIN + '/api/posts');
    if (!Array.isArray(listed)) throw new Error('invalid source list');
    for (const post of listed) {
      if (!publicPost(post) || !ALLOWED_CATEGORIES.has(post.category) || !/^[a-z0-9][a-z0-9-]*$/i.test(post.slug)) continue;
      if (LEGACY_BLOG_PATHS.has('/blog/' + post.slug + '/') || localeNames.some(lang => data[lang].some(item => item.slug === post.slug))) continue;
      const url = BLOG_ORIGIN + '/api/posts/' + post.slug;
      const versions = await Promise.all(localeNames.map(lang => fetchJson(url + '?lang=' + lang)));
      if (!versions.every((row, index) => complete(row) && row.language === localeNames[index] && row.slug === post.slug && row.id === post.id && row.published === true && row.listed === true && publicPost(row) && row.createdAt === post.createdAt && row.updatedAt === versions[0].updatedAt && row.category === post.category)) continue;
      const source = normalizeRemotePost(versions[0]);
      if (!source) continue;
      Object.assign(source, { title: versions[0].title, content: versions[0].content, excerpt: versions[0].excerpt });
      originals.push(source);
      versions.slice(1).forEach(({ slug, title, excerpt, content }, index) => data[localeNames[index + 1]].push({ slug, title, excerpt, content }));
    }
    for (const lang of localeNames) {
      const before = await readFile(pathFor(lang), 'utf8');
      const after = JSON.stringify(data[lang], null, 2) + '\n';
      if (after !== before) await writeFile(pathFor(lang), after);
    }
  }
  const next = updateSitemap(sitemap, originals);
  if (next !== sitemap) await writeFile(SITEMAP_PATH, next);
  log('total ' + originals.length);
}

main().catch(() => {
  console.error('[sync-blog] could not verify the public article set');
  process.exitCode = 1;
});
