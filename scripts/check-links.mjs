import https from 'node:https';
import dns from 'node:dns/promises';
import net from 'node:net';
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const apiURL = 'https://onemjj.com/api/data';
const labels = {
  reachable: '正常',
  authentication: '需要认证',
  restricted: '访问受限',
  challenge: '人机验证',
  'rate-limited': '访问限流',
  'connection-error': '连接异常',
  'suspected-unavailable': '疑似失效',
  'skipped-example': '示例跳过',
};

export function isPublicIP(ip) {
 if (net.isIP(ip) === 4) {
  const [a,b] = ip.split('.').map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 || (a===100 && b>=64 && b<=127) || (a===169 && b===254) || (a===172 && b>=16 && b<=31) || (a===192 && [0,2,168].includes(b)) || (a===198 && [18,19,51].includes(b)) || (a===203 && b===0));
 }
 return net.isIP(ip)===6 && /^2[0-9a-f]{3}:/i.test(ip) && !/^2001:(?:db8|0|10|20):/i.test(ip) && !ip.includes('.');
}

// Keep the original result buckets for existing consumers. The category explains manual review.
export function classify(status) {
  if (status >= 200 && status < 300) return 'reachable';
  return [404, 410].includes(status) ? 'suspected-unavailable' : 'manual-review';
}

function challengeEvidence(headers, body) {
  if (headers['cf-mitigated']?.toLowerCase() === 'challenge') return 'cf-mitigated: challenge';
  // Embedded widgets and bot protection scripts also occur on ordinary content pages.
  const html = body.slice(0, 65536).replace(/<script\b[^>]*>[\s\S]*?(?:<\/script>|$)/gi, ' ');
  const title = html.match(/<title\b[^>]*>([^<]{1,160})<\/title>/i)?.[1].trim();
  if (/^(?:just a moment|checking your browser|verify (?:that )?you are human|security verification|人机验证)[.!… ]*$/i.test(title ?? '')) {
    return '验证页标题';
  }
  if (/window\._cf_chl_opt\s*=/.test(body) && /\/cdn-cgi\/challenge-platform\/[^"'\s]*orchestrate\//i.test(body)) {
    return 'Cloudflare 验证配置与挑战脚本';
  }
  if (/\bid=["'](?:challenge-form|challenge-running|cf-challenge-running|challenge-stage|cf-please-wait)["']/i.test(html)
      && /\/cdn-cgi\/challenge-platform\/|_cf_chl_opt|enable javascript and cookies to continue|verify (?:that )?you are human/i.test(body)) {
    return '验证表单与挑战标记';
  }
  if (/<h[12]\b[^>]*>\s*(?:verify (?:that )?you are human|checking your browser|请完成人机验证)[.!… ]*<\/h[12]>/i.test(html)
      && /(?:cf-turnstile|g-recaptcha|h-captcha|captcha-container)/i.test(html)) return '验证提示与验证控件';
}

export function assessResponse({status, headers = {}, body = ''}) {
  if (status === 429) {
    const retry = headers['retry-after'];
    const delay = /^\d{1,10}$/.test(retry) ? '，Retry-After ' + retry + ' 秒' : '';
    return {category: 'rate-limited', note: 'HTTP 429，停止请求该主机' + delay};
  }
  if (status === 401) return {category: 'authentication', note: 'HTTP 401，需身份认证'};
  const challenge = challengeEvidence(headers, body);
  if (challenge) return {category: 'challenge', note: challenge};
  if (status === 404 || status === 410) return {category: classify(status), note: 'HTTP ' + status + '，请人工确认资源是否已移除'};
  if (status >= 500) return {category: 'connection-error', note: 'HTTP ' + status + '，服务端或网关异常'};
  if (status >= 200 && status < 300) return {category: classify(status), note: 'HTTP 请求成功'};
  if (status >= 300 && status < 400) return {category: 'connection-error', note: 'HTTP ' + status + '，未到达有效重定向目标'};
  return {category: 'restricted', note: 'HTTP ' + status + '，请求被拒绝'};
}

export function collectLinks(value) {
  const found = new Set();
  function walk(item) {
    if (typeof item === 'string') {
      for (const match of item.matchAll(/https?:\/\/[^\s<>"'`\\)\]}]+/g)) found.add(match[0].replace(/[.,;，。；]+$/, ''));
    } else if (item && typeof item === 'object') Object.values(item).forEach(walk);
  }
  walk(value);
  return [...found].sort();
}

function isExample(hostname) {
  return /(?:^|\.)(?:example\.(?:com|org|net)|example|invalid|test)\.?$/i.test(hostname);
}

async function resolvePublic(hostname) {
  const family = net.isIP(hostname);
  if (family) return [{address: hostname, family}];
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('DNS timeout')), 5000);
    });
    return await Promise.race([dns.lookup(hostname, {all: true}), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function readResponse(url, target, limit) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      agent: false,
      headers: {'User-Agent': 'OneMJJ-Public-Link-Check/1.0', Accept: 'text/html,application/json;q=0.9,*/*;q=0.5'},
      lookup: (_host, options, callback) => options.all ? callback(null, [target]) : callback(null, target.address, target.family),
    }, res => {
      const chunks = [];
      let bytes = 0;
      function finish() {
        resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString()});
      }
      res.on('data', chunk => {
        const part = chunk.subarray(0, limit - bytes);
        chunks.push(part);
        bytes += part.length;
        if (bytes === limit) {
          finish();
          res.destroy();
        }
      });
      res.on('end', finish);
      res.on('error', reject);
    });
    const timer = setTimeout(() => req.destroy(new Error('timeout')), 12000);
    req.on('close', () => clearTimeout(timer));
    req.on('error', reject);
  });
}

