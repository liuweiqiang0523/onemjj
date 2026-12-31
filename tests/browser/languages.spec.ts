import { test, expect } from './fixtures';

const prefixes = { 'zh-CN': '', 'zh-TW': '/zh-tw', en: '/en', ja: '/ja' };

test('the server menu keeps the fragment before the app loads', async ({ page }) => {
  const route = '/blog/keeping-ai-model-catalogs-in-sync/?via=legacy%20link#scheduled-sync-needs-a-failure-boundary';
  await page.route('**/assets/*.js', request => request.abort());
  await page.route('**/en/blog/keeping-ai-model-catalogs-in-sync/**', async request => {
    const response = await request.fetch();
    const html = await response.text();
    const menu = '<div id="seo-content"><div class="lang-switch"><a lang="ja" href="/ja/blog/keeping-ai-model-catalogs-in-sync/">日本語</a></div></div>';
    await request.fulfill({ response, body: html.replace('<div id="app"></div>', menu) });
  });
  await page.goto('/en' + route);
  await expect(page.locator('#seo-content .lang-switch a[lang="ja"]')).toHaveAttribute('href', '/ja' + route);
});

test('switching languages keeps local search filters without publishing search terms', async ({ page }) => {
  await page.goto('/en/?ref=home#tools');
  await page.locator('[data-cat="AI"]').click();
  await page.getByRole('searchbox').fill('SafeRelay');
  await page.locator('.top [lang="ja"]').click();
  await expect(page.getByRole('searchbox')).toHaveValue('SafeRelay');
  await expect(page.locator('[data-cat="AI"]')).toHaveClass(/active/);
  await expect(page).toHaveURL(/\/ja\/\?ref=home#tools$/);
  await page.reload();
  await page.locator('.post-card[href="/ja/blog/saferelay-telegram-private-chat-bot/"]').click();
  await expect(page.locator('h1')).toContainText('SafeRelay');
  await expect(page.locator('h1')).toContainText('トピック');
  await page.goto('/en/tools/network/');
  const mail = await page.locator('.feedback a[href^="mailto:"]').getAttribute('href');
  const body = new URL(mail!).searchParams.get('body');
  expect(body).toContain('https://onemjj.com/en/tools/network/');
  expect(body).toContain('OneMJJ content feedback');
  await expect(page.locator('.feedback [data-copy]')).toHaveAttribute('data-copy', body!);
});

for (const width of [320, 1440]) test(`language links preserve route, query, fragment and history at ${width}`, async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width, height: 844 });
  const path = '/weekly/016/?ref=one&from=two#story';
  for (const [locale, prefix] of Object.entries(prefixes)) {
    await page.goto(prefix + path);
    const menu = page.locator('.top .lang-switch');
    await expect(menu.locator('[aria-current]')).toHaveAttribute('lang', locale);
    for (const [target, destination] of Object.entries(prefixes)) {
      const link = menu.locator(`[lang="${target}"]`);
      await expect(link).toHaveAttribute('href', destination + path);
      await expect(link).toBeInViewport();
    }
    await expect(page.locator('.weekly header')).toContainText('016');
    await expect(page.locator('link[hreflang="ja"][rel="alternate"]')).toHaveAttribute('href', 'https://onemjj.com/ja/weekly/016/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.locator('.top [lang="zh-CN"]').click();
  await expect(page.locator('.top [aria-current="true"]')).toHaveAttribute('lang', 'zh-CN');
  await page.reload();
  await expect(page.locator('.top [lang="en"]')).toHaveAttribute('href', '/en' + path);
  await page.goBack();
  await expect(page.locator('.top [aria-current="true"]')).toHaveAttribute('lang', 'ja');
  await page.goForward();
  await expect(page.locator('.top [aria-current="true"]')).toHaveAttribute('lang', 'zh-CN');
});

test('localized search, navigation and heading anchors survive language changes', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('searchbox').fill('TeleDeck');
  const card = page.locator('.post-card').first();
  await expect(card).toHaveAttribute('href', /^\/en\/blog\//);
  await expect(card).not.toContainText('分钟');
  await card.click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://onemjj.com' + new URL(page.url()).pathname);
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue('TeleDeck');
  await page.goto('/en/blog/teledeck-one-session-one-runtime/');
  await page.locator('.post-toc a').first().click();
  await expect(page.locator('.top [lang="ja"]')).toHaveAttribute('href', /#.+/);
  await page.locator('.top [lang="ja"]').click();
  await expect(page.locator('.top [lang="ja"]')).toHaveAttribute('aria-current', 'true');
  const anchor = decodeURIComponent(new URL(page.url()).hash.slice(1));
  await expect(page.locator(`.post-body [id="${anchor}"]`)).toBeInViewport();
  await page.locator('.brand').click();
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href', 'https://onemjj.com/en/');
});
