const markdown=markdownit({html:false,linkify:false,breaks:true})
function button(label,action){
 const el=document.createElement("button");el.textContent=label
 el.onclick=async()=>{try{await action()}catch(e){msg(e.message)}}
 return el
}
function jumpLink(path,line){
 return button(path+":"+line,async()=>{
 check(files.has(path),"Файл отсутствует в проекте")
 const code=$("code")
 code.value=await read(files.get(path));$("filename").textContent=path+":"+line
 if(!$("source").open)$("source").showModal()
 const lines=code.value.split("\n"),start=lines.slice(0,line-1).reduce((n,s)=>n+s.length+1,0)
 code.focus();code.setSelectionRange(start,start+(lines[line-1]?.length||0))
 code.scrollTop=Math.max(0,(line-4)*parseFloat(getComputedStyle(code).lineHeight))
 })
}
function showReport(text){
 $("answer").hidden=false
 lastReport=text;$("exportBar").hidden=!text
 $("answer").innerHTML=DOMPurify.sanitize(markdown.render(text),{ALLOWED_TAGS:["h1","h2","h3","h4","h5","h6","p","pre","code","strong","em","ul","ol","li","table","thead","tbody","tr","td","th","hr","br","blockquote","s"],ALLOWED_ATTR:[]})
 const walker=document.createTreeWalker($("answer"),NodeFilter.SHOW_TEXT)
 const nodes=[];while(walker.nextNode())if(!walker.currentNode.parentElement.closest("pre"))nodes.push(walker.currentNode)
 for(const node of nodes){
 const value=node.nodeValue,parts=[];let i=0
 for(const m of value.matchAll(/([\p{L}\d_.@/-]+\.[a-z0-9]+):(\d+)/giu)){
 const path=m[1].replace(/^\.\//,"")
 if(!files.has(path))continue
 parts.push(value.slice(i,m.index),jumpLink(path,Number(m[2])));i=m.index+m[0].length
 }
 if(parts.length)node.replaceWith(...parts,value.slice(i))
 }
}
async function exportText(text){
 check(text,"Нет отчёта")
 const path=await desktop.export(text)
 if(path)msg("Экспортировано · "+path)
}
click("export",()=>exportText(lastReport))
click("copyReport",async()=>{await navigator.clipboard.writeText(lastReport);msg("Отчёт скопирован")})
async function indexSources(paths,force=false){
 const list=[...paths].filter(p=>/\.cs$/i.test(p)),key=JSON.stringify([root.dir,list])
 if(indexStamp===key&&!force)return
 check(list.length,"Отметьте файлы C# для индексации")
 msg("Roslyn · индексирую "+list.length+" файлов")
 const info=await desktop.index(root.dir,list)
 indexStamp=key
 $("indexInfo").textContent="Файлы: "+info.count+" · Записи: "+info.entries+" · Пропущено: "+info.skipped.length+" · из кэша "+(info.reused||0)
 msg($("indexInfo").textContent)
}
async function lookup(q,paths,skip=0){
 check(q?.trim(),"Укажите имя символа")
 await indexSources(paths)
 return desktop.lookup(root.dir,q,[...paths],skip)
}
click("reindex",async()=>{check(root,"Откройте проект");await indexSources(chosen,true)})
let cursor=0
async function findSymbols(skip){
 const q=$("symbol").value,r=await lookup(q,chosen,skip)
 $("results").replaceChildren()
 $("matches").textContent="Совпадений: "+r.total
 cursor=skip+r.matches.length;$("more").hidden=cursor>=r.total
 for(const m of r.matches){
 const card=document.createElement("article")
 card.append(document.createTextNode(m.kind+" · "+[m.owner,m.method,m.name].filter(Boolean).join(".")+"\n"),jumpLink(m.path,m.start))
 $("results").append(card)
 }
}
click("findSymbol",()=>findSymbols(0));click("more",()=>findSymbols(cursor))
$("symbol").onkeydown=e=>{if(e.key==="Enter")$("findSymbol").click()}
function resetResearch(){
 clearJourney()
 indexStamp="";resumeRun=null;lastReport="";$("factQuery").value=""
 $("progress").hidden=true;$("exportBar").hidden=true
 for(const id of ["results","indexInfo","matches","symbol","knowledge"]) $(id).replaceChildren()
 $("symbol").value="";$("more").hidden=true
 project.facts??=[];showFacts()
}
$("factQuery").oninput=showFacts
function showFacts(){
 $("knowledge").replaceChildren()
 for(const f of [...(project?.facts||[])].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned))){
 if(![f.title,f.note,...f.refs.map(r=>r.path)].join(" ").toLowerCase().includes($("factQuery").value.toLowerCase()))continue
 const el=document.createElement("article");el.append(document.createTextNode(f.title+"\n"+f.note+"\n"))
 for(const r of f.refs)el.append(jumpLink(r.path,r.line))
 el.append(button(f.pinned?"Открепить":"Закрепить",async()=>{if(busy)return;f.pinned=!f.pinned;await remember();showFacts()}))
 el.append(elem("small","",f.edited?"Изменено вручную · "+new Date(f.edited).toLocaleString():f.created?"Добавлено · "+new Date(f.created).toLocaleString():""),button("Изменить",()=>editMemory9(f)),button(f.muted?"Разрешить передачу":"Не передавать",async()=>{if(!busy){f.muted=!f.muted;await remember();showFacts()}}))
 el.append(button("Удалить",async()=>{if(busy)return;project.facts=project.facts.filter(x=>x!==f);await remember();showFacts()}))
 $("knowledge").append(el)
 }
}
async function contextFacts(paths,task){
 const terms=expand9(task)
 const scored=project.facts.filter(f=>!f.muted).map(f=>[(f.pinned?1000:0)+terms.filter(t=>[f.title,f.note,...f.refs.map(r=>r.path)].join(" ").toLowerCase().includes(t)).length,f]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0])
 const out=[]
 for(const [,f] of scored){
 if(!f.refs.every(r=>paths.has(r.path)))continue
 try{for(const r of f.refs)await validateRef(r,[r],paths)}catch{continue}
 out.push({note:f.note,refs:f.refs.map(r=>r.path+":"+r.line)})
 if(out.length>=6)break
 }
 return out
}
function finishFlow(){
 const f=activeRun.flow
 if(!f)return
 f.finished=true;progress(f)
 for(const p of f.plan){
 const old=project.facts.find(x=>x.note===p.note&&x.title===p.title)
 if(old)project.facts.splice(project.facts.indexOf(old),1)
 project.facts.unshift({...structuredClone(p),pinned:!!old?.pinned,muted:!!old?.muted,created:old?.created||Date.now(),edited:old?.edited})
 }
 showFacts()
}
function historyActions(article,r){
 if(r.state==="Прервано"&&r.checkpoint?.post?.length)article.append(button("Повторить только проверки",()=>recheck9(r)))
 if(r.checkpoint&&r.state==="Прервано")article.append(button("Восстановить · "+r.checkpoint.phase,()=>restore9(r)))
 if(r.summary){
 article.append(button("Открыть отчёт",()=>{
 if(busy)return
 clearJourney();tab("work");$("question").textContent=r.task;$("log").textContent="";$("proof").hidden=true;progress(r.flow);showReport(r.summary);$("work").scrollTop=0
 }),button("Экспорт .md",()=>exportText(r.summary)))
 }
 if(r.flow&&!r.flow.finished)article.append(button("Продолжить",()=>prepareResume(r)))
}
function prepareResume(r){
 if(busy)return
 if(r.flow?.selected){chosen.clear();for(const p of [...r.flow.selected,...(r.flow.pending||[]).map(x=>x.path)])if(files.has(p))chosen.add(p);render()}
 if(typeof setMode==="function")setMode(r.mode.readOnly?"read":"edit")
 $("answer").hidden=false;requireFreshChat=false;resumeRun=r;tab("work");$("deep").checked=true;$("task").value=r.task
 $("limit").value=40;$("readOnly").checked=r.mode.readOnly;$("readOnly").onchange()
 $("autoWrite").checked=false;$("allowGit").checked=false
 $("verify").checked=r.mode.verify;$("requireChange").checked=r.mode.needsWrite;$("protect").checked=r.mode.protect
 $("question").textContent=r.task;$("log").textContent=r.events.slice(-6).join("\n")
 $("answer").textContent="Проверьте выбор файлов и нажмите «Запустить агента». Черновики записи потребуют повторного чтения."
 $("exportBar").hidden=true;progress(r.flow);syncMode();journey("Готово к продолжению","Проверьте выбранные файлы и нажмите «Запустить агента». Автозапись выключена.")
}
$("deep").onchange=()=>{
 if($("deep").checked)$("limit").value=Math.max(40,Number($("limit").value))
 else{resumeRun=null;progress(null)}
}
async function restoreFlow(f,paths,keepDraft=false){
 const draft=f.candidate?.summary||f.sections.join("\n")
 let valid=keepDraft&&draft&&draft.length<40000&&!f.candidate?.writes?.length&&f.scope===await digest(JSON.stringify([...paths].sort()))
 if(valid){
 const cache=new Map()
 try{
 for(const r of f.ranges){
 if(!paths.has(r.path)){valid=false;break}
 if(!cache.has(r.path))cache.set(r.path,(await read(files.get(r.path))).split("\n"))
 if(await digest(cache.get(r.path).slice(r.start-1,r.end).join("\n"))!==r.hash){valid=false;break}
 }
 }catch{valid=false}
 }
 if(valid){f.reviewed=[];log("Черновик восстановлен · требуется повторная проверка");return}
 if(draft)log("Черновик оставлен в истории. Повторите подготовку отчёта.")
 f.candidate=null;f.reviewed=[];f.ranges=[];f.sections=[];f.written=f.written.filter(p=>paths.has(p))
 for(const p of f.plan){
 if(!p.refs)continue
 try{for(const r of p.refs){await validateRef(r,[r],paths);f.ranges.push(r)}}catch{delete p.note;delete p.refs}
 }
}

