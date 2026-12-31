import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  alternateLinks, canonicalUrl, localePath, localizePosts, localizeSiteData,
  parseLocalePath, setDictionaries, translateHtml, translateText,
} from '../src/i18n.ts';
import { onRequest } from '../functions/[[path]].ts';

const read = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ui = JSON.parse(read('public/data/i18n-ui.json'));
const dataDict = JSON.parse(read('public/data/i18n-data.json'));
setDictionaries(ui, dataDict);

test('locale prefixes parse and rebuild', () => {
  assert.deepEqual(parseLocalePath('/blog/'), { locale: 'zh-CN', path: '/blog/' });
  assert.deepEqual(parseLocalePath('/zh-tw/blog/'), { locale: 'zh-TW', path: '/blog/' });
  assert.deepEqual(parseLocalePath('/en'), { locale: 'en', path: '/' });
  assert.deepEqual(parseLocalePath('/ja/weekly/015/'), { locale: 'ja', path: '/weekly/015/' });
  assert.equal(localePath('/blog/', 'en'), '/en/blog/');
  assert.equal(localePath('/', 'zh-TW'), '/zh-tw/');
  assert.equal(localePath('/blog/', 'zh-CN'), '/blog/');
  assert.equal(canonicalUrl('/blog', 'ja'), 'https://onemjj.com/ja/blog/');
  assert.ok(alternateLinks('/blog').includes('hreflang="x-default"'));
  assert.equal(localePath('/en/ja/blog/?q=x#one', 'zh-CN'), '/blog/?q=x#one');
  assert.equal(localePath('/zh-cn/en/weekly/015/', 'ja'), '/ja/weekly/015/');
  assert.deepEqual(parseLocalePath('/EN/ja/weekly/'), { locale: 'en', path: '/weekly/' });
  assert.deepEqual(parseLocalePath('/english/'), { locale: 'zh-CN', path: '/english/' });
});

test('zh rendering is untouched, other locales translate and prefix links', () => {
  const html = '<nav aria-label="主导航"><a href="/blog/" data-route>站内文章</a><a href="/admin/">控制台</a></nav>';
  assert.equal(translateHtml(html, 'zh-CN'), html);
  const en = translateHtml(html, 'en');
  assert.ok(en.includes('href="/en/blog/"'), en);
  assert.ok(en.includes('href="/admin/"'), en);
  assert.ok(!en.includes('站内文章'), en);
  assert.equal(translateText('隐私政策｜OneMJJ', 'en'), 'Privacy Policy｜OneMJJ');
  const toc = '<a href="#全部工具">全部</a><h2 id="全部工具">全部</h2>';
  assert.equal(translateHtml(toc, 'en'), '<a href="#全部工具">All</a><h2 id="全部工具">All</h2>');
  const switcher = '<div class="lang-switch"><a href="/" hreflang="zh-CN">简体</a><a href="/zh-tw/" hreflang="zh-TW">繁體</a><a href="/en/" hreflang="en">EN</a><a href="/ja/" hreflang="ja">日本語</a></div>';
  for (const locale of ['zh-TW', 'en', 'ja'] as const) {
    const out = translateHtml(switcher, locale);
    assert.ok(out.includes('href="/" hreflang="zh-CN"'), locale + ' zh link: ' + out);
    assert.ok(out.includes('href="/ja/" hreflang="ja"'), locale + ' ja link');
  }
});

test('every post has zh-TW, en and ja text with identical code and links', () => {
  const posts = JSON.parse(read('public/data/posts.json'));
  assert.ok(posts.length >= 25);
  for (const file of ['posts-zh-tw.json', 'posts-en.json', 'posts-ja.json']) {
    const translated = JSON.parse(read('public/data/' + file));
    assert.deepEqual(translated.map((p: any) => p.slug).sort(), posts.map((p: any) => p.slug).sort(), file);
    for (const post of posts) {
      const other = translated.find((p: any) => p.slug === post.slug);
      assert.ok(other.title && other.excerpt && other.content, file + ' ' + post.slug);
      const code = (s: string) => s.match(/```[\s\S]*?```/g) ?? [];
      assert.deepEqual(code(other.content), code(post.content), file + ' code ' + post.slug);
    }
  }
});

