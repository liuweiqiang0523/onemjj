import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const launchd = 'cloudflare-tunnel-security-upgrade';
const gateway = 'gateway-basic-auth-without-login';
const command = 'launchctl kickstart -k gui/$(id -u)/<现有服务标签>';
const member = '"basic_auth_file": "<key>-cf.htpasswd"';

function verify(slug: string, language: string, snippet: string) {
  const root = mkdtempSync(join(tmpdir(), 'onemjj-snippets-'));
  try {
    for (const dir of ['scripts', 'src', 'public/data']) {
      mkdirSync(join(root, dir), { recursive: true });
    }
    const script = join(root, 'scripts/verify-snippets.py');
    copyFileSync(new URL('../scripts/verify-snippets.py', import.meta.url), script);
    for (const file of ['src/default-data.json', 'src/weekly-002.json', 'public/data/default-data.json']) {
      writeFileSync(join(root, file), '{}');
    }
    const content = ['```' + language, snippet, '```'].join('\n');
    writeFileSync(join(root, 'public/data/posts.json'), JSON.stringify([{ slug, content }]));
    return spawnSync('python3', [script], { encoding: 'utf8' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('the documented launchd placeholder is literal only in its original example', () => {
  const result = verify(launchd, 'bash', command);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).checks[0].kind, 'bash');
  assert.match(verify('other', 'bash', command).stderr, /AssertionError/);
  assert.match(verify(launchd, 'bash', 'echo >').stderr, /AssertionError/);
});

test('the documented JSON member does not relax JSON syntax elsewhere', () => {
  const result = verify(gateway, 'json', member);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).checks[0].kind, 'json');
  assert.match(verify('other', 'json', member).stderr, /JSONDecodeError/);
  assert.match(verify(gateway, 'json', member + ',').stderr, /JSONDecodeError/);
});
