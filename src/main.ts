import { fallbackData, type Link, type Post, type SiteData, type Tool } from './data';
import { markdownToText } from './markdown';
import { renderToolGuide } from './tool-guides';
import './style.css';
import { safePublicData } from './public-data';
import { renderWeeklyPaper, weeklyForPath, weeklyTitle } from './weekly';
import { renderSolutions, bindSolutions, solutionsTitle, solutionsDescription } from './solutions';
import { legacyArticleLead, legacyArticleTitle, legacyCard, renderLegacyArticle } from './legacy-article';
import { matchesSearch, renderVerification, renderFeedback, renderPostEvidence, renderToc } from './content-evidence';
import {
  alternateLinks, canonicalUrl, OG_LOCALE, hasDictionaries, languageSwitcher, localePath, localizePosts, localizeSiteData, localizedToolGuide,
  parseLocalePath, renderPostMarkdown, setDictionaries, translateHtml, translateText, type Locale,
} from './i18n';

type Mode = 'solutions' | 'home' | 'weekly' | 'tool' | 'article' | 'privacy' | 'about' | 'contact' | 'disclaimer' | 'blog' | 'post';

const articleSlug = 'saferelay-telegram-private-chat-bot';
const contactEmail = 'liuweiqiang0523@gmail.com';
const siteUpdated = '2026-08-21';

const app = document.querySelector<HTMLDivElement>('#app')!;
const locale: Locale = parseLocalePath(window.location.pathname).locale;
const routePath = () => parseLocalePath(window.location.pathname).path;
const categoryLabels: Record<string, string> = {
  VPS: 'VPS',
  Network: '网络',
  Selfhosted: '自托管',
  Media: '媒体',
  AI: 'AI',
  Scripts: '脚本',
  Wiki: '笔记',
  Status: '状态页',
};

let siteData: SiteData = fallbackData;
let posts: Post[] = [];
let currentPost: Post | null = null;
let active = '全部';
let query = '';
let mode: Mode = 'home';
let selected: Tool = siteData.tools[0];

const escapeHtml = (value: unknown) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const safeExternalUrl = (value: string) => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
};

const toolPath = (tool: Tool) => localePath(`/tools/${encodeURIComponent(tool.id)}/`, locale);
const cats = () => ['全部', ...Array.from(new Set(siteData.tools.map(tool => tool.category)))];

function filteredTools() {
  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  return siteData.tools.filter((tool) => {
    if (active !== '全部' && tool.category !== active) return false;
    if (!normalizedQuery) return true;
    return matchesSearch(tool, normalizedQuery);
  });
}

async function loadData() {
  try {
    const response = await fetch('/api/data', { cache: 'no-store' });
    if (response.ok) siteData = safePublicData(await response.json());
  } catch {
    // Keep the bundled data available when the edge configuration is unreachable.
  }
  siteData = safePublicData(siteData);
  let translatedPosts: { slug: string; title: string; excerpt: string; content: string }[] = [];
  if (locale !== 'zh-CN') {
    try {
      const [uiRes, dataRes, postsRes] = await Promise.all([
        fetch('/data/i18n-ui.json', { cache: 'no-cache' }),
        fetch('/data/i18n-data.json', { cache: 'no-cache' }),
        fetch(`/data/posts-${locale.toLowerCase()}.json`, { cache: 'no-cache' }),
      ]);
      if (uiRes.ok && dataRes.ok) setDictionaries(await uiRes.json(), await dataRes.json());
      if (postsRes.ok) {
        const loaded = await postsRes.json();
        if (Array.isArray(loaded)) translatedPosts = loaded;
      }
    } catch {
      if (document.querySelector('#seo-content')) return;
    }
    siteData = localizeSiteData(siteData, locale);
  }
  selected = siteData.tools[0] ?? fallbackData.tools[0];
  try {
    const res = await fetch('/data/posts.json', { cache: 'no-cache' });
    if (res.ok) {
      const loaded = await res.json();
      if (Array.isArray(loaded) && (locale === 'zh-CN' || translatedPosts.length)) posts = localizePosts(loaded, translatedPosts, locale);
    }
  } catch {
    // Posts are additive; the rest of the site works without them.
  }
}

function readRoute() {
  const path = routePath().replace(/\/+$/, '') || '/';
  if (path === '/solutions') { mode = 'solutions'; return; }
  if (path === '/weekly' || path.startsWith('/weekly/')) {
    mode = 'weekly';
    return;
  }
  if (path === '/privacy') {
    mode = 'privacy';
    return;
  }
  if (path === '/about') {
    mode = 'about';
    return;
  }
  if (path === '/contact') {
    mode = 'contact';
    return;
  }
  if (path === '/disclaimer') {
    mode = 'disclaimer';
    return;
  }
  if (path === `/blog/${articleSlug}`) {
    mode = 'article';
    return;
  }
  if (path === '/blog') {
    mode = 'blog';
    return;
  }
  if (path.startsWith('/blog/')) {
    const slug = decodeURIComponent(path.slice('/blog/'.length));
    const found = posts.find(post => post.slug === slug);
    if (found) {
      currentPost = found;
      mode = 'post';
      return;
    }
  }
  if (path.startsWith('/tools/')) {
    const id = decodeURIComponent(path.slice('/tools/'.length));
    const found = siteData.tools.find(tool => tool.id === id);
    if (found) {
      selected = found;
      mode = 'tool';
      return;
    }
  }
  mode = 'home';
}

