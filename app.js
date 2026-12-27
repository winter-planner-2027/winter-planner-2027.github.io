'use strict';
const KEY='sotka-january-2027-v1';
const SCHEMA_VERSION=2;
const LEGACY_BACKUP=KEY+'-before-catalog-v2';
const $=id=>document.getElementById(id);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const blank=()=>({schemaVersion:SCHEMA_VERSION,days:{},goals:[],priorities:['','',''],rhythm:'',restPlan:'',habits:[],reflection:{success:'',difficulty:'',next:''},grade:11,course:16,snow:SnowGame.fresh()});
const icons={"calendar":[["rect",{"x":"3","y":"5","width":"18","height":"16","rx":"3"}],["path",{"d":"M7 3v4M17 3v4M3 10h18M7.5 14h1m3.5 0h1m3.5 0h.1M7.5 17.5h1m3.5 0h1"}]],"target":[["circle",{"cx":"12","cy":"12","r":"9.5"}],["circle",{"cx":"12","cy":"12","r":"5.3"}],["circle",{"cx":"12","cy":"12","r":"1.2"}]],"checkSquare":[["rect",{"x":"3","y":"3","width":"18","height":"18","rx":"5"}],["path",{"d":"m8 12 3 3 5.5-6"}]],"checked":[["circle",{"cx":"12","cy":"12","r":"9.5"}],["path",{"d":"m8 12 3 3 5-6"}]],"chart":[["path",{"d":"M3 3v16a2 2 0 0 0 2 2h16M8 16v-5m5 5V5m5 11V8"}]],"help":[["circle",{"cx":"12","cy":"12","r":"9.5"}],["path",{"d":"M9 9a3 3 0 1 1 4.5 2.6C12 12.5 12 13 12 14m0 3h.01"}]],"video":[["rect",{"x":"2","y":"5","width":"14","height":"14","rx":"3"}],["path",{"d":"m16 10 5-3v10l-5-3"}]],"left":[["path",{"d":"m14.5 6-6 6 6 6"}]],"right":[["path",{"d":"m9.5 6 6 6-6 6"}]],"x":[["path",{"d":"m6 6 12 12M6 18 18 6"}]],"plus":[["path",{"d":"M5 12h14M12 5v14"}]],"book":[["path",{"d":"M12 6C8 3 6 3.5 2 4.5v14c4-1 6-1.5 10 1.5 4-3 6-2.5 10-1.5v-14C18 3.5 16 3 12 6v14"}]],"coffee":[["path",{"d":"M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zm14 1h2a3 3 0 0 1 0 6h-2M6 3v2m4-3v3m4-2v2"}]],"edit":[["path",{"d":"m15 5 4 4m-16 12 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z"}]],"snow":[["path",{"d":"M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3.3 7l17.4 10M4 10.5l4-1.1L7 5.5M20 13.5l-4 1.1 1 3.9M3.3 17 20.7 7M7 18.5l1-3.9-4-1.1M17 5.5l-1 3.9 4 1.1"}]],"lock":[["rect",{"x":"4","y":"10","width":"16","height":"11","rx":"3"}],["path",{"d":"M7 10V7a5 5 0 1 1 10 0v3M12 14v3"}]]};
function icon(k){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.9','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);
 for(const [tag,attrs] of Object.prototype.hasOwnProperty.call(icons,k)?icons[k]:[]){const node=document.createElementNS(ns,tag);for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);svg.append(node)}
 return svg;
}
document.querySelectorAll('[data-icon]').forEach(n=>n.replaceChildren(icon(n.dataset.icon)));
const weekday=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
const dayOfWeek=d=>weekday[(d+4)%7];
const subjectNames=[...new Set(COURSES.map(c=>c.subject))];
const sessions=new Map(CATALOG.map(r=>[r.id,{...r,key:r.id,originalDate:r.date,date:r.month==='2027-01'&&r.date?Number(r.date.slice(-2)):null}]));
const legacySessions=new Map(CATALOG.filter(r=>r.legacyKey).map(r=>[r.legacyKey,r.id]));
const archiveSessions=[...sessions.values()].filter(r=>r.month.startsWith('2026-'));
const monthNames={'2026-09':'сентября','2026-10':'октября','2026-11':'ноября','2026-12':'декабря','2027-01':'января'};
function dateLabel(iso){return iso?Number(iso.slice(-2))+' '+(monthNames[iso.slice(0,7)]||iso.slice(0,7)):''}
function info(s,withDate=false){
 const format=s.time==='rec'?'В записи':s.time==='?'?'Уточни тему и время':s.time||'';
 const original=s.originalDate||null;
 const date=withDate?(original?dateLabel(original):s.availableFrom?'Блок доступен с '+dateLabel(s.availableFrom):'Дата не указана'):'';
 return [date,format].filter(Boolean).join(' · ');
}
const typeName=t=>t==='theory'?'Теория':t==='practice'?'Практика':'';
function kind(v){return ['theory','practice'].includes(v)?v:''}
function titleBadge(type){return el('span','lesson-type '+type,typeName(type))}
function canonicalSession(id){return legacySessions.get(id)||id||null}
function recordSnapshot(r){return {title:r.title,subject:r.subject,teacher:r.teacher||'',type:r.type,month:r.month,originalDate:r.originalDate||null,availableFrom:r.availableFrom||null,time:r.time||null}}
function lookupTask(t){return sessions.get(canonicalSession(t.session))||t.source||null}
function bySession(id){for(let d=1;d<=31;d++){const t=day(d,false).tasks.find(t=>canonicalSession(t.session)===id);if(t)return {day:d,task:t}}return null}
function taskFromSession(r,g){return {id:uid(),title:r.title,subject:r.subject,grade:r.grade||g,session:r.id,type:r.type,source:recordSnapshot(r),done:false}}
function addCatalogTask(r,date,g){if(!r||!Number.isInteger(date)||date<1||date>31||bySession(r.id)||day(date,false).tasks.length>=100)return false;day(date).tasks.push(taskFromSession(r,g));return true}
function warning(s,g){
 if(s.time==="?")return "";
 if(s.month==='2027-01'&&s.course===15&&g===10&&s.date===9)return 'На обложке указано 8 января, в списке занятий — 9 января. Сверь дату на платформе.';
 return '';
}
let storedRaw=null,corruptStored=false;
function showStorageConflict(){
 $('saveStatus').textContent='Изменения не сохранены';
 $('storageError').textContent='План изменён в другой вкладке. Скачай копию текущих изменений, затем обнови страницу.';
 $('storageError').hidden=false;
}
function persist(options={}){
 try{
  const current=localStorage.getItem(KEY);
  if(current!==storedRaw){showStorageConflict();return false;}
  if(corruptStored&&!options.replaceCorrupt){showCorruptStorage();return false;}
  if(current&&!corruptStored&&!localStorage.getItem(LEGACY_BACKUP)){
   let old;try{old=JSON.parse(current)}catch{}
   if(old?.schemaVersion!==SCHEMA_VERSION){try{localStorage.setItem(LEGACY_BACKUP,current)}catch{}}
  }
  const event=options.skipSnow?null:SnowGame.sync(state,SnowGame.clock(),options.completion);
  const serialized=JSON.stringify(state);localStorage.setItem(KEY,serialized);storedRaw=serialized;corruptStored=false;
  $('saveStatus').textContent='Сохранено в этом браузере';
  $('storageError').hidden=true;
  if(typeof renderSnow==='function'){try{renderSnow(event)}catch{}}
  return true;
 }catch{
  $('saveStatus').textContent='Изменения не сохранены';
  $('storageError').textContent='Не удалось сохранить изменения. Скачай копию перед выходом.';
  $('storageError').hidden=false;
  return false;
 }
}
const MAX_BACKUP_BYTES=10000000;
function badBackup(){throw new Error('Файл не похож на резервную копию этого планера или содержит повреждённые данные.')}
function assertSafeJson(root){
 // Iterative, bounded inspection also covers unknown legacy fields.
 const stack=[[root,0]];let visited=0;
 while(stack.length){
  const [v,depth]=stack.pop();
  if(++visited>250000||depth>12)badBackup();
  if(v===null||typeof v!=='object')continue;
  const keys=Object.keys(v);
  if(Array.isArray(v)?keys.length>100000:keys.length>128)badBackup();
  if(visited+stack.length+keys.length>250000)badBackup();
  for(const key of keys){
   if(['__proto__','prototype','constructor'].includes(key)||key.length>128)badBackup();
   stack.push([v[key],depth+1]);
  }
 }
}
function validatePlanner(p){
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const fail=badBackup;
 const string=(v,max)=>v===undefined||typeof v==='string'&&v.length<=max;
 const bool=v=>v===undefined||typeof v==='boolean';
 const grade=v=>v===undefined||v===10||v===11;
 const fields=(v,limits)=>object(v)&&Object.entries(limits).every(([k,n])=>string(v[k],n));
 assertSafeJson(p);
 if(!object(p)||p.schemaVersion!==undefined&&![1,2].includes(p.schemaVersion))fail();
 if(!object(p.days)||!Array.isArray(p.goals)||p.goals.length>15||!grade(p.grade)||p.course!==undefined&&(!Number.isInteger(p.course)||!COURSES[p.course]))fail();
 const taskIds=new Set(),sessionIds=new Set();
 for(const [k,d] of Object.entries(p.days)){
  if(!/^(?:[1-9]|[12][0-9]|3[01])$/.test(k)||!object(d)||!bool(d.rest)||!string(d.note,1000)||!Array.isArray(d.tasks)||d.tasks.length>100)fail();
  for(const t of d.tasks){
   if(!fields(t,{id:100,title:1000,subject:60})||typeof t.title!=='string'||!t.title.trim()||!bool(t.done)||!grade(t.grade)||![undefined,null,''].includes(t.session)&&!string(t.session,120)||![undefined,'','theory','practice'].includes(t.type))fail();
   if(t.id){if(taskIds.has(t.id))fail();taskIds.add(t.id)}
   if(t.session){const id=canonicalSession(t.session);if(sessionIds.has(id))fail();sessionIds.add(id)}
   if(t.source!==undefined&&t.source!==null&&(!fields(t.source,{title:1000,subject:100,teacher:120,month:7})||![undefined,'','theory','practice'].includes(t.source.type)||!['originalDate','availableFrom','time'].every(k=>t.source[k]===null||string(t.source[k],k==='time'?20:10))))fail();
  }
 }
 if(!p.goals.every(g=>fields(g,{id:100,subject:60,current:8,target:8,focus:200})))fail();
 if(p.priorities!==undefined&&(!Array.isArray(p.priorities)||p.priorities.length>3||!p.priorities.every(x=>string(x,200))))fail();
 if(!string(p.rhythm,32)||p.rhythm!==undefined&&p.rhythm!==''&&(!Number.isFinite(Number(p.rhythm))||Number(p.rhythm)<0||Number(p.rhythm)>7)||!string(p.restPlan,200))fail();
 if(p.habits!==undefined&&(!Array.isArray(p.habits)||p.habits.length>15||!p.habits.every(h=>fields(h,{id:100,name:100})&&Array.isArray(h.days)&&h.days.length<=31&&h.days.every(d=>Number.isInteger(d)&&d>=1&&d<=31))))fail();
 if(p.snow!==undefined&&!SnowGame.valid(p.snow))fail();
 if(p.reflection!==undefined&&!fields(p.reflection,{success:2000,difficulty:2000,next:2000}))fail();
 return p;
}
function normalize(raw){
 const s=blank(); if(!raw||typeof raw!=='object')return s;
 s.grade=raw.grade===10?10:11;
 s.snow=SnowGame.normalize(raw.snow);
 if(Number.isInteger(raw.course)&&COURSES[raw.course])s.course=raw.course;
 const str=(v,max=2000)=>typeof v==='string'?v.slice(0,max):'';
 const cleanId=v=>str(v,100)||uid();
 const cleanTask=x=>{
  const session=canonicalSession(str(x.session,120)),r=sessions.get(session);
  const old=x.source&&typeof x.source==='object'?x.source:null;
  const source=r?recordSnapshot(r):old?{title:str(old.title,1000),subject:str(old.subject,100),teacher:str(old.teacher,120),type:kind(old.type),month:str(old.month,7),originalDate:str(old.originalDate,10)||null,availableFrom:str(old.availableFrom,10)||null,time:str(old.time,20)||null}:null;
  return {id:cleanId(x.id),title:str(x.title,1000),subject:str(x.subject,60),session,grade:x.grade===10?10:11,done:!!x.done,type:r?.type||kind(x.type)||source?.type||'',source};
 };
 for(let d=1;d<=31;d++){const v=raw.days?.[d];if(!v||typeof v!=='object')continue;
 s.days[d]={rest:!!v.rest,note:str(v.note,1000),tasks:Array.isArray(v.tasks)?v.tasks.slice(0,100).filter(x=>x&&typeof x.title==='string'&&x.title.trim()).map(cleanTask):[]};}
 s.goals=Array.isArray(raw.goals)?raw.goals.slice(0,15).filter(x=>x&&typeof x==='object').map(x=>({id:cleanId(x.id),subject:str(x.subject,60),current:str(x.current,8),target:str(x.target,8),focus:str(x.focus,200)})):[];
 s.priorities=[0,1,2].map(i=>str(raw.priorities?.[i],200));s.rhythm=str(raw.rhythm,32);s.restPlan=str(raw.restPlan,200);
 s.habits=Array.isArray(raw.habits)?raw.habits.slice(0,15).filter(x=>x&&typeof x==='object').map(x=>({id:cleanId(x.id),name:str(x.name,100),days:Array.isArray(x.days)?[...new Set(x.days.filter(n=>Number.isInteger(n)&&n>=1&&n<=31))]:[]})):[];
 for(const k of Object.keys(s.reflection))s.reflection[k]=str(raw.reflection?.[k]);return s;
}
function showCorruptStorage(){
 $('storageError').textContent='Сохранённый план повреждён. Скачай его копию, затем восстанови исправный файл или очисти план. Старые данные не заменены.';
 $('storageError').hidden=false;$('saveStatus').textContent='Сохранение приостановлено';
}
let state=blank();
try{
 storedRaw=localStorage.getItem(KEY);
 if(storedRaw!==null){try{if(storedRaw.length>MAX_BACKUP_BYTES)badBackup();state=normalize(validatePlanner(JSON.parse(storedRaw)))}catch{corruptStored=true;showCorruptStorage()}}
}catch{$('storageError').hidden=false;$('saveStatus').textContent='Хранилище недоступно'}

