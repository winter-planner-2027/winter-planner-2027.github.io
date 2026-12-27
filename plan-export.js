'use strict';
// Backup validation precedes normalization: corrupt files must never silently erase data.
function validateBackup(data){
 assertSafeJson(data);
 if(!data||typeof data!=='object'||Array.isArray(data)||![1,2].includes(data.version))badBackup();
 return normalize(validatePlanner(data.planner));
}
function downloadLocal(blob,name){
 const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function saveBackup(){if(corruptStored&&storedRaw!==null){downloadLocal(new Blob([storedRaw],{type:'application/json'}),'мой-январь-2027-повреждённая-копия.json');toast('Сохранена копия повреждённых данных');return}if(typeof snowTick==='function')snowTick();downloadLocal(new Blob([JSON.stringify({version:2,planner:state},null,2)],{type:'application/json'}),'мой-январь-2027.json');toast('Резервная копия подготовлена')}
$('export').onclick=saveBackup;$('restoreBackup').onclick=saveBackup;
let pendingRestore=null;
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async()=>{
 const f=$('importFile').files[0];if(!f)return;
 try{
  if(f.size>MAX_BACKUP_BYTES)throw Error('Файл слишком большой.');
  let parsed;try{parsed=JSON.parse(await f.text())}catch{throw Error('Не удалось прочитать файл. Выбери резервную копию в формате JSON.')}
  pendingRestore=validateBackup(parsed);
  const tasks=Object.values(pendingRestore.days).flatMap(d=>d.tasks);
  $('restoreFileName').textContent=f.name;
  $('restoreSummary').textContent='В копии '+tasks.length+' задач, выполнено '+tasks.filter(t=>t.done).length+'. Цели, привычки и заметки также будут восстановлены.';
  $('restoreError').hidden=true;$('restoreDialog').showModal();
 }catch(e){pendingRestore=null;toast(e.message||'Не удалось прочитать файл копии')}
 finally{$('importFile').value=''}
};
$('restoreDialog').addEventListener('close',()=>{pendingRestore=null});
$('restoreConfirm').onclick=()=>{
 if(!pendingRestore)return;
 const old=state,oldDay=selected;state=pendingRestore;SnowGame.rebaseRestore(state);
 if(!persist({skipSnow:true,replaceCorrupt:true})){state=old;selected=oldDay;$('restoreError').textContent='Не удалось сохранить копию. Текущий план не заменён. Проверь свободное место или обнови страницу.';$('restoreError').hidden=false;return}
 selected=Number(Object.keys(state.days).find(k=>state.days[k].tasks.length||state.days[k].note||state.days[k].rest))||1;
 $('restoreDialog').close();renderAll();if(typeof renderSnow==='function')renderSnow(null,true);toast('План восстановлен');
};

function reportPeriod(start,end){return start===end?start+' января 2027':start+'–'+end+' января 2027'}
function buildPlanReport(start,end){
 const days=[];let total=0,done=0;
 for(let i=start;i<=end;i++){
  const d=day(i,false);
  const tasks=d.tasks.slice().sort((a,b)=>(lookupTask(a)?.time||'z').localeCompare(lookupTask(b)?.time||'z')).map(t=>{
   const r=lookupTask(t),sourceInfo=r?[r.originalDate?dateLabel(r.originalDate):r.availableFrom?'Блок с '+dateLabel(r.availableFrom):'',r.time==='rec'?'В записи':r.time==='?'?'Уточни время':r.time].filter(Boolean).join(' · '):'';
   return {title:t.title,subject:t.subject||r?.subject||'',teacher:r?.teacher||'',type:typeName(r?.type||t.type)||'Своя задача',done:t.done,sourceInfo,original:r?.title||''};
  });
  total+=tasks.length;done+=tasks.filter(t=>t.done).length;days.push({label:i+' января, '+dayOfWeek(i),rest:d.rest,note:d.note,tasks});
 }
 return {period:reportPeriod(start,end),total,done,days};
}
function fillDateOptions(select,max,value){
 select.replaceChildren();for(let i=1;i<=max;i++){const o=el('option','',i+' января');o.value=i;select.append(o)}select.value=Math.max(1,Math.min(max,value));
}
function pdfRange(){
 const range=$('pdfRange').value,start=range==='holidays'?1:Number($('pdfStart').value),end=range==='holidays'?10:range==='week'?start+6:Number($('pdfEnd').value);
 return {start,end,valid:Number.isInteger(start)&&Number.isInteger(end)&&start>=1&&end<=31&&start<=end};
}
function refreshPdfOptions(){
 const mode=$('pdfRange').value;
 const prior=Number($('pdfStart').value)||1;
 if($('pdfStart').options.length!==(mode==='week'?25:31))fillDateOptions($('pdfStart'),mode==='week'?25:31,prior);
 $('pdfDates').hidden=mode==='holidays';$('pdfEndLabel').hidden=mode!=='custom';
 const {start,end,valid}=pdfRange();$('pdfError').hidden=valid;$('pdfError').textContent=valid?'':'Конечная дата должна быть не раньше начальной.';
 $('pdfDownload').disabled=$('pdfPrint').disabled=!valid;
 if(valid){const r=buildPlanReport(start,end);$('pdfSummary').textContent=r.period+' · '+r.total+' задач, '+r.done+' выполнено. PDF сохранит текущие заметки и отметки.'}else $('pdfSummary').textContent='';
}
function openPdf(mode){
 $('pdfRange').value='holidays';fillDateOptions($('pdfStart'),31,selected);fillDateOptions($('pdfEnd'),31,Math.min(31,selected+6));refreshPdfOptions();$('pdfDialog').showModal();$(mode==='print'?'pdfPrint':'pdfDownload').focus();
}
$('pdfOpen').onclick=()=>openPdf('download');$('printOpen').onclick=()=>openPdf('print');
for(const id of ['pdfRange','pdfStart','pdfEnd'])$(id).onchange=refreshPdfOptions;
$('pdfDownload').onclick=()=>{
 const {start,end,valid}=pdfRange();if(!valid)return;
 try{const pdf=PlanPDF.build(buildPlanReport(start,end));downloadLocal(new Blob([pdf],{type:'application/pdf'}),'Мой-план-январь-2027-'+start+'-'+end+'.pdf');$('pdfDialog').close();toast('PDF подготовлен')}
 catch(e){$('pdfError').textContent='Не удалось подготовить PDF. Попробуй выбрать более короткий период или воспользоваться печатью.';$('pdfError').hidden=false}
};
function fillPrintSheet(report){
 const sheet=$('printSheet');sheet.replaceChildren();
 const header=el('div','print-header');header.append(el('span','print-snow','❄'),el('h1','print-title','Мой план подготовки на январские каникулы'),el('p','',report.period+' · '+report.done+' из '+report.total+' выполнено'));sheet.append(header);
 for(const d of report.days){
  const block=el('section','print-day');block.append(el('h2','',d.label));
  if(d.rest)block.append(el('p','print-empty','День отдыха'));
  if(!d.tasks.length)block.append(el('p','print-empty','Нет запланированных задач'));
  for(const t of d.tasks){
   const row=el('div','print-task'),check=el('span','print-check'+(t.done?' checked':'')),copy=el('div');
   copy.append(el('strong','',t.title),el('span','print-meta',[t.subject||'Предмет не указан',t.type,t.done?'Выполнено':'Не выполнено',t.teacher,t.sourceInfo].filter(Boolean).join(' · ')));
   if(t.original&&t.original!==t.title)copy.append(el('span','print-meta','Вебинар: '+t.original));
   row.append(check,copy);block.append(row);
  }
  const note=el('div','print-note');note.append(el('strong','','Заметки'));if(d.note)note.append(document.createTextNode(d.note));note.append(el('div','print-note-line'));block.append(note);sheet.append(block);
 }
}
$('pdfPrint').onclick=()=>{
 const {start,end,valid}=pdfRange();if(!valid)return;
 fillPrintSheet(buildPlanReport(start,end));$('pdfDialog').close();window.print();
};
// The browser's own Print command also gets a clean, current holiday plan.
window.addEventListener('beforeprint',()=>{if(!$('printSheet').childElementCount)fillPrintSheet(buildPlanReport(1,10))});
window.addEventListener('afterprint',()=>$('printSheet').replaceChildren());
