import { test } from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { assessResponse, checkLink, classify, collectLinks, isPublicIP, markdown, requestPublic, summarize } from '../scripts/check-links.mjs';
test('link checker rejects private, mapped and non-global IPs', () => {
 for (const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','172.16.0.1','192.168.1.1','::1','::ffff:8.8.8.8','fc00::1','fe80::1','2001:db8::1']) assert.equal(isPublicIP(ip), false, ip);
 for (const ip of ['8.8.8.8','2606:4700::1111']) assert.equal(isPublicIP(ip), true, ip);
});
test('HTTP findings do not equate denied requests with broken links', () => {
 assert.equal(classify(403), 'manual-review'); assert.equal(classify(404), 'suspected-unavailable'); assert.equal(classify(410), 'suspected-unavailable'); assert.equal(classify(200), 'reachable');
});
test('link extraction includes commands and guide text but deduplicates', () => {
 assert.deepEqual(collectLinks({cmd:'curl https://example.com/a | sh',guide:['https://example.com/a','https://example.org/']}), ['https://example.com/a','https://example.org/']);
});

const sources = ['src/default-data.json', 'https://onemjj.com/api/data'];
const humanCheck = '<title>Just a moment...</title><script>window._cf_chl_opt={}</script>';

test('Better Stack and Cloudflare privacy content can mention captcha and load widgets', async () => {
  const pages = [
    ['https://betterstack.com/status-page', '<title>Status page | Better Stack</title><script src="https://hcaptcha.com/1/api.js"></script><main>Share your uptime</main>'],
    ['https://www.cloudflare.com/privacypolicy/', '<title>Privacy Policy</title><article>CAPTCHA may verify you are human in just a moment.</article><script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script>'],
  ];
  for (const [url, body] of pages) {
    const row = await checkLink(url, sources, async finalURL => ({status: 200, body, finalURL}));
    assert.equal(row.category, 'reachable', url);
    assert.equal(row.result, 'reachable');
  }
});

test('DNS Checker, LowEndTalk and SecurityTrails challenges differ from ordinary denials', async () => {
  const cases = [
    {url: 'https://dnschecker.org/', body: humanCheck},
    {url: 'https://lowendtalk.com/', body: '<form id="challenge-form">Enable JavaScript and cookies to continue</form>'},
    {url: 'https://securitytrails.com/', headers: {'cf-mitigated': 'challenge'}},
  ];
  for (const evidence of cases) {
    const row = await checkLink(evidence.url, sources, async finalURL => ({...evidence, status: 403, finalURL}));
    assert.equal(row.category, 'challenge', evidence.url);
    assert.equal(row.result, 'manual-review');
  }
  assert.equal(assessResponse({status: 403, body: 'Forbidden. No captcha available.'}).category, 'restricted');
  assert.equal(assessResponse({status: 403, body: '<title>Attention Required! | Cloudflare</title><h1>You have been blocked</h1>'}).category, 'restricted');
  assert.equal(assessResponse({status: 200, body: '<script>window._cf_chl_opt={}; load("/cdn-cgi/challenge-platform/h/g/orchestrate/chl_page/v1")</script>'}).category, 'challenge');
  assert.equal(assessResponse({status: 200, body: '<h1>Verify you are human</h1><div class="cf-turnstile"></div>'}).category, 'challenge');
  assert.equal(assessResponse({status: 200, body: '<script>const sample="<title>Just a moment...</title>"</script>'}).category, 'reachable');
});

test('AboutAds redirect retains final 429 and suppresses follow-up requests, including after redirects', async t => {
  const url = 'https://www.aboutads.info/choices/';
  const target = 'https://optout.aboutads.info/';
  const calls: string[] = [];
  const limited = new Set<string>();
  t.mock.method(dns, 'lookup', async () => [{address: '8.8.8.8', family: 4}]);
  t.mock.method(https, 'get', (input: URL, _options: unknown, respond: (res: Readable) => void) => {
    calls.push(input.href);
    const req = new EventEmitter();
    const redirect = input.href === url;
    const res = Object.assign(Readable.from([Buffer.from(humanCheck)]), {
      statusCode: redirect ? 302 : 429,
      headers: redirect ? {location: target} : {'retry-after': '3600'},
    });
    res.on('end', () => req.emit('close'));
    respond(res);
    return req;
  });
  const request = (raw: string) => requestPublic(raw, 0, limited);
  const row = await checkLink(url, sources, request);
  assert.equal(row.category, 'rate-limited');
  assert.equal(row.status, 429);
  assert.equal(row.finalURL, target);
  assert.match(row.note, /3600/);
  const skipped = await checkLink(target + 'other', sources, request);
  assert.equal(skipped.category, 'rate-limited');
  assert.equal(skipped.status, null);
  assert.deepEqual(calls, [url, target]);
  const results = [row, skipped];
  const summary = summarize(results);
  assert.equal(summary.categoryCounts['rate-limited'], 2);
  assert.equal(summary.counts['manual-review'], 2);
  const table = markdown({...summary, results, sourceErrors: [], checkedAt: row.checkedAt});
  for (const value of [url, target, '429', '访问限流 2', row.note, ...sources]) assert.ok(table.includes(value));
});

test('OpenAI authentication and transport errors depend on observed evidence', async () => {
  const url = 'https://api.openai.com/v1/models';
  const auth = await checkLink(url, sources, async finalURL => ({status: 401, finalURL}));
  assert.equal(auth.category, 'authentication');
  assert.equal(auth.result, 'manual-review');
  const timeout = await checkLink(url, sources, async () => { throw new Error('timeout'); });
  assert.equal(timeout.category, 'connection-error');
  assert.match(timeout.note, /超时/);
  assert.equal(timeout.status, null);
  const tls = await checkLink(url, sources, async () => { throw Object.assign(new Error(), {code: 'ERR_TLS_CERT_ALTNAME_INVALID'}); });
  assert.match(tls.note, /TLS/);
  assert.equal(tls.category, 'connection-error');
});

test('crt.sh gateway errors are transient while 404 and 410 require manual confirmation', async () => {
  for (const status of [502, 503, 404, 410]) {
    const row = await checkLink('https://crt.sh/', sources, async finalURL => ({status, finalURL}));
    assert.equal(row.category, status >= 500 ? 'connection-error' : 'suspected-unavailable');
    assert.equal(row.result, status >= 500 ? 'manual-review' : 'suspected-unavailable');
  }
});

test('LMArena may time out or reach Arena, which can challenge with HTTP 200', async () => {
  const url = 'https://lmarena.ai/';
  const finalURL = 'https://arena.ai/';
  const timeout = await checkLink(url, sources, async () => { throw new Error('timeout'); });
  assert.equal(timeout.finalURL, url);
  assert.equal(timeout.category, 'connection-error');
  const redirect = await checkLink(url, sources, async () => ({status: 200, finalURL, body: humanCheck}));
  assert.equal(redirect.url, url);
  assert.equal(redirect.finalURL, finalURL);
  assert.equal(redirect.category, 'challenge');
  assert.equal(redirect.result, 'manual-review');
  const direct = await checkLink(finalURL, sources, async () => ({status: 200, finalURL, body: '<title>Arena</title>'}));
  assert.equal(direct.category, 'reachable');
});

test('reserved examples, private addresses and unsafe destinations never reach HTTPS', async t => {
  const lookup = t.mock.method(dns, 'lookup', async () => [{address: '8.8.8.8'}, {address: '127.0.0.1'}]);
  const get = t.mock.method(https, 'get', () => { throw new Error('Unexpected request'); });
  for (const host of ['gateway.example.com', 'example.net', 'demo.example.org.', 'example.invalid']) {
    const row = await checkLink('https://' + host + '/v1', sources);
    assert.equal(row.category, 'skipped-example');
  }
  assert.equal(lookup.mock.callCount(), 0);
  for (const url of ['http://onemjj.com/', 'https://127.0.0.1/', 'https://onemjj.com:8080/', 'https://private-user@onemjj.com/', 'https://onemjj.com/']) {
    const row = await checkLink(url, sources);
    assert.equal(row.category, 'restricted');
    assert.ok(!JSON.stringify(row).includes('private-user'));
  }
  assert.equal(lookup.mock.callCount(), 1);
  assert.equal(get.mock.callCount(), 0);
});
