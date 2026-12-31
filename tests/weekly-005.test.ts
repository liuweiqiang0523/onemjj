import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { refreshPublicContent } from '../src/content-refresh';
import { weeklyForPath, renderWeeklyPaper } from '../src/weekly';
const read=(name:string)=>JSON.parse(readFileSync(new URL('../src/'+name,import.meta.url),'utf8'));
test('known 004 promotes through 005 to 017 and preserves prior archives and catalogue',()=>{
 const input=read('default-data.json'); input.weekly=read('weekly-004.json'); input.weeklyArchives=input.weeklyArchives.filter((w:any)=>w.issue<'004');
 const result=refreshPublicContent(input);
 assert.equal(result.weekly.issue,'017');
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
 const input=read('default-data.json'); input.weekly=read('weekly-005.json'); input.weeklyArchives=input.weeklyArchives.filter((w:any)=>w.issue<'005');
 const result=refreshPublicContent(input);
 assert.equal(result.weekly.issue,'017');
 assert.deepEqual(weeklyForPath(result,'/weekly/005/'),input.weekly);
 assert.deepEqual(refreshPublicContent(result),result);
});
test('006 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');d.weekly=read('weekly-006.json');d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'006');
 const result=refreshPublicContent(d);assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(weeklyForPath(result,'/weekly/006/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/006/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';assert.deepEqual(refreshPublicContent(d),d);
});
test('007 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');d.weekly=read('weekly-007.json');d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'007');
 const result=refreshPublicContent(d);assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(weeklyForPath(result,'/weekly/007/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/007/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';assert.deepEqual(refreshPublicContent(d),d);
});
test('008 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');d.weekly=read('weekly-008.json');d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'008');
 const result=refreshPublicContent(d);assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-009.json'),read('weekly-010.json'),read('weekly-011.json'),read('weekly-012.json'),read('weekly-013.json'),read('weekly-014.json'),read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/008/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/008/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';assert.deepEqual(refreshPublicContent(d),d);
});
test('009 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');d.weekly=read('weekly-009.json');d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'009');
 const result=refreshPublicContent(d);assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-010.json'),read('weekly-011.json'),read('weekly-012.json'),read('weekly-013.json'),read('weekly-014.json'),read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/009/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/009/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';assert.deepEqual(refreshPublicContent(d),d);
});
test('010 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');d.weekly=read('weekly-010.json');d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'010');
 const result=refreshPublicContent(d);assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-011.json'),read('weekly-012.json'),read('weekly-013.json'),read('weekly-014.json'),read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/010/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/010/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';assert.deepEqual(refreshPublicContent(d),d);
});
test('011 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');d.weekly=read('weekly-011.json');d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'011');
 const result=refreshPublicContent(d);assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-012.json'),read('weekly-013.json'),read('weekly-014.json'),read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/011/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/011/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';assert.deepEqual(refreshPublicContent(d),d);
});
test('012 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');
 d.weekly=read('weekly-012.json');
 d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'012');
 const result=refreshPublicContent(d);
 assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-013.json'),read('weekly-014.json'),read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/012/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/012/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';
 assert.deepEqual(refreshPublicContent(d),d);
});
test('013 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');
 d.weekly=read('weekly-013.json');
 d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'013');
 const result=refreshPublicContent(d);
 assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-014.json'),read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/013/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/013/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';
 assert.deepEqual(refreshPublicContent(d),d);
});
test('014 promotes exactly; custom latest and archived edits survive',()=>{
 const d=read('default-data.json');
 d.weekly=read('weekly-014.json');
 d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'014');
 const result=refreshPublicContent(d);
 assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-015.json'),read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/014/'),d.weekly);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/014/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';
 assert.deepEqual(refreshPublicContent(d),d);
});
test('015 promotes once without changing customized latest or archived content',()=>{
 const d=read('default-data.json');
 d.weekly=read('weekly-015.json');
 d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'015');
 const result=refreshPublicContent(d);
 assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly,read('weekly-016.json')]);
 assert.deepEqual(weeklyForPath(result,'/weekly/015/'),d.weekly);
 assert.deepEqual(refreshPublicContent(result),result);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/015/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';
 assert.deepEqual(refreshPublicContent(d),d);
});
test('016 promotes once without changing customized latest or archived content',()=>{
 const d=read('default-data.json');
 d.weekly=read('weekly-016.json');
 d.weeklyArchives=d.weeklyArchives.filter((w:any)=>w.issue<'016');
 const result=refreshPublicContent(d);
 assert.deepEqual(result.weekly,read('weekly-017.json'));
 assert.deepEqual(result.weeklyArchives,[...d.weeklyArchives,d.weekly]);
 assert.deepEqual(weeklyForPath(result,'/weekly/016/'),d.weekly);
 assert.deepEqual(refreshPublicContent(result),result);
 d.weeklyArchives.push({...d.weekly,headlineTitle:'勘误'});
 assert.equal(weeklyForPath(refreshPublicContent(d),'/weekly/016/')?.headlineTitle,'勘误');
 d.weekly.sections[0].body+='自定义';
 assert.deepEqual(refreshPublicContent(d),d);
});
