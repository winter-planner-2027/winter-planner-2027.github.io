'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const root=path.join(__dirname,'..','docs'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const files=fs.readdirSync(root), base=new URL('https://example.github.io/sotka-planner/');
const html=read('index.html');
const refs=[...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
for(const filename of files.filter(x=>x.endsWith('.css')))for(const [,r] of read(filename).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g))refs.push(r);
for(const ref of refs){
 if(ref.startsWith('#'))continue;
 assert(!/^(?:\/|[a-z][a-z0-9+.-]*:)/i.test(ref),ref);
 const url=new URL(ref,base);assert.equal(url.origin,base.origin);assert(url.pathname.startsWith(base.pathname));
 assert(fs.existsSync(path.join(root,decodeURIComponent(url.pathname.slice(base.pathname.length)))),ref);
}
assert(files.includes('.nojekyll'));
assert(html.includes("connect-src 'none'")&&html.includes("default-src 'none'")&&html.includes("script-src 'self'"));
assert(!/unsafe-inline|unsafe-eval|\son[a-z]+="/i.test(html));
for(const file of ['app.js','plan-export.js','plan-pdf.js','snow-ui.js','snow-game.js']){
 const code=read(file);assert(!/\b(?:innerHTML|outerHTML|insertAdjacentHTML|eval|XMLHttpRequest|WebSocket|sendBeacon)\b|\bfetch\s*\(/.test(code),file);
}
const records=vm.runInNewContext(read('catalog.js')+'\nCATALOG');
assert.equal(records.length,1513);assert.equal(records.filter(x=>x.legacyKey).length,165);
for(const r of records){assert(!Object.hasOwn(r,'source')&&!Object.hasOwn(r,'sourceRefs'));assert(!/https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+7|8)\s*\(\d{3}\)/i.test([r.title,r.teacher,r.subject].join(' ')));}
for(const f of files){assert(!/\.(?:map|zip|json|pdf|env|pem|key)$/i.test(f));assert(!['.git','.openai','_headers'].includes(f));if(/\.(js|css|html|txt|svg)$/.test(f)){const content=read(f);assert(!/chatgpt\.site|sparklingbasil2|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:ghp_|github_pat_|sk-proj-|AKIA)[A-Za-z0-9_-]{16,}/.test(content),f)}}
console.log('PASS: relative assets, deployment under /sotka-planner/, offline dependencies, CSP, public catalog hygiene and secret-pattern scan');