const PAGE_META: Record<string, { title: string; description: string }> = {
  solutions: {title:solutionsTitle, description:solutionsDescription},
  privacy: {
    title: '隐私政策｜OneMJJ',
    description: 'OneMJJ 隐私政策：说明本站收集哪些信息、Cookie 与第三方广告（Google AdSense）如何使用数据，以及你可以如何选择退出个性化广告。',
  },
  about: {
    title: '关于本站｜OneMJJ',
    description: '关于 OneMJJ：为什么做这个低维护自救中心、内容如何整理与更新、站点技术栈，以及站长是谁。',
  },
  contact: {
    title: '联系我们｜OneMJJ',
    description: '联系 OneMJJ：报告失效链接、内容纠错、合作与广告相关咨询的联系方式与响应时间。',
  },
  disclaimer: {
    title: '免责声明｜OneMJJ',
    description: 'OneMJJ 免责声明：外部链接、脚本命令、第三方服务与广告内容的责任边界说明。',
  },
};

function updateHead() {
  const staticMeta = PAGE_META[mode];
  const title = staticMeta
    ? staticMeta.title
    : mode === 'post' && currentPost
    ? `${currentPost.title}｜OneMJJ`
    : mode === 'blog'
    ? '文章归档｜OneMJJ'
    : mode === 'article'
    ? legacyArticleTitle + '｜OneMJJ'
    : mode === 'weekly'
    ? (weeklyForPath(siteData, routePath()) ? weeklyTitle(weeklyForPath(siteData, routePath())!) : '小报未找到｜OneMJJ')
    : mode === 'tool'
      ? `${selected.name}｜OneMJJ`
      : 'OneMJJ｜一个 MJJ 的低维护自救中心';
  const description = staticMeta
    ? staticMeta.description
    : mode === 'post' && currentPost
    ? (currentPost.excerpt || markdownToText(currentPost.content).slice(0, 150))
    : mode === 'blog'
    ? 'OneMJJ 文章归档：自托管、Telegram 机器人、Cloudflare 边缘部署与 AI 网关的实战记录与踩坑笔记。'
    : mode === 'article'
    ? legacyArticleLead
    : mode === 'weekly'
    ? weeklyForPath(siteData, routePath())?.headlineBody ?? 'OneMJJ 小报：VPS、网络、自托管、脚本和低维护生存手册。'
    : mode === 'tool'
      ? `${selected.name}：${selected.desc}。${selected.body}`
      : 'OneMJJ，一个 MJJ 的低维护自救中心：VPS 检测、网络工具、自托管、媒体、AI API 与常用脚本。';
  const cleanPath = routePath().replace(/\/+$/, '') || '/';
  const canonical = canonicalUrl(cleanPath, locale);
  document.querySelectorAll('head link[hreflang]').forEach(link => link.remove());
  document.head.insertAdjacentHTML('beforeend', alternateLinks(cleanPath));
  document.querySelector('meta[property="og:locale"]')?.setAttribute('content', OG_LOCALE[locale]);
  document.querySelector('meta[property="og:image:alt"]')?.setAttribute('content', translateText(title, locale));

  document.documentElement.lang = locale;
  document.title = translateText(title, locale);
  document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute('content', translateText(description, locale));
  document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.setAttribute('content', translateText(title, locale));
  document.querySelector<HTMLMetaElement>('meta[property="og:description"]')?.setAttribute('content', translateText(description, locale));
  document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.setAttribute('content', canonical);
  document.querySelector<HTMLMetaElement>('meta[name="twitter:title"]')?.setAttribute('content', translateText(title, locale));
  document.querySelector<HTMLMetaElement>('meta[name="twitter:description"]')?.setAttribute('content', translateText(description, locale));
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', canonical);
}

function toolCard(tool: Tool) {
  return `<a class="tool-card" href="${toolPath(tool)}" data-route>
    <span class="tool-icon" aria-hidden="true">${escapeHtml(tool.icon)}</span>
    <span class="tool-name">${escapeHtml(tool.name)}</span>
    <small>${escapeHtml(tool.desc)}</small>
    ${tool.badge ? `<em>${escapeHtml(tool.badge)}</em>` : ''}
  </a>`;
}

