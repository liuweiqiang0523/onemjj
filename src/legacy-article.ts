import { renderPostEvidence, renderToc } from './content-evidence';
import { translateText, type Locale } from './i18n';
export const legacyArticleTitle='SafeRelay 实战：把 Telegram 私信分进独立话题';
export const legacyArticleLead='我想在网站上留个能收到消息的入口，又不想公开自己的 Telegram 账号。最后用 Cloudflare Workers、KV 和 Turnstile 做了个收件箱。最费心的是对方改了说明、换了附件以后，两边各该留下什么。';
export function legacyCard(locale: Locale) {
 return {
  slug: 'saferelay-telegram-private-chat-bot', title: translateText(legacyArticleTitle, locale),
  excerpt: translateText(legacyArticleLead, locale), category: translateText('技术', locale),
  tags: ['Telegram', 'Cloudflare Workers', 'Turnstile'], date: '2026-07-26', readMinutes: 8, content: '',
 };
}
export function renderLegacyArticle(locale: Locale = 'zh-CN'):string {
 let html=`<article class="blog-post glass">
    <a class="back" href="/" data-route>← 返回首页</a>
    <header class="post-header">
      <span class="eyebrow">Telegram · Cloudflare Workers · 实战</span>
      <h1>SafeRelay 实战：把 Telegram 私信分进独立话题</h1>
      <p class="post-lead">我想在网站上留个能收到消息的入口，又不想公开自己的 Telegram 账号。最后用 Cloudflare Workers、KV 和 Turnstile 做了个收件箱。最费心的是对方改了说明、换了附件以后，两边各该留下什么。</p>
      <div class="post-meta"><time datetime="2026-07-26">2026 年 7 月 26 日</time><span>约 8 分钟阅读</span></div>
    </header>

    <section><h2>我想收到的是问题，不是一屏「在吗」</h2><p>把用户名贴上去，读者能找我，广告、推广和来路不明的链接也能找我。有时只收到一句「在吗」，隔天再回，连对方为了哪篇文章来的都不知道。我把 SafeRelay 放在中间，先验证访客，再过滤消息，最后才转给我。</p><p>用户端依然只是私聊机器人；管理员端可以选择个人私聊，也可以把每位访客分配到 Telegram 论坛群组中的独立话题。后者更像一个轻量工单箱，图片、文件、编辑记录和回复不会混在一起。</p></section>

    <aside class="post-callout"><b>项目与维护版本</b><a href="https://github.com/qianqi32/SafeRelay" target="_blank" rel="noopener noreferrer">上游：qianqi32/SafeRelay ↗</a><span>个人维护版：<code>liuweiqiang0523/SafeRelay</code>（当前为私有仓库）</span><p>实际部署基于我维护的 <b>SafeRelay Personal Edition</b>。代码、中文与英文 README、中英文部署指南、安全政策、贡献指南、来源说明和维护流程都已独立整理；上游归属与 GPL-3.0 许可仍完整保留。</p></aside>

    <section><h2>从访客发消息到我收到通知</h2><pre><code>访客
  ↓ 私聊
Telegram Bot
  ↓ Webhook
Cloudflare Worker + KV + Turnstile
  ↓
管理员论坛群组
  └─ 每位访客一个独立话题</code></pre><p>这套架构不需要常驻服务器。Worker 处理 Telegram Webhook 和验证页面，KV 保存验证状态、黑白名单、消息映射、话题映射及工单状态。</p></section>

    <section><h2>这只 Bot 平时替我做什么</h2><ul><li><b>Turnstile 人机验证：</b>新访客先验证，再进入对话。</li><li><b>话题工单模式：</b>每个用户自动创建独立话题。</li><li><b>内容保护：</b>中转消息可限制继续转发和保存。</li><li><b>编辑同步：</b>文字、图片说明、视频说明和文件说明都能处理。</li><li><b>媒体更新保留历史：</b>管理员替换附件时发送新版本，不无痕覆盖用户收到的旧附件。</li><li><b>工单状态：</b>管理员用表情回应更新处理中、等待用户和已完成状态。</li><li><b>广播、黑白名单和自动回复：</b>适合低流量个人联系入口。</li></ul></section>

    <section><h2>改一句话和换一张图，得分开处理</h2><p>文字改了，调 Telegram 的编辑接口就行。可访客明明改了图片说明，后台有时却告诉我「无文本内容」。上游已经支持编辑文字和 caption，漏掉的是媒体说明的判断。反过来，我发错附件再换一份，也得让对方知道哪份是新的。</p><p>我的处理规则是：</p><ol><li>访客编辑文字或媒体说明：管理员看到的原消息保持不变，Bot 回复一条带 <code>✏️</code> 的更新提示；继续编辑时更新这条提示。</li><li>管理员编辑纯文字：同步编辑用户侧的对应消息。</li><li>管理员替换图片、视频或文件：保留用户侧旧附件，复制发送更新后的新附件，并把后续映射切换到新版本。</li></ol><p>这样不会发生附件被无痕替换，也保留了完整上下文。</p></section>

    <section><h2>公开入口之前，我先关掉了哪些默认项</h2><p>能运行不等于适合直接公开。我在部署前补了几处：</p><ul><li><code>/registerWebhook</code> 和 <code>/unRegisterWebhook</code> 增加独立管理密钥，阻止陌生人远程注销 Webhook。</li><li>上游远程欺诈 UID 列表默认关闭，只有显式配置地址才启用。</li><li>联合封禁默认关闭，避免无意中把访客 UID 发送给第三方。</li><li>Turnstile 同时校验 hostname 和 action。</li><li>Bot Token、管理员 UID 和各类密钥全部使用 Cloudflare Secrets，不写进 Git。</li><li>加入 Node 回归测试、Wrangler dry-run 和 GitHub Actions。</li></ul><p>仓库中的 <code>wrangler.toml</code> 现在只是可复用模板，不包含真实 KV ID、群组 ID 或 Worker 生产名称；本机使用被 Git 忽略且权限为 <code>0600</code> 的 <code>wrangler.production.toml</code>，秘密则保存在 <code>.dev.vars</code> 和 Cloudflare Worker Secrets 中。</p></section>

    <section><h2>我为什么选私有论坛群</h2><p>对用户来说没有区别，他们永远只是在私聊 Bot。区别只在管理员后台。</p><div class="post-table"><div><b>个人私聊模式</b><span>部署最简单，适合偶尔只有一两条消息，但所有访客内容会混在一个会话里。</span></div><div><b>论坛话题模式</b><span>每位访客一个话题，适合图片、文件、长期沟通和工单状态，也是我最终采用的方式。</span></div></div><p>论坛群组不需要公开，也不需要把访客拉进群。群里只保留管理员和 Bot，把它当作后台收件箱即可。</p></section>

    <section><h2>免费额度里，我盯的是 KV 写入量</h2><p>低流量个人使用基本可以放在 Cloudflare 免费额度内。真正需要留意的是 KV 写入：消息映射、话题映射、编辑和表情同步都会产生写操作。它适合个人联系、反馈和轻量客服，不适合直接当作高并发商业工单平台。</p><p>当前部署采用固定审核版本，不自动追随上游 <code>main</code>。个人维护仓库已经按 TeleAutoName 同一套项目风格整理：CI 徽章、中英文 README、中英文部署指南、<code>SECURITY.md</code>、<code>CONTRIBUTING.md</code>、<code>MAINTAINING.md</code>、<code>NOTICE</code> 和 CODEOWNERS 都已补齐。上游更新时先看 diff、跑测试，再决定是否同步。</p></section>

    <section><h2>上线第一天，我检查了什么</h2><p>部署完成后，访客先看到一段稍微调皮的欢迎语，再完成 Turnstile。验证后的消息会进入对应话题，我可以直接在话题里回复。自动回复用于确认消息已收到，广播功能则可以向所有已验证用户发送维护公告。</p><p>第一天使用下来，核心链路已经稳定：Webhook 没有积压，话题权限正常，内容保护和 Turnstile 已开启。后续重点观察媒体组、连续编辑、KV 写入量以及工单状态在长期会话中的表现。</p></section>

    <section><h2>什么时候直接私聊更省事</h2><ul><li>需要公开联系入口，但不想暴露个人 Telegram 账号的人。</li><li>想接收反馈、投稿、合作联系或自托管服务故障报告的人。</li><li>希望每位访客独立归档，又不想部署完整客服平台的小团队。</li></ul><p>如果平时只有熟人联系，直接私聊更简单；如果要把 Telegram 放到公开网站上，SafeRelay 这种“先验证再中转”的模式就很实用。</p></section>

    <footer class="post-footer"><b>SafeRelay Personal Edition</b><span><a href="https://github.com/qianqi32/SafeRelay" target="_blank" rel="noopener noreferrer">上游项目 ↗</a> · 个人维护仓库当前为私有</span></footer>
  </article>`;
 html = translateText(html, locale);
 const headings: {id:string;text:string;level:number}[]=[];
 html=html.replace(/<h2>([^<]*)<\/h2>/g, (_m,text)=>{const id='saferelay-section-'+(headings.length+1);headings.push({id,text,level:2});return `<h2 id="${id}">${text}</h2>`;});
 return html.replace('</header>', '</header>'+renderPostEvidence({slug:'saferelay-telegram-private-chat-bot',date:'2026-07-26'})+renderToc(headings));
}