let selected=Number(Object.keys(state.days).find(k=>state.days[k].tasks.length||state.days[k].note||state.days[k].rest))||1;const now=new Date();if(now.getFullYear()===2027&&now.getMonth()===0)selected=now.getDate();
let toastTimer;
function toast(message){$('toast').textContent=message;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2300)}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function day(d,create=true){return state.days[d]||(create?(state.days[d]={rest:false,note:'',tasks:[]}):{rest:false,note:'',tasks:[]})}
function totals(){let tasks=0,done=0,study=0,rest=0;for(let i=1;i<=31;i++){const d=day(i,false);tasks+=d.tasks.length;done+=d.tasks.filter(t=>t.done).length;if(d.tasks.length)study++;if(d.rest)rest++}return{tasks,done,study,rest,habit:state.habits.reduce((n,h)=>n+h.days.length,0)}}
function renderStats(){let s=totals();$('totalDone').textContent=s.done+' из '+s.tasks;$('studyDays').textContent=s.study;$('restDays').textContent=s.rest;$('reviewDone').textContent=s.done;$('reviewHabit').textContent=s.habit;$('reviewRest').textContent=s.rest}

function renderCalendar(){
 const c=$('calendar');c.replaceChildren();
 for(let i=0;i<4;i++){const ghost=el('span','date-blank',28+i);ghost.setAttribute('aria-hidden','true');c.append(ghost)}
 for(let i=1;i<=31;i++){
  const d=day(i,false),b=el('button','date-cell'+(selected===i?' selected':'')+(d.rest?' rest-day':''),i);
  b.setAttribute('aria-pressed',String(selected===i));
  b.setAttribute('aria-label',i+' января, '+dayOfWeek(i)+(d.rest?', день отдыха':'')+(d.tasks.length?', задач '+d.tasks.length:''));
  const marks=el('span','marks');
  if(d.tasks.length)marks.append(el('i','dot '+(d.tasks.every(t=>t.done)?'done':'task')));
  if(d.rest)marks.append(el('i','dot rest'));
  b.append(marks);
  b.onclick=()=>{selectDay(i,true);c.querySelector('.selected').focus({preventScroll:true})};
  c.append(b);
 }
}
function selectDay(d,reveal=false){
 selected=Math.min(31,Math.max(1,d));renderCalendar();renderDay();
 if(reveal&&matchMedia('(max-width: 800px)').matches)$('dayCard').scrollIntoView({block:'nearest'});
}
function refresh(){renderDay();renderCalendar();renderStats()}
// Quick removal keeps the latest deleted task available for undo in this tab.
let deletedTask=null;
function renderDeleteUndo(){
 const list=$('taskList');
 let panel=$('taskDeleteUndo');
 if(!panel){panel=el('div','task-delete-undo');panel.id='taskDeleteUndo';list.after(panel);}
 if(deletedTask&&deletedTask.plan!==state)deletedTask=null;
 panel.hidden=!deletedTask;
 panel.replaceChildren();
 if(!deletedTask)return;
 const text=el('span','','Занятие удалено · '+deletedTask.date+' января');
 text.setAttribute('role','status');
 const undo=el('button','text-btn','Вернуть');undo.type='button';undo.onclick=undoQuickDelete;
 panel.append(text,undo);
}
function quickDelete(t,date){
 const tasks=day(date,false).tasks,index=tasks.indexOf(t);
 if(index<0)return false;
 tasks.splice(index,1);
 if(!persist()){
  tasks.splice(index,0,t);
  refresh();
  return false;
 }
 deletedTask={plan:state,task:t,date,index};
 refresh();
 // Repeated clicks work without opening the task editor or a dialog.
 const buttons=$('taskList').querySelectorAll('.task-delete');
 (buttons[Math.min(index,buttons.length-1)]||$('taskDeleteUndo').querySelector('button'))?.focus({preventScroll:true});
 return true;
}
function undoQuickDelete(){
 const previous=deletedTask;
 if(!previous||previous.plan!==state){deletedTask=null;renderDeleteUndo();return false;}
 const {task,date,index}=previous;
 const tasks=day(date).tasks;
 if(tasks.length>=100){toast('На этот день уже добавлено 100 задач');return false;}
 if(task.session&&bySession(canonicalSession(task.session))){deletedTask=null;renderDeleteUndo();toast('Это занятие уже в плане');return false;}
 tasks.splice(Math.min(index,tasks.length),0,task);
 if(!persist()){tasks.splice(tasks.indexOf(task),1);refresh();return false;}
 deletedTask=null;selectDay(date);renderStats();toast('Занятие восстановлено');
 return true;
}
function renderDay(){
 const d=day(selected,false),list=$('taskList');
 $('dayPeriod').textContent=dayOfWeek(selected);
 $('dayTitle').textContent=selected+' января';
 $('prev').disabled=selected===1;$('next').disabled=selected===31;
 $('dayNote').value=d.note;$('rest').checked=d.rest;
 const n=d.tasks.filter(t=>t.done).length,total=d.tasks.length;
 $('dayProgressText').textContent='Выполнено '+n+' из '+total;
 $('dayProgressBar').style.width=(total?100*n/total:0)+'%';
 list.replaceChildren();
 if(!total){
  const empty=el('div','empty');
  const pict=el('i');pict.append(icon(d.rest?'coffee':'checkSquare'));
  empty.append(pict,el('span','',d.rest?'Сегодня можно просто отдохнуть.':'На этот день пока нет задач'));
  list.append(empty);
 }
 const sorted=d.tasks.slice().sort((a,b)=>(sessions.get(a.session)?.time||'z').localeCompare(sessions.get(b.session)?.time||'z'));
 for(const t of sorted){
  const s=lookupTask(t),item=el('div','task-item'+(t.done?' complete':''));
  const type=s?.type||t.type;if(type)item.dataset.type=type;
  const check=el('input');check.type='checkbox';check.checked=t.done;
  check.setAttribute('aria-label','Выполнено · '+t.title);
  check.onchange=()=>{t.done=check.checked;persist({completion:t.done?{task:t,day:selected}:null});refresh();$('taskList').children[sorted.indexOf(t)].querySelector('input').focus({preventScroll:true})};
  const copy=el('button','task-copy');copy.title='Изменить или перенести задачу';
  const meta=[s?info(s,true):'',t.subject,s?.teacher].filter(Boolean).join(' · ');
  if(type)copy.append(titleBadge(type));if(s?.month?.startsWith('2026-'))copy.append(el('span','lesson-type archive-mark','Архив'));
  if(meta)copy.append(el('span','task-subject',meta));
  copy.append(el('span','task-name',t.title));
  if(s&&warning(s,t.grade))copy.append(el('small','warning',warning(s,t.grade)));
  const edit=el('i','edit-icon');edit.append(icon('edit'));copy.append(edit);
  copy.onclick=()=>editTask(t);
  const remove=el('button','task-delete');remove.type='button';
  remove.title='Удалить из плана';remove.setAttribute('aria-label','Удалить из плана · '+t.title);
  remove.append(icon('x'));remove.onclick=()=>quickDelete(t,selected);
  item.append(check,copy,remove);list.append(item);
 }
 renderDeleteUndo();
}
$('prev').onclick=()=>selectDay(selected-1);
$('next').onclick=()=>selectDay(selected+1);
$('rest').onchange=()=>{day(selected).rest=$('rest').checked;persist();refresh()};
$('dayNote').oninput=()=>{day(selected).note=$('dayNote').value;persist()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('help').onclick=()=>$('guide').showModal();
$('tryPicker').onclick=()=>{$('guide').close();openPicker()};
subjectNames.forEach(v=>$('subjects').append(new Option(v,v)));
for(let i=1;i<=31;i++)for(const id of ['taskDay','theoryDay','archiveDay'])$(id).append(new Option(i+' января, '+dayOfWeek(i),i));
$('archiveDay').value='1';
let editing=null;
function editTask(t=null){
 editing=t;
 const s=t?lookupTask(t):null;
 $('taskHeading').textContent=t?'Изменить задачу':'Своя задача';
 $('taskTitle').value=t?.title||'';$('subject').value=t?.subject||'';
 $('taskDay').value=selected;
 $('taskType').value=s?.type||t?.type||'';$('taskType').disabled=!!s;
 $('sourceTime').hidden=!s;
 if(s)$('sourceTime').textContent='По расписанию · '+info(s,true)+(s.teacher?' · '+s.teacher:'')+'. '+warning(s,t.grade);
 $('removeTask').hidden=!t;
 $('submitTask').textContent=t?'Сохранить':'Добавить в план';
 $('taskModal').showModal();
}
$('addTask').onclick=()=>editTask();
$('removeTask').onclick=()=>{
 if(!editing||!confirm('Удалить эту задачу из плана?'))return;
 day(selected).tasks=day(selected).tasks.filter(t=>t!==editing);
 $('taskModal').close();persist();refresh();
};
$('taskForm').onsubmit=e=>{
 e.preventDefault();
 const title=$('taskTitle').value.trim(),subject=$('subject').value.trim(),date=Number($('taskDay').value);
 if(!title){$('taskTitle').focus();return}
 if((!editing||date!==selected)&&day(date,false).tasks.length>=100){alert('На этот день уже добавлено 100 задач. Выбери другой день.');return}
 if(editing&&date!==selected)day(selected).tasks=day(selected).tasks.filter(t=>t!==editing);
 const task=editing||{id:uid(),done:false};
 Object.assign(task,{title,subject,type:lookupTask(task)?.type||kind($('taskType').value)});
 if(!editing||date!==selected)day(date).tasks.push(task);
 $('taskModal').close();persist();selectDay(date,true);renderStats();
 toast(editing?'Задача обновлена':'Задача добавлена на '+date+' января');
};

let grade,course,available,picked;
const pickGroups=document.querySelectorAll('[data-grade]');
function openPicker(){
 grade=state.grade;course=state.course;
 $('theoryDay').value=String(selected);
 $('courseSubject').value=COURSES[course].subject;
 renderTeachers();
 $('picker').showModal();$('selectionBody').scrollTop=0;
}
document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=openPicker);
subjectNames.forEach(v=>$('courseSubject').append(new Option(v,v)));
function renderTeachers(){
 const teacher=$('teacher');
 teacher.replaceChildren();
 COURSES.forEach((c,i)=>{if(c.subject===$('courseSubject').value)teacher.append(new Option(c.teacher,i))});
 if(COURSES[course].subject===$('courseSubject').value)teacher.value=course;
 course=Number(teacher.value);
 renderPicker();
}
$('courseSubject').onchange=renderTeachers;
$('teacher').onchange=()=>{course=Number($('teacher').value);renderPicker()};
$('pickType').onchange=renderPicker;
$('theoryDay').onchange=updateSelected;
pickGroups.forEach(b=>b.onclick=()=>{if(+b.dataset.grade!==grade){grade=+b.dataset.grade;renderPicker()}});
function renderPicker(){
 pickGroups.forEach(b=>b.setAttribute('aria-pressed',String(grade===+b.dataset.grade)));
 $('pickError').hidden=true;
 const scheduled=new Map();
 for(let d=1;d<=31;d++)for(const t of day(d,false).tasks)if(t.session)scheduled.set(canonicalSession(t.session),d);
 const rows=[...sessions.values()].filter(s=>s.month==='2027-01'&&s.course===course&&(!s.grade||s.grade===grade)&&(!$('pickType').value||s.type===$('pickType').value));
 available=rows.filter(s=>!scheduled.has(s.key));picked=new Set();
 const box=$('options');box.replaceChildren();
 for(const s of rows){
  const exists=scheduled.get(s.key);
  const option=el('label','option'+(exists?' exists':''));
  const check=el('input');check.type='checkbox';check.checked=!!exists;check.disabled=!!exists;
  check.value=s.key;
  check.onchange=()=>{if(check.checked)picked.add(s.key);else picked.delete(s.key);updateSelected()};
  const desc=el('span','session');
  desc.append(titleBadge(s.type),el('strong','',info(s,true)+(exists?' · Уже в плане на '+exists+' янв.':'')),el('span','',s.title));
  if(warning(s,grade))desc.append(el('small','warning',warning(s,grade)));
  option.append(check,desc);box.append(option);
 }
 updateSelected();
}
function updateSelected(){
 $('pickInfo').textContent=available.length?'Выбрано '+picked.size+' из '+available.length:($('options').children.length?'Все занятия в плане':'Нет занятий по фильтру');
 $('pickAll').hidden=!available.length;
 $('pickAll').textContent=picked.size===available.length?'Снять выбор':'Выбрать все';
 const early=available.some(s=>picked.has(s.key)&&s.type==='theory'&&!s.date&&s.availableFrom&&Number(s.availableFrom.slice(-2))>Number($('theoryDay').value));
 $('pickDateWarning').hidden=!early;
 $('addWebinars').disabled=!picked.size;
 $('addWebinars').textContent='Добавить в план'+(picked.size?' · '+picked.size:'');
}
$('pickAll').onclick=()=>{
 const select=picked.size!==available.length;
 picked=select?new Set(available.map(s=>s.key)):new Set();
 $('options').querySelectorAll('input:not(:disabled)').forEach(c=>c.checked=select);
 updateSelected();
};
$('addWebinars').onclick=()=>{
 const rows=available.filter(s=>picked.has(s.key)&&!bySession(s.id));
 if(!rows.length)return;
 const counts={};
 const target=s=>s.date||Number($('theoryDay').value)||selected;
 for(const s of rows){
  const d=target(s);counts[d]=(counts[d]||0)+1;
  if(day(d,false).tasks.length+counts[d]>100){
   $('pickError').textContent='На '+d+' января можно запланировать до 100 задач.';
   $('pickError').hidden=false;return;
  }
 }
 state.grade=grade;state.course=course;
 for(const s of rows)addCatalogTask(s,target(s),grade);
 const saved=persist();$('picker').close();
 if(location.hash!=='#plan')location.hash='plan';showTab('plan');
 selectDay(rows.some(s=>target(s)===selected)?selected:target(rows[0]),true);renderStats();
 toast(!saved?'Занятия добавлены, но не сохранены в браузере':rows.length===1?'Занятие добавлено на '+target(rows[0])+' января':'Добавлено в план · '+rows.length);
};
function inputField(label,value,placeholder,onchange,{type='text',max=200,cls=''}={}){const l=el('label',cls,label),i=el('input');i.type=type;i.value=value;i.placeholder=placeholder;i.maxLength=max; if(type==='number'){i.min='0';i.max='100';i.inputMode='numeric'} i.oninput=()=>onchange(i.value);l.append(i);return l}
function renderGoals(){const list=$('goalList');list.replaceChildren();if(!state.goals.length)list.append(el('div','empty','Добавь предмет, чтобы отслеживать свою цель в баллах.'));
 for(const g of state.goals){const card=el('div','goal'),top=el('div','goal-top');const subject=el('input');subject.value=g.subject;subject.placeholder='Название предмета';subject.maxLength=60;subject.setAttribute('aria-label','Предмет');subject.oninput=()=>{g.subject=subject.value;persist()};const del=el('button','remove-btn','×');del.setAttribute('aria-label','Удалить предмет');del.onclick=()=>{if(confirm('Удалить предмет и его цель?')){state.goals=state.goals.filter(x=>x.id!==g.id);persist();renderGoals()}};top.append(subject,del);const fields=el('div','goal-fields');fields.append(inputField('Баллы сейчас',g.current,'Например, 40',v=>{g.current=v;persist()},{max:8}),inputField('Цель в баллах',g.target,'Например, 75',v=>{g.target=v;persist()},{max:8}),inputField('Главная тема',g.focus,'Что хочется подтянуть?',v=>{g.focus=v;persist()},{cls:'wide'}));card.append(top,fields);list.append(card)}
 const ps=$('priorities');ps.replaceChildren();state.priorities.forEach((v,i)=>ps.append(inputField('Приоритет '+(i+1),v,'Тема или конкретный навык',x=>{state.priorities[i]=x;persist()})));$('rhythm').value=state.rhythm;$('restPlan').value=state.restPlan;}