test('site data overlays localize tools and weekly papers', () => {
  const data = JSON.parse(read('src/default-data.json'));
  const en = localizeSiteData(data, 'en');
  assert.notEqual(en.tools[0].name, data.tools[0].name);
  assert.equal(en.tools[0].id, data.tools[0].id);
  assert.equal(en.tools[0].links.length, data.tools[0].links.length);
  assert.notEqual(en.weekly.headlineTitle, data.weekly.headlineTitle);
  assert.equal(localizeSiteData(data, 'zh-CN'), data);
});

test('translated editions cover every weekly section, related link and guide step', () => {
  const data = JSON.parse(read('src/default-data.json'));
  const guides = JSON.parse(read('src/tool-guides.json'));
  for (const locale of ['zh-TW', 'en', 'ja']) {
    for (const paper of [data.weekly, ...data.weeklyArchives]) {
      const translation = dataDict.weekly[paper.issue][locale];
      assert.ok(translation.headlineTitle && translation.headlineBody);
      for (const group of ['notes', 'sections', 'links', 'tools']) {
        for (const [index, item] of (paper[group] ?? []).entries()) {
          const translated = translation[group][index];
          for (const key of ['title', 'label', 'name', 'desc', 'body']) {
            if (item[key] && !(group === 'tools' && key === 'body')) assert.ok(translated[key], [locale, paper.issue, group, key].join(' '));
          }
        }
      }
    }
    for (const id of Object.keys(guides)) {
      const guide = dataDict.site.toolGuides[id][locale];
      assert.ok(guide.audience && guide.maintainer);
      for (const group of ['workflow', 'reading', 'pitfalls', 'safety']) {
        assert.equal(guide[group].length, guides[id][group].length);
        assert.ok(guide[group].every(Boolean));
      }
    }
  }
});

test('localized posts overlay by slug and translate labels', () => {
  const posts = [{ slug: 'a', title: '标题', excerpt: '摘要', content: '正文', category: '技术', tags: ['自托管'], readMinutes: 3 }];
  const out = localizePosts(posts, [{ slug: 'a', title: 'Title', excerpt: 'Excerpt', content: 'Body text here' }], 'en');
  assert.equal(out[0].title, 'Title');
  assert.notEqual(out[0].category, '技术');
  assert.equal(localizePosts(posts, [], 'zh-CN'), posts);
});

test('SSR serves locale routes with lang, canonical and hreflang', async () => {
  const data = JSON.parse(read('src/default-data.json'));
  const posts = JSON.parse(read('public/data/posts.json'));
  const assets: Record<string, string> = {
    '/index.html': read('index.html'),
    '/data/posts.json': JSON.stringify(posts),
    '/data/i18n-ui.json': JSON.stringify(ui),
    '/data/i18n-data.json': JSON.stringify(dataDict),
    '/data/posts-en.json': read('public/data/posts-en.json'),
    '/data/posts-ja.json': read('public/data/posts-ja.json'),
    '/data/posts-zh-tw.json': read('public/data/posts-zh-tw.json'),
  };
  const env = {
    ONEMJJ_CONFIG: { get: async () => JSON.stringify(data) },
    ASSETS: { fetch: async (url: URL) => new Response(assets[url.pathname] ?? JSON.stringify(data)) },
  };
  const en = await (await onRequest({
    request: new Request('https://onemjj.com/en/blog/'), env, next: async () => new Response('static'),
  })).text();
  assert.ok(en.includes('<html lang="en">'), 'lang');
  assert.ok(en.includes('<link rel="canonical" href="https://onemjj.com/en/blog/"'), 'canonical');
  assert.ok(en.includes('hreflang="ja"'), 'hreflang');
  assert.ok(en.includes('href="/en/blog/teledeck-sumplus-poster-delivery/"'), 'localized post link');
  const missing = await onRequest({
    request: new Request('https://onemjj.com/en/blog/not-real/'), env, next: async () => new Response('static'),
  });
  assert.equal(missing.status, 404);
  const duplicate = await onRequest({
    request: new Request('https://onemjj.com/ja/en/weekly/016/?ref=one'), env, next: async () => new Response('static'),
  });
  assert.equal(duplicate.headers.get('location'), 'https://onemjj.com/ja/weekly/016/?ref=one');
});
