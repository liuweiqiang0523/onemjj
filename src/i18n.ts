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
  for (const locale of LOCALES) {
    const prefix = LOCALE_PREFIX[locale];
    if (!prefix) continue;
    if (pathname === prefix) return { locale, path: '/' };
    if (pathname.startsWith(prefix + '/')) return { locale, path: pathname.slice(prefix.length) };
  }
  return { locale: 'zh-CN', path: pathname || '/' };
}

/** Prefix a locale-less route path for a locale. */
export function localePath(path: string, locale: Locale): string {
  if (!path) return LOCALE_PREFIX[locale] || '/';
  const clean = path.startsWith('/') ? path : '/' + path;
  return LOCALE_PREFIX[locale] + clean;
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
export function languageSwitcher(path: string, current: Locale): string {
  return LOCALES.map((locale) => {
    const href = localePath(path, locale);
    const active = locale === current ? ' class="active" aria-current="true"' : '';
    return `<a href="${href}" hreflang="${locale}" lang="${locale}"${active}>${LOCALE_LABEL[locale]}</a>`;
  }).join('');
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Apply one dictionary entry. Keys may contain {0}, {1}... placeholders
 * where the source template interpolated values; captures are substituted
 * back into the translation at the same placeholder positions.
 */
function applyEntry(text: string, key: string, translation: string): string {
  if (!key.includes('{')) {
    return text.includes(key) ? text.split(key).join(translation) : text;
  }
  const parts = key.split(/\{(\d+)\}/);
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
    let result = translation;
    order.forEach((placeholder, i) => {
      result = result.split(`{${placeholder}}`).join(captures[i] ?? '');
    });
    return result;
  });
}

/** Translate a plain-text string (titles, descriptions, labels). */
export function translateText(text: string, locale: Locale): string {
  if (locale === 'zh-CN' || !text) return text;
  let result = text;
  for (const [key, entry] of sortedUiEntries) {
    const translation = entry[locale];
    if (translation) result = applyEntry(result, key, translation);
  }
  return result;
}

const NON_LOCALIZED_PREFIXES = ['/admin', '/api/', '/data/', '/assets/', '/media/', '/zh-tw/', '/en/', '/ja/'];

/**
 * Translate rendered HTML and point internal links at the locale prefix.
 * zh-CN returns the input untouched.
 */
export function translateHtml(html: string, locale: Locale): string {
  if (locale === 'zh-CN' || !html) return html;
  let result = html;
  for (const [key, entry] of sortedUiEntries) {
    const translation = entry[locale];
    if (translation) result = applyEntry(result, key, translation);
  }
  const prefix = LOCALE_PREFIX[locale];
  result = result.replace(/<a\b[^>]*href="(\/[^"]*)"[^>]*>/g, (match, href: string) => {
    // Language switcher links already carry their target locale.
    if (match.includes('hreflang=')) return match;
    if (NON_LOCALIZED_PREFIXES.some((p) => href === p.slice(0, -1) || href.startsWith(p))) return match;
    if (href === '/zh-tw' || href === '/en' || href === '/ja') return match;
    return match.replace(`href="${href}"`, `href="${prefix}${href}"`);
  });
  return result;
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
        clone[field].forEach((item: any, index: number) => applyOverlay(item, site[field][index]?.[locale]));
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
      clone.readMinutes = estimateReadMinutes(String(clone.content ?? ''), locale);
    }
    if (typeof clone.category === 'string') clone.category = translateText(clone.category, locale);
    if (Array.isArray(clone.tags)) clone.tags = clone.tags.map((tag: string) => translateText(String(tag), locale));
    return clone;
  });
}