$('addGoal').onclick=()=>{if(state.goals.length>=15){toast('Максимум 15 предметов');return}state.goals.push({id:uid(),subject:'',current:'',target:'',focus:''});persist();renderGoals();$('goalList').lastElementChild.querySelector('input')?.focus()};
$('rhythm').oninput=()=>{const v=$('rhythm').value;if(v!==''&&(Number(v)<0||Number(v)>7))return;state.rhythm=v;persist()};
$('restPlan').oninput=()=>{state.restPlan=$('restPlan').value;persist()};
function createHabit(name=''){if(state.habits.length>=15){toast('Максимум 15 привычек');return}state.habits.push({id:uid(),name,days:[]});persist();renderHabits();if(!name)$('habitList').lastElementChild.querySelector('input')?.focus()}
function renderHabits(){const list=$('habitList');list.replaceChildren();if(!state.habits.length){const c=el('div','card empty','Добавь первую привычку или выбери идею ниже.');list.append(c)}
 for(const h of state.habits){const c=el('article','card'),top=el('div','habit-top'),name=el('input');name.placeholder='Название привычки';name.value=h.name;name.maxLength=100;name.setAttribute('aria-label','Название привычки');name.oninput=()=>{h.name=name.value;persist()};const del=el('button','remove-btn','×');del.setAttribute('aria-label','Удалить привычку');del.onclick=()=>{if(confirm('Удалить привычку вместе с отметками?')){state.habits=state.habits.filter(x=>x.id!==h.id);persist();renderHabits();renderStats()}};top.append(name,del);const grid=el('div','habit-grid');const stats=el('div','habit-stats');const label=el('span',null,'Отмечено '+h.days.length+' из 31');stats.append(label);for(let n=1;n<=31;n++){const b=el('button','habit-day'+(h.days.includes(n)?' checked':''),String(n));b.setAttribute('aria-label',n+' января');b.setAttribute('aria-pressed',String(h.days.includes(n)));b.onclick=()=>{if(h.days.includes(n))h.days=h.days.filter(x=>x!==n);else h.days.push(n);b.classList.toggle('checked',h.days.includes(n));b.setAttribute('aria-pressed',String(h.days.includes(n)));label.textContent='Отмечено '+h.days.length+' из 31';persist();renderStats()};grid.append(b)}c.append(top,grid,stats);list.append(c)}}
