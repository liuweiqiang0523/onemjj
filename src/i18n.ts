/**
 * Four-language layer for OneMJJ.
 *
 * Simplified Chinese stays at the root paths it has always had. The other
 * locales live under a prefix: /zh-tw/, /en/, /ja/.
 *
 * Dictionaries are static JSON under /data/ (i18n-ui.json, i18n-data.json)
 * fetched only for non-zh locales, so the zh bundle and payload are
 * unchanged. Callers load them and hand them to setDictionaries() before
 * rendering; every helper below is a no-op for zh-CN.
 */

import { escapeHtml, renderMarkdown } from './markdown';
import anchors from './post-anchors.json';

export type Locale = 'zh-CN' | 'zh-TW' | 'en' | 'ja';
export type TranslatedLocale = Exclude<Locale, 'zh-CN'>;

export const LOCALES: Locale[] = ['zh-CN', 'zh-TW', 'en', 'ja'];

export const LOCALE_PREFIX: Record<Locale, string> = {
  'zh-CN': '',
  'zh-TW': '/zh-tw',
  en: '/en',
  ja: '/ja',
};

export const LOCALE_LABEL: Record<Locale, string> = {
  'zh-CN': '简体',
  'zh-TW': '繁體',
  en: 'EN',
  ja: '日本語',
};

export const OG_LOCALE: Record<Locale, string> = {
  'zh-CN': 'zh_CN',
  'zh-TW': 'zh_TW',
  en: 'en_US',
  ja: 'ja_JP',
};

type UiDictionary = Record<string, Partial<Record<TranslatedLocale, string>>>;
type DataDictionary = { site?: any; weekly?: any };

let uiDictionary: UiDictionary = {};
let dataDictionary: DataDictionary = {};
let sortedUiEntries: [string, Partial<Record<TranslatedLocale, string>>][] = [];

export function setDictionaries(ui: unknown, data: unknown): void {
  uiDictionary = ui && typeof ui === 'object' ? (ui as UiDictionary) : {};
  dataDictionary = data && typeof data === 'object' ? (data as DataDictionary) : {};
  // Longest keys first so whole-template entries win over the short
  // strings contained in them.
  sortedUiEntries = Object.entries(uiDictionary).sort((a, b) => b[0].length - a[0].length);
}

export function hasDictionaries(): boolean {
  return sortedUiEntries.length > 0;
}

/** Split a pathname into its locale and the locale-less route path. */
export function parseLocalePath(pathname: string): { locale: Locale; path: string } {
  const prefixes = pathname.match(/^(?:\/(?:zh-cn|zh-tw|en|ja)(?=\/|$))+/i)?.[0] ?? '';
  const first = prefixes.split('/')[1]?.toLowerCase();
  const locale = LOCALES.find(item => LOCALE_PREFIX[item] === '/' + first) ?? 'zh-CN';
  return { locale, path: pathname.slice(prefixes.length).replace(/^\/+/, '/') || '/' };
}

