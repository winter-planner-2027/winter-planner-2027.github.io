'use strict';
// All rendering is local. The font data is supplied by pdf-fonts.js.
const PlanPDF=(()=>{
 const W=595.28,H=841.89,M=34,R=W-M,TOP=34,BOTTOM=H-41,encoder=new TextEncoder();
 const ink=[.055,.075,.19],muted=[.28,.32,.41],blue=[.12,.29,.70],pale=[.94,.96,1],lineColor=[.76,.79,.84];
 const hex=(v,n=4)=>v.toString(16).padStart(n,'0').toUpperCase();
 const uhex=cp=>cp<=0xffff?hex(cp):hex(0xd800+((cp-0x10000)>>10))+hex(0xdc00+((cp-0x10000)&1023));
 const bytes=v=>typeof v==='string'?encoder.encode(v):v;
 const cat=(...chunks)=>{const a=chunks.map(bytes),out=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let off=0;for(const x of a){out.set(x,off);off+=x.length}return out};
 const decode=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
 const num=v=>Number(v.toFixed(2)).toString();
 class PDF{
  constructor(){this.objects=[null]}
  reserve(){this.objects.push(null);return this.objects.length-1}
  set(id,body){this.objects[id]=bytes(body);return id}
  add(body){return this.set(this.reserve(),body)}
  stream(dict,data){const bin=bytes(data);return this.add(cat('<< '+dict+' /Length '+bin.length+' >>\nstream\n',bin,'\nendstream'))}
  finish(root){const chunks=[cat('%PDF-1.7\n%',Uint8Array.of(226,227,207,211),'\n')], offsets=[0];let pos=chunks[0].length;
   for(let i=1;i<this.objects.length;i++){if(!this.objects[i])throw Error('Missing PDF object');offsets[i]=pos;const item=cat(i+' 0 obj\n',this.objects[i],'\nendobj\n');chunks.push(item);pos+=item.length}
   const xref='xref\n0 '+this.objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+this.objects.length+' /Root '+root+' 0 R >>\nstartxref\n'+pos+'\n%%EOF\n';
   return cat(...chunks,xref)
  }
 }
 const fonts=Object.fromEntries(Object.entries(PDF_FONTS).map(([k,f])=>{
  const map=new Map(f.entries.slice(1).map((r,i)=>[r[0],{cid:i+1,width:r[2]}]));
  return [k,{...f,map,fallback:map.get(0x25a1)||map.get(63)}]
 }));
 function fontRef(pdf,f){
  const data=decode(f.file),file=pdf.stream('/Length1 '+data.length,data);
  const gid=new Uint8Array(f.entries.length*2);
  f.entries.slice(1).forEach((r,i)=>{gid[(i+1)*2]=r[1]>>8;gid[(i+1)*2+1]=r[1]&255});
  const gidRef=pdf.stream('',gid);
  const pairs=f.entries.slice(1).map((r,i)=>'<'+hex(i+1)+'> <'+uhex(r[0])+'>');
  let cmap='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /'+f.name+'-Unicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
  for(let i=0;i<pairs.length;i+=100){const p=pairs.slice(i,i+100);cmap+=p.length+' beginbfchar\n'+p.join('\n')+'\nendbfchar\n'}
  cmap+='endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
  const uni=pdf.stream('',cmap);
  const descriptor=pdf.add('<< /Type /FontDescriptor /FontName /'+f.name+' /Flags 32 /FontBBox ['+f.bbox.join(' ')+'] /ItalicAngle 0 /Ascent '+f.ascent+' /Descent '+f.descent+' /CapHeight '+f.capHeight+' /StemV 80 /FontFile2 '+file+' 0 R >>');
  const cid=pdf.add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /'+f.name+' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor '+descriptor+' 0 R /DW 600 /W [1 ['+f.entries.slice(1).map(r=>r[2]).join(' ')+']] /CIDToGIDMap '+gidRef+' 0 R >>');
  return pdf.add('<< /Type /Font /Subtype /Type0 /BaseFont /'+f.name+' /Encoding /Identity-H /DescendantFonts ['+cid+' 0 R] /ToUnicode '+uni+' 0 R >>')
 }
 const glyph=(c,k)=>fonts[k].map.get(c.codePointAt(0))||fonts[k].fallback;
 const measure=(s,size,k='regular')=>Array.from(s).reduce((n,c)=>n+glyph(c,k).width,0)*size/1000;
 function wrap(input,width,size,k='regular'){
  const out=[];for(const para of String(input??'').replace(/\r/g,'').split('\n')){
   let row='';const words=para.trim().split(/\s+/u).filter(Boolean);
   for(const word of words){
    if(row&&measure(row+' '+word,size,k)<=width){row+=' '+word;continue}
    if(row){out.push(row);row=''}
    let part='';
    for(const c of word){if(part&&measure(part+c,size,k)>width){out.push(part);part=''}part+=c}
    row=part;
   }
   out.push(row);
  }
  return out.length?out:['']
 }
 const color=c=>c.map(num).join(' ');
 function build(report){
  const pdf=new PDF(),root=pdf.reserve(),pagesRef=pdf.reserve(),f1=fontRef(pdf,fonts.regular),f2=fontRef(pdf,fonts.bold);
  const pages=[];let ops=[],y=TOP,currentDay=null;
  function text(str,x,top,size=11,bold=false,c=ink){const k=bold?'bold':'regular',encoded=Array.from(String(str)).map(ch=>hex(glyph(ch,k).cid)).join('');ops.push('BT /'+(bold?'F2':'F1')+' '+num(size)+' Tf '+color(c)+' rg 1 0 0 1 '+num(x)+' '+num(H-top-size)+' Tm <'+encoded+'> Tj ET')}
  function stroke(x1,y1,x2,y2,c=lineColor,w=.6){ops.push(color(c)+' RG '+num(w)+' w '+num(x1)+' '+num(H-y1)+' m '+num(x2)+' '+num(H-y2)+' l S')}
  function rect(x,top,w,h,fill=null,outline=null){ops.push((fill?color(fill)+' rg ':'')+(outline?color(outline)+' RG 0.65 w ':'')+[x,H-top-h,w,h].map(num).join(' ')+' re '+(fill&&outline?'B':fill?'f':'S'))}
  function snow(x,t,sz){for(let j=0;j<3;j++){const a=j*Math.PI/3,dx=Math.cos(a)*sz,dy=Math.sin(a)*sz;stroke(x-dx,t-dy,x+dx,t+dy,[.59,.66,.82],.8)}}
  function header(first){y=TOP;if(first){
   text('Мой план подготовки на',M,y,19,true);text('январские каникулы',M,y+24,19,true);snow(R-22,y+21,13);snow(R-44,y+41,6);
   y+=52;text(report.period+' · '+report.done+' из '+report.total+' выполнено',M,y,10.5,false,muted);y+=21;stroke(M,y,R,y,blue,.9);y+=15;
  }else{text('Мой план подготовки на январские каникулы',M,y,13.2,true);text(report.period,M,y+20,10,false,muted);snow(R-11,y+12,8);y+=39;stroke(M,y,R,y,blue,.8);y+=12}}
  function newPage(){if(ops.length)pages.push(ops);if(pages.length>=500)throw Error('PDF exceeds safe page limit');ops=[];header(pages.length===0)}
  function dayHead(d,continued=false){rect(M,y,R-M,23,pale);text(d.label+(continued?' (продолжение)':''),M+8,y+4,11.6,true);y+=30}
  function ensure(h){if(y+h<=BOTTOM)return;newPage();if(currentDay)dayHead(currentDay,true)}
  function check(x,t,done){rect(x,t,11,11,null,ink);if(done){stroke(x+2,t+6,x+4.5,t+9,ink,1.25);stroke(x+4.5,t+9,x+9,t+2,ink,1.25)}}
  function taskLayout(t){const width=R-M-25;const title=wrap(t.title,width,11.3,'bold');const meta=wrap([t.subject||'Предмет не указан',t.type,t.done?'Выполнено':'Не выполнено',t.teacher,t.sourceInfo].filter(Boolean).join(' · '),width,9.3);
   const original=t.original&&t.original!==t.title?wrap('Вебинар: '+t.original,width,9.5):[];
   return {title,meta,original,height:title.length*14.8+meta.length*12.3+original.length*12.5+8}
  }
  function task(t,l){
   ensure(Math.min(l.height,85));check(M+3,y+3,t.done);
   for(const [lines,size,step,bold,c] of [[l.title,11.3,14.8,true,ink],[l.meta,9.3,12.3,false,muted],[l.original,9.5,12.5,false,muted]]){
    for(const str of lines){ensure(step+4);text(str,M+23,y,size,bold,c);y+=step}
   }
   y+=8;stroke(M+23,y-3,R,y-3,lineColor,.4)
  }
  newPage();
  for(const d of report.days){
   currentDay=null;
   const layouts=d.tasks.map(taskLayout),intro=(d.rest?17:0)+30+(layouts.length?Math.min(layouts[0].height,400):20);
   ensure(intro);currentDay=d;dayHead(d);
   if(d.rest){text('День отдыха',M+4,y,10.2,true,blue);y+=17}
   if(!d.tasks.length){text('Нет запланированных задач',M+4,y,10.4,false,muted);y+=20}
   for(let i=0;i<d.tasks.length;i++)task(d.tasks[i],layouts[i]);
   const note=wrap((d.note||'').replace(/\n{3,}/g,'\n\n'),R-M-10,10.3);ensure(Math.min(note.length*13+39,90));
   text('Заметки',M+4,y,9.8,true,muted);y+=14;
   if(d.note){for(const str of note){ensure(17);text(str,M+4,y,10.3);y+=13}}
   ensure(25);stroke(M+4,y+11,R,y+11,lineColor,.6);y+=25;currentDay=null;
  }
  if(ops.length)pages.push(ops);
  const refs=[];
  for(let i=0;i<pages.length;i++){ops=pages[i];stroke(M,H-34,R,H-34,lineColor,.6);text('Сотка · Мой январь 2027',M,H-29,9,false,muted);const label=(i+1)+' / '+pages.length;text(label,R-measure(label,9),H-29,9,false,muted);
   const content=pdf.stream('',ops.join('\n'));refs.push(pdf.add('<< /Type /Page /Parent '+pagesRef+' 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> >> /Contents '+content+' 0 R >>'))
  }
  pdf.set(pagesRef,'<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.map(x=>x+' 0 R').join(' ')+'] >>');
  pdf.set(root,'<< /Type /Catalog /Pages '+pagesRef+' 0 R >>');
  return pdf.finish(root)
 }
 return {build,wrap,measure};
})();