$('addHabit').onclick=()=>createHabit();document.querySelectorAll('[data-suggest]').forEach(b=>b.onclick=()=>{if(state.habits.some(h=>h.name===b.dataset.suggest)){toast('Эта привычка уже добавлена');return}createHabit(b.dataset.suggest)});
function renderReflection(){document.querySelectorAll('[data-reflection]').forEach(t=>{t.value=state.reflection[t.dataset.reflection];t.oninput=()=>{state.reflection[t.dataset.reflection]=t.value;persist()}})}
const archiveFilters=['archiveMonth','archiveGrade','archiveSubject','archiveTeacher','archiveType','archiveSearch'];
const teacherFilterValue=s=>s.teacher||'__unknown__';
const archiveCatalogSubjects=[...new Set(archiveSessions.map(s=>s.subject))].sort((a,b)=>a.localeCompare(b,'ru'));
for(const subject of archiveCatalogSubjects)$('archiveSubject').append(new Option(subject,subject));
function archiveMatch(s,filters){
 const {month='',grade='',subject='',teacher='',type='',search=''}=filters;
 const fold=v=>String(v||'').toLocaleLowerCase('ru').replace(/ё/g,'е');
 return (!month||s.month===month)&&(!grade||!s.grade||s.grade===Number(grade))&&(!subject||s.subject===subject)&&(!teacher||teacherFilterValue(s)===teacher)&&(!type||s.type===type)&&(!search||fold(s.title).includes(fold(search.trim())));
}
function currentArchiveFilters(){return {month:$('archiveMonth').value,grade:$('archiveGrade').value,subject:$('archiveSubject').value,teacher:$('archiveTeacher').value,type:$('archiveType').value,search:$('archiveSearch').value}}
function updateArchiveTeachers(){
 const teacher=$('archiveTeacher'),old=teacher.value,filter=currentArchiveFilters();
 const teachers=[...new Set(archiveSessions.filter(s=>archiveMatch(s,{month:filter.month,grade:filter.grade,subject:filter.subject})).map(teacherFilterValue))].sort((a,b)=>a.localeCompare(b,'ru'));
 teacher.replaceChildren(new Option('Все преподаватели',''));
 for(const value of teachers)teacher.append(new Option(value==='__unknown__'?'Не указан в расписании':value,value));
 teacher.value=teachers.includes(old)?old:'';
}
let archiveLimit=60;
function renderArchive(){
 const filters=currentArchiveFilters();
 const rows=archiveSessions.filter(s=>archiveMatch(s,filters));
 const availableMonths=['2026-09','2026-10','2026-11','2026-12'];
 const names={'2026-09':'сентябрь','2026-10':'октябрь','2026-11':'ноябрь','2026-12':'декабрь'};
 const missing=availableMonths.filter(m=>!archiveSessions.some(s=>s.month===m));
 const notice=filters.month&&!archiveSessions.some(s=>s.month===filters.month)?'Расписание за этот месяц пока не добавлено.':filters.grade&&!archiveSessions.some(s=>archiveMatch(s,{month:filters.month,grade:filters.grade}))?'Для выбранного класса пока нет подтверждённого расписания.':'Доступные материалы: '+availableMonths.filter(m=>!missing.includes(m)).map(m=>names[m]).join(', ')+'.'+(missing.length?' Пока отсутствуют: '+missing.map(m=>names[m]).join(', ')+'.':'');
 $('archiveAvailability').textContent=notice;
 $('archiveCount').textContent='Найдено занятий: '+rows.length+(rows.length>archiveLimit?' · показано '+archiveLimit:'');
 $('archiveMore').hidden=rows.length<=archiveLimit;
 const list=$('archiveList');list.replaceChildren();
 if(!rows.length){list.append(el('div','empty','Нет занятий по выбранным фильтрам. Попробуй изменить поиск или месяц.'));return;}
 for(const r of rows.slice(0,archiveLimit)){
  const found=bySession(r.id);
  const row=el('article','archive-row');row.dataset.type=r.type;
  const desc=el('div','archive-description');
  desc.append(titleBadge(r.type),el('strong','',r.title),el('p','fine',[r.subject,r.teacher||'Преподаватель не указан',r.grade?r.grade+' класс':'10 и 11 класс'].join(' · ')),el('p','fine',info(r,true)+(r.originalDate&&!r.originalDate.startsWith(r.month)?' · Дата в исходном расписании отличается от месяца архива. Сверь на платформе.':'')));
  const controls=el('div','archive-actions');
  if(found){
   controls.append(el('span','archive-status','Уже в плане · '+found.day+' янв.'));
   const lab=el('label');const check=el('input');check.type='checkbox';check.checked=found.task.done;check.setAttribute('aria-label','Выполнено · '+r.title);
   check.onchange=()=>{const current=bySession(r.id);if(!current)return;current.task.done=check.checked;persist({completion:current.task.done?{task:current.task,day:current.day}:null});renderAll()};
   lab.append(check,el('span','',found.task.done?'Выполнено':'Отметить выполненным'));controls.append(lab);
  }else{
   const add=el('button','secondary compact','В план');add.setAttribute('aria-label','Добавить в план · '+r.title);
   add.onclick=()=>{const date=Number($('archiveDay').value);if(bySession(r.id)){renderArchive();return}if(!addCatalogTask(r,date,r.grade||state.grade)){toast('На этот день уже нельзя добавить задачу');return}const saved=persist();renderAll();toast(saved?'Добавлено на '+date+' января':'Занятие добавлено, но не сохранено в браузере')};
   controls.append(add);
  }
  row.append(desc,controls);list.append(row);
 }
}
for(const id of archiveFilters){$(id)[id==='archiveSearch'?'oninput':'onchange']=()=>{archiveLimit=60;if(['archiveMonth','archiveGrade','archiveSubject'].includes(id))updateArchiveTeachers();renderArchive()}}
$('archiveMore').onclick=()=>{archiveLimit+=60;renderArchive()};
updateArchiveTeachers();