// A single GET per hop, no retries. Recheck scheme, DNS and address on every redirect.
export async function requestPublic(raw, redirects = 0, limited = new Set()) {
  let url = new URL(raw);
  const limit = raw === apiURL ? 512000 : 65536;
  try {
    for (;;) {
      if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) {
        throw new Error('Only public HTTPS on port 443 permitted');
      }
      const hostname = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
      if (isExample(hostname)) throw new Error('example');
      if (limited.has(hostname)) throw new Error('rate-limited');
      const addresses = await resolvePublic(hostname);
      if (!addresses.length || addresses.some(a => !isPublicIP(a.address))) throw new Error('SSRF guard: non-public address');
      const response = await readResponse(url, addresses[0], limit);
      if (response.status === 429) limited.add(hostname);
      if (![301, 302, 303, 307, 308].includes(response.status) || !response.headers.location) {
        return {...response, finalURL: url.href};
      }
      if (redirects++ >= 4) throw new Error('redirect limit');
      url = new URL(response.headers.location, url);
    }
  } catch (error) {
    error.finalURL = url.href;
    throw error;
  }
}

function assessError(error) {
  if (error.message === 'example') return {category: 'skipped-example', note: '保留示例域名，跳过请求'};
  if (error.message === 'rate-limited') return {category: 'rate-limited', note: '同主机已返回 429，跳过请求'};
  if (/^(Only public HTTPS|SSRF guard)/.test(error.message)) return {category: 'restricted', note: error.message};
  const code = error.code ?? '';
  let note = '连接失败';
  if (/timeout|TIMEDOUT/i.test(error.message + code)) note = error.message === 'DNS timeout' ? 'DNS 查询超时' : '请求超时';
  else if (/TLS|SSL|CERT|SELF_SIGNED|VERIFY_LEAF/.test(code)) note = 'TLS 或证书错误';
  else if (/ENOTFOUND|EAI_AGAIN/.test(code)) note = 'DNS 解析失败';
  else if (error.message === 'redirect limit') note = '超过 4 次重定向';
  return {category: 'connection-error', note: code ? note + ' (' + code + ')' : note};
}

function reportURL(raw) {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return '[blocked protocol]';
    if (url.username || url.password) return url.origin + '/[credentials removed]';
    if (url.search) return url.origin + url.pathname + '?[redacted]';
    return raw;
  } catch {
    return '[invalid URL]';
  }
}

export async function checkLink(url, sources, request = requestPublic) {
  const row = {url: reportURL(url), sources, checkedAt: new Date().toISOString()};
  let finding;
  try {
    const response = await request(url);
    row.status = response.status;
    row.finalURL = reportURL(response.finalURL);
    finding = assessResponse(response);
  } catch (error) {
    row.status = null;
    row.finalURL = reportURL(error.finalURL ?? url);
    finding = assessError(error);
  }
  const result = ['reachable', 'suspected-unavailable'].includes(finding.category) ? finding.category : 'manual-review';
  return {...row, result, ...finding};
}