function renderScripts() {
  return siteData.scripts.map(script => {
    const source = script.source ? safeExternalUrl(script.source.url) : '';
    return `<article class="script">
      <b>${escapeHtml(script.title)}</b>
      <code>${escapeHtml(script.cmd)}</code>
      <div>
        <button type="button" data-copy="${escapeHtml(script.cmd)}">复制命令</button>
        ${source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(script.source?.label ?? '查看来源')} ↗</a>` : ''}
      </div>
    </article>`;
  }).join('');
}

function heroLinks(): Link[] {
  if (siteData.heroLinks?.length) return siteData.heroLinks;
  return [
    { label: '瞎记录のBlog', url: 'https://blog.onemjj.com' },
    siteData.probe ?? { label: '没🐔の探针', url: 'https://tz.onemjj.com' },
  ];
}

function homeArticles() {
  if (!query.trim()) return posts.slice(0, 3);
  return [...posts, legacyCard(locale)].filter(post => matchesSearch(post, query));
}

function renderHome() {
  const tools = filteredTools();
  return `<section class="hero glass">
    <div>
      <span class="eyebrow">OneMJJ / Low-maintenance survival center</span>
      <h1>一个 MJJ 的低维护自救中心</h1>
      <p>VPS 检测、网络排障、自托管、媒体、AI API、常用脚本和传家宝笔记，放进一个双端都舒服的工具台。</p>
      <div class="actions"><a class="primary-link" href="/solutions/" data-route>自托管方案向导</a><a class="ghost-link" href="#tools">开始使用</a><a class="ghost-link" href="/weekly/" data-route>看 MJJ 小报</a>${heroLinks().map(link => `<a class="ghost-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">${escapeHtml(link.label)}</a>`).join('')}</div>
    </div>
    <aside class="status-card" aria-label="站点信息">
      <b>本站提供什么</b>
      <div>工具目录与命令速查</div>
      <div>精选实战与历史小报</div>
      <div>VPS、自托管与 AI 排障笔记</div>
      <code>内容介绍 · 非实时可用性监测</code>
    </aside>
  </section>
  <section class="toolbar" id="tools">
    <label class="search"><span aria-hidden="true">⌕</span><input type="search" value="${escapeHtml(query)}" placeholder="搜索 YABS、回程、Emby、API…" aria-label="搜索工具与文章" data-search /><kbd>⌘ K</kbd></label>
    <div class="chips" aria-label="工具分类">${cats().map(category => `<button type="button" class="chip ${category === active ? 'active' : ''}" data-cat="${escapeHtml(category)}">${escapeHtml(category === '全部' ? category : categoryLabels[category] ?? category)}</button>`).join('')}</div>
  </section>
  <section class="grid tools-grid" aria-live="polite">${tools.map(toolCard).join('')}</section>
  ${tools.length ? '' : '<section class="empty glass">没有找到匹配的工具，换个关键词试试。</section>'}
  ${posts.length ? `<section class="home-posts">
    <div class="home-posts-head"><div><span class="eyebrow">Notes</span><h2>精选实战</h2><p>人工精选的自托管、Telegram 机器人、边缘部署与 AI 网关笔记，不按发布日期排名。</p></div><a class="ghost-link" href="/blog/" data-route>全部文章 →</a></div>
    <div class="post-list">${homeArticles().map(postCard).join('')}</div>
  </section>` : ''}
  <section id="scripts" class="scripts glass">
    <div><span class="eyebrow">Scripts</span><h2>脚本速查</h2><p>只负责复制，不会自动执行。运行前请先查看来源并读懂命令。</p></div>
    <div class="script-list">${renderScripts()}</div>
  </section>`;
}

function renderWeekly() { return renderWeeklyPaper(siteData, routePath()); }

function renderArticle() { return renderLegacyArticle(locale); }
function renderPrivacy() {
  return `<article class="legal-page glass">
    <a class="back" href="/" data-route>← 返回首页</a>
    <header class="legal-header">
      <span class="eyebrow">Privacy</span>
      <h1>隐私政策</h1>
      <p class="legal-lead">OneMJJ 是一个个人维护的工具导航站。这一页说明本站实际会接触到哪些数据、第三方广告如何使用 Cookie，以及你可以怎样关闭个性化广告。</p>
      <p class="legal-updated">最后更新：${escapeHtml(siteUpdated)}</p>
    </header>

    <section><h2>一、本站自己收集什么</h2>
      <p>OneMJJ 没有注册和登录功能，不要求你提供姓名、手机号或身份信息，也没有评论区。站点内容托管在 Cloudflare Pages 上，页面数据通过只读接口读取。</p>
      <p>本站自身<strong>不会</strong>建立访客档案，也不会把访问记录出售或交换给第三方。你在搜索框输入的关键词只用于在浏览器本地过滤工具卡片，不会发送到服务器。</p>
    </section>

    <section><h2>二、服务器与 CDN 日志</h2>
      <p>与所有网站一样，托管服务商 Cloudflare 会在提供服务的过程中处理必要的技术信息，包括 IP 地址、浏览器 User-Agent、请求时间和被请求的地址。这些数据用于流量分发、防御攻击和排查故障，由 Cloudflare 按其自身政策保留。</p>
      <p>相关说明见 <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Cloudflare 隐私政策 ↗</a>。</p>
    </section>

    <section><h2>三、Cookie 与本地存储</h2>
      <p>本站功能本身只在必要时使用浏览器本地存储（例如记住深色/浅色偏好），这类数据保存在你自己的设备上，不会上传。</p>
      <p>但本站展示第三方广告，广告服务商<strong>会</strong>在你的浏览器中写入 Cookie 或读取标识符。详见下一节。</p>
    </section>

    <section><h2>四、第三方广告（Google AdSense）</h2>
      <p>本站使用 Google AdSense 展示广告，以覆盖域名和服务器成本。关于这项服务，你需要知道：</p>
      <ul>
        <li>Google 作为第三方广告服务商，会使用 Cookie 在本站投放广告。</li>
        <li>Google 使用广告 Cookie，使其及其合作伙伴能够基于你对本站及互联网上其他网站的访问来投放广告。</li>
        <li>Google 可能会使用 <b>DoubleClick DART Cookie</b> 或类似标识符来衡量广告效果并限制同一广告的重复展示。</li>
        <li>本站站长<strong>无法</strong>访问、读取或导出这些 Cookie 中的数据，也无法看到任何单个访客的身份信息。</li>
      </ul>
      <p>你可以随时关闭个性化广告：</p>
      <ul>
        <li>访问 <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer">Google 广告设置 ↗</a> 停用个性化广告。</li>
        <li>访问 <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">aboutads.info ↗</a> 批量退出参与厂商的定向广告。</li>
        <li>在浏览器设置中阻止第三方 Cookie，或使用浏览器的隐私模式。</li>
      </ul>
      <p>Google 如何在其合作伙伴网站使用数据，见 <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">Google 广告与隐私说明 ↗</a>。</p>
    </section>

    <section><h2>五、外部链接</h2>
      <p>本站的核心功能是汇总指向第三方工具的链接（测速站、检测工具、开源项目、状态页等）。点击这些链接后，你就离开了 OneMJJ，对方网站如何处理你的数据由其自身隐私政策决定，本站无法控制也不承担责任。建议在使用敏感工具前先阅读对方的政策。</p>
    </section>

    <section><h2>六、儿童隐私</h2>
      <p>本站内容面向服务器运维、自托管和网络工具的使用者，不面向 13 岁以下的儿童，也不会有意收集儿童的个人信息。</p>
    </section>

    <section><h2>七、你的权利与联系方式</h2>
      <p>由于本站不建立用户账户、不保存可识别到个人的资料，通常没有可供导出或删除的个人数据。如果你对本站的数据处理有疑问，或希望反映与广告相关的问题，可以通过 <a href="/contact/" data-route>联系页面</a> 与我沟通。</p>
    </section>

    <section><h2>八、政策更新</h2>
      <p>本政策可能随站点功能或所用第三方服务的变化而更新。更新后会同步修改本页顶部的“最后更新”日期，重大变化会在首页说明。继续使用本站即表示你接受更新后的政策。</p>
    </section>
  </article>`;
}

function renderAbout() {
  const toolCount = siteData.tools.length;
  const linkCount = siteData.tools.reduce((sum, tool) => sum + (tool.links?.length ?? 0), 0);
  const cmdCount = siteData.tools.reduce((sum, tool) => sum + (tool.commands?.length ?? 0), 0);
  return `<article class="legal-page glass">
    <a class="back" href="/" data-route>← 返回首页</a>
    <header class="legal-header">
      <span class="eyebrow">About</span>
      <h1>关于本站</h1>
      <p class="legal-lead">OneMJJ 是一个人维护的“低维护自救中心”：把买过的鸡、踩过的坑、验证过的工具和还能跑的脚本收进一个双端都好用的工具台。</p>
      <p class="legal-updated">最后更新：${escapeHtml(siteUpdated)}</p>
    </header>

    <section><h2>为什么做这个站</h2>
      <p>玩 VPS 和自托管的人多半有同一个问题：常用工具散落在浏览器书签、聊天记录、笔记软件和几十个收藏夹里。换设备就断档，链接挂了也不知道。</p>
      <p>OneMJJ 收录排障资料与历史经验；每项链接的只读核验状态见工具页。公开链接可达不代表命令已实测或服务已部署，运行记录不明时明确标为 unknown。</p>
    </section>

    <section><h2>现在有什么</h2>
      <div class="about-stats">
        <div><b>${toolCount}</b><span>工具栏目</span></div>
        <div><b>${linkCount}</b><span>外部链接</span></div>
        <div><b>${cmdCount}</b><span>速查命令</span></div>
      </div>
      <p>栏目按实际排障顺序划分：<b>VPS 检测</b>（买鸡后先看性能和路由）、<b>三网延迟</b>与<b>网络工具</b>（判断是本地、运营商还是目标服务的问题）、<b>自托管与访问</b>、<b>PT 与媒体</b>、<b>AI 与 API</b>、<b>常用脚本</b>、<b>MJJ 笔记</b>和<b>状态页</b>。</p>
      <p>另外还有一份 <a href="/weekly/" data-route>OneMJJ 小报</a>，用来沉淀不适合塞进工具卡片的长内容：促销观察、踩坑记录和长期维护经验。</p>
    </section>

    <section><h2>内容怎么维护</h2>
      <p>站点数据存放在 Cloudflare KV 中，通过一个受保护的后台控制台维护，改完即时生效、无需重新部署。这样做的原因很直接：如果更新一条链接要走一次完整构建，我大概就不会更新了。</p>
      <p>失效链接依靠日常使用发现，也欢迎读者通过<a href="/contact/" data-route>联系页</a>告诉我。脚本类内容只提供复制按钮，<strong>永远不会自动执行</strong>。</p>
    </section>

    <section><h2>技术栈</h2>
      <p>纯静态前端 + 边缘函数，没有传统服务器，也没有数据库：</p>
      <ul>
        <li><b>Cloudflare Pages</b> — 静态资源托管与全球分发</li>
        <li><b>Pages Functions</b> — 路由处理、真实 404、后台接口</li>
        <li><b>Cloudflare KV</b> — 内容存储，后台改完即时生效</li>
        <li><b>Vite + TypeScript</b> — 构建与前端逻辑，无框架依赖</li>
        <li><b>GitHub Actions</b> — 推送到 main 自动部署</li>
      </ul>
      <p>选这套组合的唯一理由是“低维护”：不用打补丁、不用续费服务器、不用半夜起来重启。</p>
    </section>

    <section><h2>关于站长</h2>
      <p>一个折腾服务器、自托管服务和小工具的普通用户。除了这个站，还写<a href="https://blog.onemjj.com" target="_blank" rel="noopener">一个技术博客</a>记录具体的部署与排障过程，也在 GitHub 上维护几个个人分支项目。</p>
      <p>本站运营成本（域名、部分服务）由广告收入部分覆盖。广告不会影响工具的收录与排序——收什么、放在哪，只取决于我自己用不用得上。</p>
    </section>
  </article>`;
}

function renderContact() {
  return `<article class="legal-page glass">
    <a class="back" href="/" data-route>← 返回首页</a>
    <header class="legal-header">
      <span class="eyebrow">Contact</span>
      <h1>联系我们</h1>
      <p class="legal-lead">链接挂了、内容写错了、想提个工具，或者有广告与合作相关的事情，都可以直接发邮件。</p>
      <p class="legal-updated">最后更新：${escapeHtml(siteUpdated)}</p>
    </header>

    <section class="contact-card">
      <h2>电子邮件</h2>
      <p class="contact-email"><a href="mailto:${escapeHtml(contactEmail)}">${escapeHtml(contactEmail)}</a></p>
      <p>这是本站唯一的官方联系邮箱，由站长本人查看。通常在 <b>1–3 个工作日</b>内回复；遇到出差或忙碌时可能稍慢，但不会不回。</p>
    </section>

    <section><h2>写邮件前请看一眼</h2>
      <p>为了让我能真正帮上忙，麻烦在邮件里说明这几点：</p>
      <ul>
        <li><b>报告失效链接：</b>请附上出问题的页面地址和那条链接的名称。有些工具站会屏蔽特定地区或对爬虫返回 403，换个网络环境往往就能打开，所以也请说明你大致的网络环境。</li>
        <li><b>内容纠错：</b>请指出具体是哪一条命令或哪一句描述，以及正确的写法。命令类纠错我会在自己机器上复现后再改。</li>
        <li><b>推荐工具：</b>请说明它解决什么问题、你自己用了多久。本站只收实际验证过的工具，所以“看起来不错”的链接我一般不会直接加。</li>
        <li><b>广告与合作：</b>本站通过 Google AdSense 展示广告。<strong>不接受</strong>付费收录、软文、外链买卖和刷量合作——这类邮件恕不回复。</li>
      </ul>
    </section>

    <section><h2>其他去处</h2>
      <ul>
        <li><b>技术博客：</b><a href="https://blog.onemjj.com" target="_blank" rel="noopener">blog.onemjj.com ↗</a> — 具体的部署过程与排障记录</li>
        <li><b>站点状态：</b><a href="/tools/status/" data-route>状态页栏目</a> — 服务可用性自查入口</li>
        <li><b>隐私相关：</b>涉及数据与广告 Cookie 的问题，可先看<a href="/privacy/" data-route>隐私政策</a></li>
      </ul>
    </section>

    <section><h2>关于回复</h2>
      <p>这是个人站点，不是公司，没有客服团队。我不提供付费技术支持，也没法代你排查自己服务器上的具体故障——但如果是本站内容的问题，我会认真处理。</p>
    </section>
  </article>`;
}

function renderDisclaimer() {
  return `<article class="legal-page glass">
    <a class="back" href="/" data-route>← 返回首页</a>
    <header class="legal-header">
      <span class="eyebrow">Disclaimer</span>
      <h1>免责声明</h1>
      <p class="legal-lead">本站汇总的是第三方工具与命令，使用它们的后果由使用者自行承担。这一页把责任边界写清楚。</p>
      <p class="legal-updated">最后更新：${escapeHtml(siteUpdated)}</p>
    </header>

    <section><h2>一、内容性质</h2>
      <p>本站内容仅供技术参考和学习交流，<strong>不构成任何专业建议</strong>。所有信息按“现状”提供，不对其准确性、时效性或适用性作任何明示或默示的保证。工具会更新，服务商会改政策，命令会过时——请在使用前自行验证。</p>
    </section>

    <section><h2>二、外部链接</h2>
      <p>本站收录的链接指向独立运营的第三方网站与项目。本站不拥有、不控制、不运营这些服务，对其内容、可用性、安全性与隐私做法不承担责任。链接的存在<strong>不代表</strong>本站对该服务的背书。</p>
      <p>第三方服务可能随时下线、变更收费方式或调整可用地区。发现失效欢迎<a href="/contact/" data-route>告知</a>。</p>
    </section>

    <section><h2>三、命令与脚本（重要）</h2>
      <p>本站的脚本速查功能<strong>只提供复制按钮，不会自动执行任何命令</strong>。但你需要明白：</p>
      <ul>
        <li>命令在你的机器上以你的权限运行，可能修改配置、安装软件、产生流量费用，甚至造成数据丢失。</li>
        <li><strong>运行前请先读懂它，并核对来源。</strong>尤其是任何形式的 <code>curl ... | sh</code>，务必先把脚本下载下来看一遍再执行。</li>
        <li>请优先在测试环境验证，重要数据请先备份。</li>
        <li>因执行本站列出的命令而造成的任何直接或间接损失，本站不承担责任。</li>
      </ul>
    </section>

    <section><h2>四、合规使用</h2>
      <p>请在所在地法律法规和各服务商的服务条款允许的范围内使用本站列出的工具。涉及网络检测、媒体资源和自托管服务时，使用者应自行确认其行为的合法性。本站不鼓励也不支持任何违法用途。</p>
    </section>

    <section><h2>五、广告内容</h2>
      <p>本站通过 Google AdSense 展示广告。广告内容由 Google 及其广告主提供，<strong>不经本站审核，也不代表本站立场</strong>。本站不对广告中宣传的产品或服务的质量、真实性负责。如果你看到明显违规的广告，欢迎<a href="/contact/" data-route>告知</a>，我会向 Google 反馈。</p>
      <p>广告收入用于覆盖域名与服务成本，不影响工具的收录与排序。</p>
    </section>

    <section><h2>六、可用性</h2>
      <p>本站为个人项目，不承诺持续可用，也不提供服务等级保证。站点可能因维护、服务商故障或其他原因中断。</p>
    </section>

    <section><h2>七、版权</h2>
      <p>本站原创的文字与页面设计版权归站长所有。收录的第三方工具名称、商标与内容归其各自权利人所有，本站仅作索引与说明之用。如认为本站内容侵犯了你的权益，请通过<a href="/contact/" data-route>联系页</a>说明，我会在核实后及时处理。</p>
    </section>
  </article>`;
}

function postCard(post: Post) {
  return `<a class="post-card" href="/blog/${escapeHtml(post.slug)}/" data-route>
    <span class="post-card-meta"><em>${escapeHtml(post.category)}</em><time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date.replaceAll('-', '.'))}</time></span>
    <b>${escapeHtml(post.title)}</b>
    <small>${escapeHtml(post.excerpt)}</small>
    <span class="post-card-tags">${post.tags.slice(0, 4).map(tag => `<i data-post-tag>${escapeHtml(tag)}</i>`).join('')}<u>${post.readMinutes} 分钟</u></span>
  </a>`;
}

function renderBlog() {
  if (!posts.length) {
    return `<section class="legal-page glass"><a class="back" href="/" data-route>← 返回首页</a><h1>文章归档</h1><p>文章正在载入，请稍候。</p></section>`;
  }
  return `<section class="blog-index">
    <header class="blog-index-header">
      <span class="eyebrow">Notes</span>
      <h1>文章归档</h1>
      <p>自托管、Telegram 机器人、Cloudflare 边缘部署和 AI 网关的实战记录。都是自己踩过的坑，不是教程搬运。</p>
    </header>
    <div class="post-list">${[...posts, legacyCard(locale)].map(postCard).join('')}</div>
  </section>`;
}

function renderPost() {
  const post = currentPost;
  if (!post) return renderBlog();
  const { html, headings, titleAnchors } = renderPostMarkdown(post);
  const index = posts.findIndex(p => p.slug === post.slug);
  const prev = index > 0 ? posts[index - 1] : null;
  const next = index >= 0 && index < posts.length - 1 ? posts[index + 1] : null;
  return `<article class="post-page glass">
    <a class="back" href="/blog/" data-route>← 全部文章</a>
    <header class="post-page-header">
      <span class="eyebrow">${escapeHtml(post.category)}</span>
      <h1>${titleAnchors}${escapeHtml(post.title)}</h1>
      <p class="post-lead">${escapeHtml(post.excerpt)}</p>
      <div class="post-meta">
        <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date.replaceAll('-', '.'))}</time>
        <span>约 ${post.readMinutes} 分钟阅读</span>
        <span class="post-tag-row">${post.tags.map(tag => `<i data-post-tag>${escapeHtml(tag)}</i>`).join('')}</span>
      </div>
    </header>
    ${renderPostEvidence(post, locale)}
    ${renderToc(headings)}
    <div class="post-body">${html}</div>
    <footer class="post-page-footer">
      ${prev ? `<a href="/blog/${escapeHtml(prev.slug)}/" data-route><span>上一篇</span><b>${escapeHtml(prev.title)}</b></a>` : '<span></span>'}
      ${next ? `<a href="/blog/${escapeHtml(next.slug)}/" data-route class="next"><span>下一篇</span><b>${escapeHtml(next.title)}</b></a>` : '<span></span>'}
    </footer>
  </article>`;
}

function renderLinks(links: Link[]) {
  const validLinks = links
    .map(link => ({ ...link, safeUrl: safeExternalUrl(link.url) }))
    .filter(link => link.safeUrl);
  if (!validLinks.length) return '<p class="muted">这个栏目暂时没有公开链接。</p>';
  return `<div class="link-list">${validLinks.map(link => `<a href="${escapeHtml(link.safeUrl)}" target="_blank" rel="noopener noreferrer"><b>${escapeHtml(link.label)}</b><small>${escapeHtml(link.note ?? link.safeUrl)}</small><span>打开 ↗</span></a>`).join('')}</div>`;
}

function renderTool() {
  return `<section class="tool-detail glass">
    <a class="back" href="/" data-route>← 返回首页</a>
    <div class="detail-hero"><div><span class="big-icon" aria-hidden="true">${escapeHtml(selected.icon)}</span><h1>${escapeHtml(selected.name)}</h1><p>${escapeHtml(selected.body)}</p></div><aside><span class="eyebrow">${escapeHtml(categoryLabels[selected.category] ?? selected.category)}</span><b>公共工具</b><small>${escapeHtml(selected.desc)}</small></aside></div>
    <div class="detail-grid"><section><h2>可打开的链接</h2>${renderLinks(selected.links)}</section><section><h2>命令速查</h2>${selected.commands?.length ? `<div class="script-list single">${selected.commands.map(command => `<article class="script"><b>运行前请核对</b><code>${escapeHtml(command)}</code><div><button type="button" data-copy="${escapeHtml(command)}">复制命令</button></div></article>`).join('')}</div>` : '<p class="muted">这个栏目暂时没有命令。</p>'}</section></div>
    ${renderVerification(selected)}
    ${renderToolGuide(selected.id, localizedToolGuide(selected.id, locale))}
    ${renderFeedback(selected.name, canonicalUrl(toolPath(selected), locale), locale)}
  </section>`;
}

function navLink(path: string, label: string, isActive: boolean, spa = true) {
  return `<a href="${path}" ${spa ? 'data-route' : 'rel="nofollow"'} ${isActive ? 'class="active" aria-current="page"' : ''}>${label}</a>`;
}

const PAGE_RENDERERS: Record<string, () => string> = {
  solutions: () => renderSolutions(new URLSearchParams(location.search), history.state?.solutionDraft ?? {}, true),
  privacy: renderPrivacy,
  about: renderAbout,
  contact: renderContact,
  disclaimer: renderDisclaimer,
  blog: renderBlog,
  post: renderPost,
};

function siteFooter() {
  return `<footer class="site-footer">
    <nav class="footer-links" aria-label="站点信息">
      <a href="/about/" data-route>关于本站</a>
      <a href="/contact/" data-route>联系我们</a>
      <a href="/privacy/" data-route>隐私政策</a>
      <a href="/disclaimer/" data-route>免责声明</a>
      <a href="/admin/" rel="nofollow">站长后台</a>
    </nav>
    <p class="footer-tagline">OneMJJ · VPS、自托管与 AI 工具与历史维护笔记。少踩坑，多留传家宝。</p>
    <p class="footer-note">部分工具由第三方运营；本站命令仅供复制，不会自动执行。运行前请核对环境、阅读源码并备份重要数据。本站可能展示 Google AdSense 广告，详见<a href="/privacy/" data-route>隐私政策</a>。</p>
  </footer>`;
}

function render() {
  updateHead();
  const pageRenderer = PAGE_RENDERERS[mode];
  const content = pageRenderer
    ? pageRenderer()
    : mode === 'home' ? renderHome() : mode === 'weekly' ? renderWeekly() : mode === 'article' ? renderArticle() : renderTool();

  app.innerHTML = translateHtml(`<nav class="top" aria-label="主导航"><a class="brand" href="/" data-route>OneMJJ</a><div>${navLink('/', '首页', mode === 'home' || mode === 'tool')}${navLink('/blog/', '站内文章', mode === 'blog' || mode === 'post' || mode === 'article')}${navLink('/weekly/', '小报', mode === 'weekly')}${navLink('/admin/', '控制台', false, false)}</div></nav><main>${content}</main>${siteFooter()}`, locale);
  document.querySelector('.top')?.insertAdjacentHTML('beforeend', languageSwitcher(routePath(), locale, location.search + location.hash));
  bind();
}

function updateSwitcher() {
  document.querySelectorAll<HTMLAnchorElement>('.lang-switch a').forEach(link => {
    link.href = localePath(routePath(), link.hreflang as Locale) + location.search + location.hash;
  });
}

function followAnchor() {
  if (!location.hash) return;
  let anchor = location.hash.slice(1);
  try { anchor = decodeURIComponent(anchor); } catch { return; }
  document.getElementById(anchor)?.scrollIntoView({ block: 'start' });
}

function restoreRoute() {
  if (parseLocalePath(location.pathname).locale !== locale) return location.reload();
  readRoute();
  const params = new URLSearchParams(location.search);
  query = mode === 'home' ? history.state?.query ?? params.get('q') ?? '' : '';
  const category = history.state?.category ?? params.get('category');
  active = mode === 'home' && cats().includes(category) ? category : '全部';
  render();
  followAnchor();
}

function navigate(path: string) {
  if (location.pathname + location.search + location.hash !== path) window.history.pushState({}, '', path);
  active = '全部';
  query = '';
  readRoute();
  render();
  if (location.hash) followAnchor();
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bind() {
  bindRouteLinks();
  if (mode === 'home') {
    document.querySelectorAll<HTMLAnchorElement>('.lang-switch a').forEach(link => {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        try {
          sessionStorage.setItem('onemjj:search', JSON.stringify({ href: link.href, query, category: active }));
        } catch {}
      });
    });
  }
  if (mode === 'solutions') bindSolutions(render);
  document.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach(button => {
    button.addEventListener('click', () => {
      active = button.dataset.cat ?? '全部';
      history.replaceState({ ...history.state, category: active }, '');
      render();
      document.querySelector('#tools')?.scrollIntoView({ block: 'start' });
    });
  });
  document.querySelector<HTMLInputElement>('[data-search]')?.addEventListener('input', event => {
    query = (event.currentTarget as HTMLInputElement).value;
    history.replaceState({ ...history.state, query }, '');
    const tools = filteredTools();
    const grid = document.querySelector<HTMLElement>('.tools-grid');
    const empty = document.querySelector<HTMLElement>('.empty');
    if (grid) grid.innerHTML = translateHtml(tools.map(toolCard).join(''), locale);
    if (!tools.length && !empty) grid?.insertAdjacentHTML('afterend', translateHtml('<section class="empty glass">没有找到匹配的工具，换个关键词试试。</section>', locale));
    if (tools.length) empty?.remove();
    const articleResults = document.querySelector<HTMLElement>('.home-posts .post-list');
    if (articleResults) articleResults.innerHTML = translateHtml(homeArticles().map(postCard).join(''), locale);
    bindRouteLinks();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        if (!navigator.clipboard) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(button.dataset.copy ?? '');
      } catch { button.textContent = translateText('复制失败，请手动复制模板', locale); return; }
      const old = button.textContent;
      button.textContent = translateText('已复制', locale);
      button.classList.add('copied');
      window.setTimeout(() => { button.textContent = old; button.classList.remove('copied'); }, 1200);
    });
  });
}

function bindRouteLinks() {
  document.querySelectorAll<HTMLAnchorElement>('[data-route]').forEach(link => {
    if (link.dataset.bound) return;
    link.dataset.bound = 'true';
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.origin !== location.origin || parseLocalePath(link.pathname).locale !== locale) return;
      event.preventDefault();
      navigate(link.pathname + link.search + link.hash);
    });
  });
}

window.addEventListener('popstate', restoreRoute);
window.addEventListener('hashchange', updateSwitcher);
window.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (mode !== 'home') navigate(localePath('/', locale));
    window.setTimeout(() => document.querySelector<HTMLInputElement>('[data-search]')?.focus(), 0);
  }
});

loadData().then(() => {
  if (document.querySelector('#seo-content') && (!posts.length || (locale !== 'zh-CN' && !hasDictionaries()))) return;
  try {
    const saved = sessionStorage.getItem('onemjj:search');
    sessionStorage.removeItem('onemjj:search');
    if (saved && routePath() === '/') {
      const filters = JSON.parse(saved);
      if (filters.href === location.href && typeof filters.query === 'string') {
        history.replaceState({ ...history.state, query: filters.query, category: filters.category }, '');
      }
    }
  } catch {}
  restoreRoute();
});