function showTab(tab){if(!['plan','goals','habits','review','archive'].includes(tab))tab='plan';document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!=='view-'+tab);document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(tab==='archive')renderArchive();if(tab==='goals')renderGoals();if(tab==='habits')renderHabits();if(tab==='review'){renderReflection();renderStats()}}
function renderAll(){renderCalendar();renderDay();renderGoals();renderHabits();renderReflection();renderStats();if(!$('view-archive').hidden)renderArchive()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{location.hash=b.dataset.tab;showTab(b.dataset.tab)});window.addEventListener('hashchange',()=>showTab(location.hash.slice(1)));
$('clearData').onclick=()=>{
 if(!confirm('Очистить весь январский план в этом браузере? Задачи, цели, заметки и привычки будут удалены.'))return;
 try{if(localStorage.getItem(KEY)!==storedRaw){showStorageConflict();return}localStorage.removeItem(KEY);localStorage.removeItem(LEGACY_BACKUP);storedRaw=null;corruptStored=false}catch{toast('Не удалось очистить данные браузера');return}
 state=blank();selected=1;renderAll();if(typeof renderSnow==='function')renderSnow(null,true);
 $('storageError').hidden=true;$('saveStatus').textContent='План хранится только в этом браузере';
 toast('План очищен');
};
renderAll();showTab(location.hash.slice(1));
