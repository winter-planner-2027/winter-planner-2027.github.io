'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'..','docs');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const schedule=read('schedule.js'),catalog=read('catalog.js'),app=read('app.js');
const records=vm.runInNewContext(catalog+'\nCATALOG');
const courses=vm.runInNewContext(schedule+'\nCOURSES');
const key='sotka-january-2027-v1';
assert.equal(new Set(records.map(r=>r.id)).size,records.length);
assert.equal(records.filter(x=>x.legacyKey).length,165);
for(const [i,c] of courses.entries())for(const [j,row] of c.items.entries()){
 const r=records.find(x=>x.legacyKey===i+'-'+j);
 assert(r);assert.equal(r.title,row[2]);assert.equal(r.time,row[1]);assert.equal(r.grade,row[3]);assert.equal(Number(r.date.slice(-2)),row[0]);assert.equal(r.teacher,c.teacher);assert.equal(r.subject,c.subject);
}
for(const r of records){assert(r.title.trim());assert(r.subject);assert(['practice','theory'].includes(r.type));assert([0,10,11].includes(r.grade));assert(!r.date||/^\d{4}-\d{2}-\d{2}$/.test(r.date));assert(!r.availableFrom||/^\d{4}-\d{2}-\d{2}$/.test(r.availableFrom));}
const core=app.slice(0,app.indexOf('function renderStats()'));
const matches=app.slice(app.indexOf('const teacherFilterValue='),app.indexOf('function currentArchiveFilters()')).replace(/const archiveCatalogSubjects=.*?\nfor\(const subject.*?\n/s,'');
function boot(data,customCatalog=catalog){
 const memory=new Map(data?[[key,JSON.stringify(data)]]:[]), dom=new Map();
 const ctx=vm.createContext({document:{querySelectorAll:()=>[],getElementById(id){if(!dom.has(id))dom.set(id,{});return dom.get(id)}},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},setTimeout,clearTimeout,console});
 vm.runInContext(schedule+'\n'+customCatalog+'\n'+read('snow-game.js')+'\n'+core+'\n'+matches,ctx);
 const run=script=>vm.runInContext(script,ctx);
 return {memory,run,read:()=>JSON.parse(run('JSON.stringify(state)'))};
}
const legacy={days:{1:{rest:true,note:'Заметка',tasks:[{id:'one',title:'Своя задача',subject:'Русский язык',done:false}]},8:{rest:false,note:'Практика',tasks:[{id:'web',title:'Аудирование. Задания 1 и 2',subject:'Английский язык',session:'0-0',grade:10,done:true}]},31:{rest:false,note:'Итоги',tasks:[]}},goals:[{id:'g',subject:'История',current:'40',target:'85',focus:'Даты'}],priorities:['a','b','c'],rhythm:'4',restPlan:'Воскресенье',habits:[{id:'h',name:'Повторение',days:[1,8,31]}],reflection:{success:'Успех',difficulty:'Сложно',next:'Продолжу'},grade:10,course:0};
const a=boot(legacy), migrated=a.read();
assert.equal(migrated.schemaVersion,2);
for(const k of ['goals','priorities','rhythm','restPlan','habits','reflection','grade','course'])assert.deepEqual(migrated[k],legacy[k]);
for(const d of [1,8,31]){assert.equal(migrated.days[d].note,legacy.days[d].note);assert.equal(migrated.days[d].rest,legacy.days[d].rest);assert.equal(migrated.days[d].tasks.length,legacy.days[d].tasks.length)}
assert.equal(migrated.days[8].tasks[0].done,true);
assert.equal(migrated.days[8].tasks[0].id,'web');
assert.equal(migrated.days[8].tasks[0].session,'j-pr-0-0');
assert.equal(a.run("sessions.get(state.days[8].tasks[0].session).title"),legacy.days[8].tasks[0].title);
assert.equal(a.run('persist()'),true);
assert.equal(a.memory.get(key+'-before-catalog-v2'),JSON.stringify(legacy));
assert.deepEqual(boot(JSON.parse(a.memory.get(key))).read(),migrated);
console.log('PASS: migration, legacy ID mapping, preservation of all existing data, reload and original backup');
const baseline=a.run('totals().tasks');
assert(a.run('archiveSessions.length>0'));assert.equal(a.run('totals().tasks'),baseline);
for(const month of ['2026-10','2026-11','2026-12'])for(const grade of ['10','11'])for(const type of ['theory','practice'])assert(a.run('archiveSessions.filter(r=>archiveMatch(r,'+JSON.stringify({month,grade,type})+')).length')>0);
assert(a.run("archiveSessions.filter(r=>archiveMatch(r,{grade:'10'})).length")>0);
assert.equal(a.run("archiveSessions.filter(r=>archiveMatch(r,{month:'2026-09',grade:'11',subject:'Английский язык',teacher:'Айзиля Мусина',type:'theory',search:'STATIVE VERBS'})).length"),1);
assert(a.run("addCatalogTask(archiveSessions[0],4,11)"));
assert(!a.run("addCatalogTask(archiveSessions[0],6,11)"));
assert.equal(a.run('totals().tasks'),baseline+1);
assert.equal(a.run('bySession(archiveSessions[0].id).day'),4);
assert(a.run("bySession(archiveSessions[0].id).task.done=true;persist()"));
let restored=boot(JSON.parse(a.memory.get(key)));
assert.equal(restored.run('bySession(archiveSessions[0].id).task.done'),true);
restored.run('day(4).tasks=[]');
assert(restored.run('addCatalogTask(archiveSessions[0],6,11)'));
assert.equal(restored.run('bySession(archiveSessions[0].id).day'),6);
console.log('PASS: filters, no debt or automatic additions, chosen date, duplicate protection, completion, reload and re-add after deletion');
assert(a.run("addCatalogTask([...sessions.values()].find(s=>s.month==='2027-01'&&s.type==='theory'),15,10)"));
assert(a.run("day(15).tasks.some(t=>t.type==='theory'&&t.source.availableFrom)"));
const withTheory=a.read();const newId=withTheory.days[15].tasks[0].session;
const removed=boot(withTheory,catalog+'\nCATALOG.splice(CATALOG.findIndex(r=>r.id==='+JSON.stringify(newId)+'),1);');
assert.equal(removed.read().days[15].tasks[0].session,newId);assert.equal(removed.read().days[15].tasks[0].source.title,withTheory.days[15].tasks[0].source.title);
const reordered=boot(withTheory,catalog+'\nCATALOG.reverse();');
assert.equal(reordered.run("sessions.get(state.days[8].tasks[0].session).title"),legacy.days[8].tasks[0].title);
console.log('PASS: theory dates, stable IDs on reorder and snapshot fallback after removal');
const stale=boot(legacy), edited=JSON.stringify({...legacy,rhythm:'7'});
stale.memory.set(key,edited);
assert.equal(stale.run("state.rhythm='2';persist()"),false);
assert.equal(stale.memory.get(key),edited);
console.log('PASS: stale open tab cannot overwrite a newer saved plan');
const transfer=read('plan-export.js').split('function downloadLocal')[0];
a.run(transfer);
const oldExport=JSON.stringify({version:1,planner:legacy});
const restoredV1=JSON.parse(a.run('JSON.stringify(validateBackup('+oldExport+'))'));
assert.deepEqual(restoredV1,migrated);
const currentExport=JSON.stringify({version:2,planner:withTheory});
assert.deepEqual(JSON.parse(a.run('JSON.stringify(validateBackup('+currentExport+'))')),withTheory);
for(const bad of [{version:1,planner:{days:[],goals:[]}},{version:2,planner:{days:{1:{tasks:[{title:17}]}},goals:[]}},{version:7,planner:legacy},{version:2,planner:{days:{32:{tasks:[]}},goals:[]}}])assert.throws(()=>a.run('validateBackup('+JSON.stringify(bad)+')'));
console.log('PASS: verified old and current JSON, preserved settings and progress, rejected malformed backups');
const exportCode=read('plan-export.js');
const reportCode=exportCode.slice(exportCode.indexOf('function reportPeriod'),exportCode.indexOf('function fillDateOptions'));
a.run(reportCode);
const rpt=JSON.parse(a.run('JSON.stringify(buildPlanReport(1,10))'));
assert.equal(rpt.days.length,10);assert(rpt.days[7].tasks.some(t=>t.title===legacy.days[8].tasks[0].title&&t.done));assert.equal(rpt.days[0].note,'Заметка');
console.log('PASS: PDF report uses current plan, exact titles and progress, chosen period');
const pdfLib=read('pdf-fonts.js')+'\n'+read('plan-pdf.js');
const testReport={period:'1–10 января 2027',total:3,done:1,days:[{label:'1 января, пятница',rest:false,note:'Повторить формулы. Наметить план.',tasks:[{title:'Аудирование. Задания 1 и 2',subject:'Английский язык',teacher:'Айзиля Мусина',type:'Практика',done:true},{title:'Повторение: '+('Государство и общество. '.repeat(22)),subject:'Обществознание',type:'Теория',done:false}]},{label:'2 января, суббота',rest:true,note:'Отдых',tasks:[]},{label:'3 января, воскресенье',rest:false,note:'',tasks:[{title:'Подготовиться к пробнику',subject:'История',type:'Своя задача',done:false}]},...Array.from({length:7},(_,i)=>({label:(i+4)+' января',rest:false,note:'',tasks:[]}))]};
fs.mkdirSync('test-output',{recursive:true});
const writePdf=(r,path)=>fs.writeFileSync(path,vm.runInNewContext(pdfLib+'\nPlanPDF.build(report)',{report:r,TextEncoder,Uint8Array,atob}));
writePdf(testReport,'test-output/pdf-test.pdf');
writePdf({...testReport,days:[{label:'1 января, пятница',rest:false,note:'Заметка\n'.repeat(100),tasks:[{title:'Слово\n'.repeat(150),subject:'История',type:'Теория',done:false}]}]},'test-output/pdf-test-long.pdf');
console.log('PASS: PDF generation with long titles and multi-page notes');
const savedSnow=JSON.parse(a.run("SnowGame.enable(state,2);state.snow.name='Пломбир';state.snow.health=70;JSON.stringify(state)"));
const withSnow=JSON.parse(a.run('JSON.stringify(validateBackup('+JSON.stringify({version:2,planner:savedSnow})+'))'));
assert.deepEqual(withSnow,savedSnow);
assert.equal(restoredV1.snow.enabled,false);
assert.throws(()=>a.run('validateBackup('+JSON.stringify({version:2,planner:{...savedSnow,snow:{...savedSnow.snow,health:-1}}})+')'));
console.log('PASS: full JSON backup carries snowman state, name, history; legacy JSON and invalid snow validation');
const badPayloads=[
 '{"version":2,"planner":{"days":{},"goals":[],"__proto__":{"bad":true}}}',
 JSON.stringify({version:2,planner:{...legacy,extra:Array.from({length:15}).reduce(v=>({v}),{})}}),
 JSON.stringify({version:2,planner:{...legacy,days:{1:{tasks:[{id:'one',title:'A'},{id:'one',title:'B'}]}}}}),
 JSON.stringify({version:2,planner:{...legacy,days:{1:{tasks:Array.from({length:101},(_,i)=>({id:String(i),title:'A'}))}}}}),
 JSON.stringify({version:2,planner:{...legacy,days:{1:{tasks:[{title:'A',session:'0-0'},{title:'B',session:'j-pr-0-0'}]}}}}),
];
for(const payload of badPayloads)assert.throws(()=>a.run('validateBackup(JSON.parse('+JSON.stringify(payload)+'))'));
const corrupt=boot({bad:true});
assert(corrupt.run('corruptStored'));assert(!corrupt.run('persist()'));assert.equal(corrupt.memory.get(key),JSON.stringify({bad:true}));assert(corrupt.run('persist({replaceCorrupt:true})'));
console.log('PASS: rejected dangerous JSON keys, excessive nesting, duplicate tasks/sessions and oversized day; corrupt storage protected');
