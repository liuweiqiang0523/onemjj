import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { refreshPublicContent } from '../src/content-refresh';
import { weeklyForPath, renderWeeklyPaper } from '../src/weekly';
const read=(name:string)=>JSON.parse(readFileSync(new URL('../src/'+name,import.meta.url),'utf8'));
test('known 004 promotes through 005 to 006 and preserves both archives and catalogue',()=>{
 const input=read('default-data.json'); input.weekly=read('weekly-004.json'); input.weeklyArchives=input.weeklyArchives.filter((w:any)=>w.issue!=='004');
 const result=refreshPublicContent(input);
 assert.equal(result.weekly.issue,'006');
 assert.deepEqual(weeklyForPath(result,'/weekly/004/'),input.weekly);
 assert.equal(weeklyForPath(result,'/weekly/005/')?.issue,'005');
 for(const k of Object.keys(input).filter(k=>!['weekly','weeklyArchives'].includes(k))) assert.deepEqual(result[k],input[k]);
 assert.deepEqual(refreshPublicContent(result),result);
 assert.match(renderWeeklyPaper(result,'/weekly/004/'),/返回最新一期/);
 assert.match(renderWeeklyPaper(result,'/weekly/'),/第005期归档/);
});
test('custom 004 edits are never overwritten',()=>{
 const input=read('default-data.json'); input.weekly=read('weekly-004.json');input.weekly.sections[0].body+='自定义';
 assert.deepEqual(refreshPublicContent(input),input);
});
test('known 005 promotes once and remains available as an archive',()=>{
 const input=read('default-data.json'); input.weekly=read('weekly-005.json'); input.weeklyArchives=input.weeklyArchives.filter((w:any)=>w.issue!=='005');
 const result=refreshPublicContent(input);
 assert.equal(result.weekly.issue,'006');
 assert.deepEqual(weeklyForPath(result,'/weekly/005/'),input.weekly);
 assert.deepEqual(refreshPublicContent(result),result);
});