function cell(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('|', '%7C').replaceAll('`', '%60').replaceAll('[', '&#91;').replace(/[\r\n]/g, ' ');
}

export function summarize(results) {
  const counts = {reachable: 0, 'manual-review': 0, 'suspected-unavailable': 0};
  const categoryCounts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  for (const row of results) {
    counts[row.result]++;
    categoryCounts[row.category]++;
  }
  return {total: results.length, counts, categoryCounts};
}

export function markdown(report) {
  const {results, categoryCounts, total, sourceErrors} = report;
  const review = results.filter(row => !['reachable', 'skipped-example'].includes(row.category));
  const rest = results.filter(row => ['reachable', 'skipped-example'].includes(row.category));
  return [
    '# Public link check', '',
    report.checkedAt + ' · 共 ' + total + ' 条，待复核 ' + review.length + ' 条', '',
    Object.entries(labels).map(([key, label]) => label + ' ' + categoryCounts[key]).join(' · '), '',
    sourceErrors.length ? '**公开 /api/data 读取失败，覆盖不完整。** ' + cell(sourceErrors[0].error) : '已包含线上 /api/data。', '',
    '仅做公开 HTTP 只读检查，不执行命令、不验证服务功能、不自动修改链接。无 HTTP 响应时列出最后尝试的地址。', '',
    '| 原链接 | 最终目标 | HTTP | 分类 | 原因 | 来源 | Result |',
    '|---|---|---|---|---|---|---|',
    ...[...review, ...rest].map(row => '| ' + [row.url, row.finalURL, row.status ?? '—', labels[row.category], row.note, row.sources.join(', '), row.result].map(cell).join(' | ') + ' |'), '',
  ].join('\n');
}

async function main() {
  const sources = [];
  const sourceErrors = [];
  const limited = new Set();
  const request = url => requestPublic(url, 0, limited);
  for (const path of ['src/default-data.json', 'src/weekly-002.json', 'src/tool-guides.json', 'public/data/posts.json', 'public/data/default-data.json', 'src/legacy-article.ts', 'src/main.ts', 'functions/[[path]].ts']) {
    const text = await readFile(path, 'utf8');
    const data = path.endsWith('.json') ? JSON.parse(text) : [...text.matchAll(/href="(https:\/\/[^"$]+)"/g)].map(m => m[1]);
    sources.push({source: path, data});
  }
  try {
    const res = await request(apiURL);
    if (res.status !== 200) throw new Error('HTTP ' + res.status);
    const data = JSON.parse(res.body);
    if (!Array.isArray(data?.tools)) throw new SyntaxError('Missing tools');
    sources.push({source: apiURL, data});
  } catch (error) {
    const reason = /^HTTP \d+$/.test(error.message) ? error.message : assessError(error).note;
    sourceErrors.push({source: apiURL, error: error instanceof SyntaxError ? 'Invalid JSON' : reason});
  }

  const links = new Map();
  for (const {source, data} of sources) {
    for (const url of collectLinks(data)) {
      if (!links.has(url)) links.set(url, []);
      links.get(url).push(source);
    }
  }
  // Serialize each host so its remaining links can be skipped immediately after a 429.
  const hosts = new Map();
  for (const entry of links) {
    const host = URL.parse(entry[0])?.hostname.replace(/\.$/, '');
    if (!hosts.has(host)) hosts.set(host, []);
    hosts.get(host).push(entry);
  }
  const pending = [...hosts.values()].sort((a, b) => b.length - a.length);
  const results = [];
  await Promise.all(Array.from({length: 4}, async () => {
    while (pending.length) {
      for (const [url, from] of pending.shift()) results.push(await checkLink(url, from, request));
    }
  }));
  results.sort((a, b) => a.url.localeCompare(b.url));
  const summary = summarize(results);
  const report = {
    checkedAt: new Date().toISOString(),
    scope: 'Public HTTPS read only. No credentials, scripts executed, paid APIs or service mutation.',
    sourceErrors, ...summary, results,
  };
  const dir = process.env.LINK_REPORT_DIR || 'reports';
  await mkdir(dir, {recursive: true});
  await writeFile(join(dir, 'public-links.json'), JSON.stringify(report, null, 2) + '\n');
  const table = markdown(report);
  await writeFile(join(dir, 'public-links.md'), table);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, table);
  console.log(JSON.stringify({...summary, sourceErrors}));
  if (sourceErrors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
