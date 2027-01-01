import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

test('publish waits for independent editions, public visibility and a complete sitemap', context => {
  const root = mkdtempSync(join(tmpdir(), 'article-publish-'));
  context.after(() => rmSync(root, {recursive:true,force:true}));
  mkdirSync(join(root,'scripts'));
  mkdirSync(join(root,'public/data'),{recursive:true});
  for(const file of ['scripts/sync-blog-posts.mjs','public/sitemap.xml']) copyFileSync(file,join(root,file));
  const run = (mode:string) => execFileSync(process.execPath,['scripts/sync-blog-posts.mjs',mode],{cwd:root,encoding:'utf8'}).trim();
  const tags = join(root,'public/data/post-tags.json');
  writeFileSync(tags, '{}');
  const article = {slug:'sample',date:'2026-01-01',title:'Title',excerpt:'Lead',content:'Body',tags:[]};
  const save = (suffix:string, rows:object[]) => writeFileSync(join(root,'public/data/posts'+suffix+'.json'), JSON.stringify(rows));
  for(const suffix of ['','-zh-tw','-en','-ja']) save(suffix,suffix==='-ja'?[]:[article]);
  assert.equal(run('--check'),'pending');
  run('--sitemap');
  for(const flag of [{draft:true},{private:true},{status:'draft'},{visibility:'private'},{listed:false},{published:false},{publishAt:'2100-01-01'}]) {
    save('-ja',[{...article,...flag}]);
    assert.equal(run('--check'),'pending');
  }
  save('-ja',[article]);
  assert.equal(run('--check'),'ready');
  save('', [{...article, tags:['新标签']}]);
  assert.equal(run('--check'),'pending');
  writeFileSync(tags, JSON.stringify({'新标签':['新标签','新標籤','New tag','']}));
  assert.equal(run('--check'),'pending');
  writeFileSync(tags, JSON.stringify({'新标签':['新标签','新標籤','New tag','新タグ']}));
  assert.equal(run('--check'),'ready');
  const map=readFileSync(join(root,'public/sitemap.xml'),'utf8');
  for(const prefix of ['','/zh-tw','/en','/ja']) assert.ok(map.includes('<loc>https://onemjj.com'+prefix+'/blog/sample/</loc>'));
  run('--sitemap');
  assert.equal(readFileSync(join(root,'public/sitemap.xml'),'utf8'),map);
});