/** Prefix a locale-less route path for a locale. */
export function localePath(path: string, locale: Locale): string {
  if (!path) return LOCALE_PREFIX[locale] || '/';
  const clean = path.startsWith('/') ? path : '/' + path;
  const route = clean.split(/[?#]/)[0];
  return LOCALE_PREFIX[locale] + parseLocalePath(route).path + clean.slice(route.length);
}

export function canonicalUrl(path: string, locale: Locale): string {
  const clean = path.replace(/\/+$/, '') || '/';
  return 'https://onemjj.com' + localePath(clean === '/' ? '/' : clean + '/', locale);
}

/** hreflang alternates for a locale-less route path. */
export function alternateLinks(path: string): string {
  const links = LOCALES.map(
    (locale) => `<link rel="alternate" hreflang="${locale}" href="${canonicalUrl(path, locale)}" />`,
  );
  links.push(`<link rel="alternate" hreflang="x-default" href="${canonicalUrl(path, 'zh-CN')}" />`);
  return links.join('\n  ');
}

/** Language switcher links (full page loads so SSR and data match). */
export function languageSwitcher(path: string, current: Locale, suffix = ''): string {
  const labels = { 'zh-CN': '切换语言', 'zh-TW': '切換語言', en: 'Switch language', ja: '言語を切り替える' };
  const names = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語' };
  const links = LOCALES.map((locale) => {
    const href = escapeHtml(localePath(path, locale) + suffix);
    const active = locale === current ? ' class="active" aria-current="true"' : '';
    return `<a href="${href}" hreflang="${locale}" lang="${locale}" aria-label="${names[locale]}"${active}>${LOCALE_LABEL[locale]}</a>`;
  }).join('');
  return `<div class="lang-switch" role="group" aria-label="${labels[current]}">${links}</div>`;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Apply one dictionary entry. Keys may contain {0}, {1}... placeholders
 * where the source template interpolated values; captures are substituted
 * back into the translation at the same placeholder positions.
 */
function applyEntry(text: string, key: string, translation: string): string {
  if (key === '全部') return text.replaceAll('>全部<', '>' + translation + '<');
  if (!key.includes('{')) {
    return text.includes(key) ? text.split(key).join(translation) : text;
  }
  if (key.startsWith('{0}')) {
    key = key.slice(3);
    translation = translation.replace('{0}', '');
  }
  const parts = key.split(/\{(\d+)\}/);
  if (parts.some((part, index) => index % 2 === 0 && part && !text.includes(part))) return text;
  // parts: [static, index, static, index, ..., static]
  let pattern = '';
  const order: number[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    if (i % 2 === 0) {
      pattern += escapeRegExp(parts[i]);
    } else {
      order.push(Number(parts[i]));
      const isLast = i === parts.length - 2 && parts[parts.length - 1] === '';
      // A trailing placeholder captures the rest; translations keep it
      // last, so document order is preserved.
      pattern += isLast ? '([\\s\\S]*)' : '([\\s\\S]*?)';
    }
  }
  const regex = new RegExp(pattern, 'g');
  return text.replace(regex, (_match, ...captures: string[]) => {
    return translation.replace(/\{(\d+)\}/g, (_token, index) => captures[order.indexOf(Number(index))] ?? '');
  });
}

/** Translate a plain-text string (titles, descriptions, labels). */
export function translateText(text: string, locale: Locale): string {
  if (locale === 'zh-CN' || !text) return text;
  if (uiDictionary[text]?.[locale]) return uiDictionary[text][locale]!;
  let result = text;
  for (const [key, entry] of sortedUiEntries) {
    const translation = entry[locale];
    if (translation) result = applyEntry(result, key, translation);
  }
  return result;
}

export function localizeLinks(html: string, locale: Locale): string {
  return html.replace(/<a\b[^>]*?\shref="(?:https:\/\/onemjj\.com)?(\/[^"\s]*)"[^>]*>/g, (match, href: string) => {
    if (match.includes('hreflang=') || href.startsWith('//')) return match;
    const route = parseLocalePath(href.split(/[?#]/)[0]).path;
    if (route !== '/' && !/^\/(blog|weekly|solutions|tools|contact|about|privacy|disclaimer)(\/|$)/.test(route)) return match;
    return match.replace(/href="[^"]*"/, () => `href="${localePath(href, locale)}"`);
  });
}

export function translateHtml(html: string, locale: Locale): string {
  if (locale === 'zh-CN' || !html) return localizeLinks(html, locale);
  const protectedParts: string[] = [];
  let result = html.replace(/(<div class="post-body">)([\s\S]*?)(?=<\/div>)|((?:value|data-cat|data-copy|id|href(?=="#))=")([^"]*)(?=")|(<code[^>]*>)([^<]*)(?=<\/code>)/g,
    (match, body, markdown, attribute, value, code, command) => {
      if (code && (command === '内容介绍 · 非实时可用性监测' || command === 'curl ... | sh')) return match;
      if (attribute && (attribute === 'id="' || attribute === 'href="') && !/\p{Script=Han}/u.test(value)) return match;
      return `${body ?? attribute ?? code}\x00${protectedParts.push(markdown ?? value ?? command) - 1}\x00`;
    });
  for (const [key, entry] of sortedUiEntries) {
    const translation = entry[locale];
    if (translation && key !== '{0}：{1}。{2}') result = applyEntry(result, key, translation);
  }
  result = result.replace(/第(\d{3})期归档/g, locale === 'en' ? 'Issue $1 archive' : locale === 'ja' ? '第$1号アーカイブ' : '第$1期歸檔');
  return localizeLinks(result.replace(/\x00(\d+)\x00/g, (_token, index) => protectedParts[index]), locale);
}

function applyOverlay(target: any, overlay: any): void {
  if (!target || !overlay || typeof overlay !== 'object') return;
  for (const [key, value] of Object.entries(overlay)) {
    if (Array.isArray(value) && Array.isArray(target[key])) {
      value.forEach((item, index) => {
        if (item && typeof item === 'object') applyOverlay(target[key][index], item);
        else if (typeof item === 'string' && item) target[key][index] = item;
      });
    } else if (value && typeof value === 'object') {
      if (target[key] && typeof target[key] === 'object') applyOverlay(target[key], value);
    } else if (typeof value === 'string' && value) {
      target[key] = value;
    }
  }
}

/**
 * Localize site data (tools, scripts, notes, hero links, weekly papers)
 * in place on a clone. Overlays are keyed by tool id / weekly issue and
 * by array order for scripts, notes and hero links, so KV-edited zh data
 * keeps working; unknown entries simply stay in zh.
 */
export function localizeSiteData<T>(data: T, locale: Locale): T {
  if (locale === 'zh-CN' || !data || typeof data !== 'object') return data;
  const clone: any = structuredClone(data);
  const site = dataDictionary.site;
  if (site) {
    if (Array.isArray(clone.tools) && site.tools) {
      for (const tool of clone.tools) applyOverlay(tool, site.tools[tool?.id]?.[locale]);
    }
    for (const field of ['scripts', 'notes', 'heroLinks'] as const) {
      if (Array.isArray(clone[field]) && Array.isArray(site[field])) {
        clone[field].forEach((item: any, index: number) => {
          const overlay = site[field][index]?.[locale];
          applyOverlay(item, overlay);
          if (field === 'scripts' && item.source && overlay?.sourceLabel) item.source.label = overlay.sourceLabel;
        });
      }
    }
  }
  const weekly = dataDictionary.weekly;
  if (weekly) {
    if (clone.weekly) applyOverlay(clone.weekly, weekly[clone.weekly.issue]?.[locale]);
    if (Array.isArray(clone.weeklyArchives)) {
      for (const paper of clone.weeklyArchives) applyOverlay(paper, weekly[paper?.issue]?.[locale]);
    }
  }
  return clone;
}

/** Localized tool guide object for renderToolGuide, or undefined for zh. */
export function localizedToolGuide(id: string, locale: Locale): any | undefined {
  if (locale === 'zh-CN') return undefined;
  return dataDictionary.site?.toolGuides?.[id]?.[locale];
}

const tags: Record<string, [string, string, string]> = {
  多语言: ['多語系', 'Multilingual sites', '多言語対応'],
  自动翻译: ['自動翻譯', 'Automatic translation', '自動翻訳'],
  'AI 生图': ['AI 生圖', 'AI image generation', 'AI 画像生成'],
  依赖管理: ['相依套件管理', 'Dependencies', '依存関係の管理'],
  图像处理: ['影像處理', 'Image processing', '画像処理'],
  备份恢复: ['備份還原', 'Backup and restore', 'バックアップと復元'],
  群聊总结: ['群組摘要', 'Group chat summaries', 'グループの要約'],
  生图: ['生圖', 'Image generation', '画像生成'],
  自动化: ['自動化', 'Automation', '自動化'],
  观影档案: ['觀影紀錄', 'Viewing history', '視聴記録'],
  迁移: ['移轉', 'Migration', '移行'],
  备份: ['備份', 'Backup', 'バックアップ'],
  工程实践: ['工程實務', 'Engineering', '開発の実践'],
  共享记忆: ['共用記憶', 'Shared memory', '共有メモリ'],
  安全运维: ['安全維運', 'Secure operations', '安全な運用'],
  反向代理: ['反向代理', 'Reverse proxy', 'リバースプロキシ'],
  自动化配置: ['自動化設定', 'Configuration automation', '設定の自動化'],
  测试: ['測試', 'Testing', 'テスト'],
  小组件: ['小工具', 'Widgets', 'ウィジェット'],
  安全边界: ['安全邊界', 'Security boundaries', 'セキュリティ境界'],
  联通: ['中國聯通', 'China Unicom', '中国聯通'],
  安全审计: ['安全稽核', 'Security audit', 'セキュリティ監査'],
  隐私边界: ['隱私界線', 'Privacy boundaries', 'プライバシーの境界'],
  架构实践: ['架構實務', 'Architecture', '設計と実装'],
  安全: ['安全', 'Security', 'セキュリティ'],
  部署记录: ['部署紀錄', 'Deployment notes', 'デプロイ記録'],
};

export type LocalizedPostText = { slug: string; title: string; excerpt: string; content: string };

function estimateReadMinutes(content: string, locale: Locale): number {
  const plain = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#>*_|~\-\\[\\]()]/g, ' ');
  if (locale === 'en') {
    const words = plain.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
  }
  return Math.max(1, Math.ceil(plain.length / 450));
}

/**
 * Overlay translated title/excerpt/content onto posts by slug and
 * translate category/tag labels. Posts without a translation (newly
 * synced from the blog) keep their zh text.
 */
export function localizePosts<T extends Record<string, any>>(
  posts: T[],
  translated: LocalizedPostText[],
  locale: Locale,
): T[] {
  if (locale === 'zh-CN') return posts;
  const bySlug = new Map(translated.map((post) => [post.slug, post]));
  return posts.map((post) => {
    const overlay = bySlug.get(post.slug);
    const clone: any = { ...post };
    if (overlay) {
      clone.title = overlay.title || clone.title;
      clone.excerpt = overlay.excerpt || clone.excerpt;
      clone.content = overlay.content || clone.content;
      clone.sourceContent = post.content;
      clone.readMinutes = estimateReadMinutes(String(clone.content ?? ''), locale);
    }
    if (typeof clone.category === 'string') clone.category = translateText(clone.category, locale);
    if (Array.isArray(clone.tags)) clone.tags = clone.tags.map((tag: string) => tags[tag]?.[LOCALES.indexOf(locale) - 1] ?? translateText(String(tag), locale));
    return clone;
  });
}

export function renderPostMarkdown(post: { slug: string; content: string; sourceContent?: string }) {
  const source = post.sourceContent ? renderMarkdown(post.sourceContent).headings : [];
  const previous = anchors[post.slug as keyof typeof anchors];
  const titleAnchors = previous?.title.map(id => '<span class="post-anchor" id="' + escapeHtml(id) + '" aria-hidden="true"></span>').join('') ?? '';
  return { ...renderMarkdown(post.content, source, previous?.sections), titleAnchors };
}
