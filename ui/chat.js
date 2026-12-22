const dbChats=new Promise((resolve,reject)=>{
 const q=indexedDB.open("GLConversations",1)
 q.onupgradeneeded=()=>q.result.createObjectStore("threads",{keyPath:"id"})
 q.onsuccess=()=>resolve(q.result)
 q.onerror=()=>reject(q.error)
})
async function chatDB(fn){
 const db=await dbChats
 return new Promise((resolve,reject)=>{
 const tx=db.transaction("threads","readwrite"),req=fn(tx.objectStore("threads"))
 tx.oncomplete=()=>resolve(req.result)
 tx.onabort=()=>reject(tx.error)
 })
}
let additions=new Set()
let space="",threads=[],thread,archived=false,pictures=[],inbox=[],turn,prepared=false,panel="",renaming,scrollTimer,spellTimer,epoch=0
const home="https://gemini.google.com/app"
function elem(tag,cls,value){
 const e=document.createElement(tag);e.className=cls||"";if(value!=null)e.textContent=value;return e
}
function openPane(id){
 const visible=id!=="work"
 for(const page of document.querySelectorAll(".page, #filePane")){
 if(page.id!=="work")page.hidden=page.id!==id
 }
 panel=visible?id:""
 $("drawer").hidden=!visible
 $("drawerTitle").textContent=id==="filePane"?"Файлы проекта":document.querySelector('[data-tab="'+id+'"]')?.textContent||""
 document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("selected",b.dataset.tab===id||b.id==="filesToggle"&&id==="filePane"))
 $("journey").hidden=!$("stageTitle").textContent
}
const drawer=elem("div");drawer.id="drawer";drawer.hidden=true
const head=elem("footer"),title=elem("b");title.id="drawerTitle"
head.append(title,button("Закрыть ×",()=>openPane("work")));drawer.append(head,$("filePane"),...document.querySelectorAll(".page:not(#work)"))
document.querySelector("main").append(drawer)
$("rail").insertBefore($("open"),$("projectsList"))
$("filesToggle").onclick=()=>openPane(panel==="filePane"?"work":"filePane")
$("railToggle").onclick=()=>document.body.classList.toggle("narrow")
function projectLinks(dirs){
 $("projectsList").replaceChildren()
 for(const dir of dirs){
 const b=button("▱　"+dir.split("\\").pop(),async()=>{
 if(busy)return
 busy=true
 try{await saveDraft();await selectProject(dir)}finally{busy=false}
 })
 b.title=dir;b.classList.toggle("here",dir===root?.dir);$("projectsList").append(b)
 }
}
function blank(){
 return {id:crypto.randomUUID(),space,title:"Новый чат",messages:[],time:Date.now(),mode:space?"read":"talk",draft:"",scroll:0}
}
async function persist(t=thread){
 if(!t)return
 await chatDB(s=>s.put(t))
 if(t.space!==space)return
 if(!threads.some(c=>c.id===t.id))threads.push(t)
 if(t===thread)$("chatName").textContent=t.title
 if(t===thread)localStorage["chat:"+space]=t.id
 listThreads()
}
async function saveDraft(){
 if(!thread||running)return
 thread.draft=$("task").value;thread.scroll=$("work").scrollTop;thread.pictures=optionsGL.keepImages?[...pictures]:[]
 if(thread.messages.length||thread.draft||pictures.length||thread.renamed||threads.includes(thread))await persist()
}
async function switchSpace(dir){
 const id=++epoch
 space=dir
 const items=await chatDB(s=>s.getAll())
 if(id!==epoch)return
 threads=items.filter(c=>c.space===dir)
 const last=threads.find(c=>c.id===localStorage["chat:"+space]&&!c.archived)
 const fresh=last||blank()

 if(!last&&dir&&project?.draft&&!project.runs.some(r=>r.task===project.draft))fresh.draft=project.draft
 $("searchThread").value="";archived=false
 showThread(fresh)
}
function listThreads(){
 const q=$("searchThread").value.trim().toLowerCase()
 $("archive").textContent=archived?"К чатам":"Архив"
 const list=$("threads");list.replaceChildren()
 const rows=threads.filter(t=>!!t.archived===archived&&(!q||[t.title,t.draft,...t.messages.map(m=>m.text)].join(" ").toLowerCase().includes(q)))
 rows.sort((a,b)=>Number(!!b.pin)-Number(!!a.pin)||b.time-a.time)
 for(const t of rows){
 const row=elem("div","thread"+(t.id===thread?.id?" here":""))
 const select=button((t.pin?"◆  ":"")+(t.id===thread?.id&&running?"●  ":"")+t.title,async()=>{
 if(busy)return
 await saveDraft();showThread(t)
 })
 select.title=t.title
 const actions=elem("div","actions");actions.hidden=true
 const menu=button("⋯",()=>{actions.hidden=!actions.hidden})
 menu.title="Действия с чатом"
 row.oncontextmenu=e=>{e.preventDefault();actions.hidden=false}
 actions.append(button("Переименовать",()=>{renaming=t;$("renameValue").value=t.title;$("rename").showModal();$("renameValue").select()}),
 button(t.pin?"Открепить":"Закрепить",async()=>{t.pin=!t.pin;await persist(t)}),
 button(t.archived?"Восстановить":"В архив",async()=>{if(busy)return;t.archived=!t.archived;await persist(t);if(t===thread)showThread(blank())}))
 row.append(select,menu,actions);list.append(row)
 }
 if(!rows.length)list.append(elem("small","muted",q?"Ничего не найдено":archived?"Архив пуст":"Здесь появятся ваши диалоги"))
}
$("renameSave").onclick=async()=>{if(!$("renameValue").value.trim())return;renaming.title=$("renameValue").value.trim();renaming.renamed=true;$("rename").close();await persist(renaming)}
$("renameCancel").onclick=()=>$("rename").close()
$("renameValue").onkeydown=e=>{if(e.key==="Enter")$("renameSave").click()}
$("archive").onclick=()=>{archived=!archived;listThreads()}
$("searchThread").oninput=listThreads
function syncAccess(){
 const write=!!space&&space===root?.dir&&!$("readOnly").checked&&["edit","auto"].includes(thread?.mode)
 desktop.access(space,write).catch(e=>msg(e.message))
}
function setMode(mode){
 if(!thread)return
 thread.mode=mode;$("mode").value=mode
 $("readOnly").checked=["talk","plan","read"].includes(mode)
 $("autoWrite").checked=mode==="auto"
 $("allowGit").checked=false;$("verify").checked=false;$("requireChange").checked=false
 if(mode==="plan")$("deep").checked=true
 syncAccess();document.body.classList.toggle("talk",mode==="talk");document.body.classList.toggle("noProject",!space);if(typeof showScopeRC==="function"&&document.getElementById("scope"))showScopeRC()
 updateWelcome($("connection").textContent.includes("На связи"))
}
$("mode").onchange=()=>setMode($("mode").value)
for(const [id,mode] of [["safeMode","read"],["reviewMode","edit"]])$(id).addEventListener("click",()=>setMode(mode))
for(const b of document.querySelectorAll("[data-prompt]"))b.addEventListener("click",()=>{
 if($("task").value===templates[b.dataset.prompt]){
 setMode(b.dataset.prompt==="fix"?"edit":"read")
 $("requireChange").checked=b.dataset.prompt==="fix"
 if(!root)msg("Откройте проект слева для работы с файлами")
 }
})
function showThread(t){
 clearJourney();$("answer").hidden=false;resumeRun=null;thread=t;chatUrl="";turn=null;pictures=optionsGL.keepImages?[...(t.pictures||[])]:[];historyDepth=60;inbox=[];lastReport=""
 if(!space)t.mode="talk"
 if(t.mode==="auto")t.mode="edit"
 if(t.inFlight){t.interrupted=true;t.inFlight=false}
 if(t.nextTask){t.draft=[t.nextTask,t.draft].filter(Boolean).join("\n");t.nextTask=""}
 if(t.queued?.length){t.draft=[...t.queued,t.draft].filter(Boolean).join("\n");t.queued=[]}
 setMode(t.mode||"talk");$("chatName").textContent=t.title
 $("modelPicker").textContent=t.model||"Выбор модели"
 $("suggest").hidden=true;additions.clear()
 $("task").value=t.draft||"";$("queueLine").textContent="";$("corrections").replaceChildren()
 for(const id of ["question","log","answer"])$(id).replaceChildren()
 for(const id of ["proof","progress","exportBar"])$(id).hidden=true
 paintPictures();paintMessages();listThreads();openPane("work");recoverUI(t)
 requestAnimationFrame(()=>{if(thread===t)$("work").scrollTop=t.scroll??$("work").scrollHeight})
}
async function createThread(){
 if(busy)return
 await saveDraft();archived=false;$("searchThread").value="";showThread(blank());$("task").focus()
}
$("createThread").onclick=$("newTask").onclick=createThread
$("standalone").onclick=async()=>{
 if(busy)return
 await saveDraft();localStorage.lastSpace="";await switchSpace("");setMode("talk");$("cwd").value="";$("cwd").title="";$("task").focus()
 $("task").focus()
}
$("work").addEventListener("scroll",()=>{
 if(!thread||running)return
 clearTimeout(scrollTimer);const current=thread
 scrollTimer=setTimeout(()=>{if(current===thread&&current.messages.length&&!busy){current.scroll=$("work").scrollTop;persist(current)}},350)
})
function md(el,text){
 el.innerHTML=DOMPurify.sanitize(markdown.render(text||""),{FORBID_TAGS:["img","svg","style","iframe","video","audio","form","input"],FORBID_ATTR:["href","style"]})
 formatMath(el)
 for(const code of el.querySelectorAll("pre code")){
 const raw=code.textContent
 if(raw.length<40000)hljs.highlightElement(code)
 code.parentNode.prepend(button("Перенос",()=>code.classList.toggle("wrapCode")),button("Развернуть",()=>code.classList.toggle("fullCode")),button("Копировать",()=>navigator.clipboard.writeText(raw)))
 }
}
function picture(src){const img=elem("img");img.src=src;img.alt="Вложенное изображение";return img}
function paintMessages(){
 const view=$("conversation");view.replaceChildren()
 const start=Math.max(0,thread.messages.length-historyDepth)
 if(start)view.append(button("Загрузить предыдущие · "+start,loadEarlier))
 for(const m of thread.messages.slice(start)){
 const row=elem("div","message "+m.role)
 if(m.role==="user"){
 for(const src of m.images||[])row.append(picture(src))
 row.append(elem("div","bubble",m.text))
 }else{
 row.append(elem("b","author","✦  Gemini"))
 if(m.budget)row.append(runCardGL(m))
 if(m.actions?.length){
 const d=elem("details","timeline");d.append(elem("summary","",m.actions.length+" действий · показать ход работы"),elem("div","",m.actions.join("\n")));row.append(d)
 }
 const body=elem("div","prose");md(body,m.text);row.append(body)
 if(m.steps?.length){const d=elem("details","timeline");d.append(elem("summary","","План · "+m.steps.length+" пунктов"),elem("div","",m.steps.join("\n")));row.append(d)}
 if(m.status)row.append(elem("div","outcome",m.status))
 if(m.baseline)row.append(elem("small","","До правок · "+m.baseline.stage+" · код "+m.baseline.code))
 if(m.proof?.length&&m.packets?.length)row.append(elem("small","",m.proof.join(" · ")))
 if(m.packets?.length>1)row.append(button("Откатить всю задачу",()=>undoTask8(m)))
 for(const id of m.packets||[])packetCard(row,id)
 const bar=elem("footer")
 bar.append(button("Копировать",()=>navigator.clipboard.writeText(m.text)),button("В черновик",()=>{if(!busy){$("task").value=[$("task").value,m.request].filter(Boolean).join("\n");$("task").dispatchEvent(new Event("input"));$("task").focus()}}))
 if(m.plan)bar.append(button("Перейти к разработке",()=>{if(busy)return;setMode("edit");$("task").value="Реализуй согласованный план из предыдущего сообщения."; $("task").focus()}))
 bar.append(button("Экспорт .md",()=>exportText(m.text)))
 row.append(bar)
 }
 messageTools(row,m);decorateMessage(row,m);view.append(row)
 }
 $("start").hidden=!!view.childElementCount
}
async function packetCard(row,id){
 const b=await historyOp(s=>s.get(id))
 if(!b||!root?.isSameEntry(b.root)||thread.space!==root.dir)return
 const d=elem("details","changesCard");let add=0,del=0
 const h=elem("summary");d.append(h)
 for(const item of b.rows){
 const part=elem("details"),pre=elem("pre","patchView")
 const diff=Diff.diffLines(item.old||"",item.value,{timeout:250,maxEditLength:8000})||[]
 const plus=diff.reduce((a,v)=>a+(v.added?v.count:0),0),minus=diff.reduce((a,v)=>a+(v.removed?v.count:0),0)
 add+=plus;del+=minus
 part.append(elem("summary","",item.path+"   +"+plus+"  −"+minus),pre)
 part.append(button("Сравнить рядом",()=>compare9(item)),button("Вернуть этот файл",()=>undoFile8(id,item.path)));part.ontoggle=()=>{if(part.open&&!pre.childElementCount)drawDiff(item,pre)}
 d.append(part)
 }
 h.textContent="Файлов в пакете · "+b.rows.length+"     +"+add+"  −"+del
 d.append(button("Посмотреть изменения",()=>openPane("changes")),button("Откатить пакет",async()=>{
 if(busy)return
 for(const key of (await historyOp(s=>s.getAllKeys())).reverse()){
 const v=await historyOp(s=>s.get(key))
 if(root.isSameEntry(v.root)){check(key===id,"Сначала откатите более поздние изменения");$("undo").click();return}
 }
 }))
 row.append(d)
}
function paintPictures(){
 const list=$("attachments");list.replaceChildren()
 pictures.forEach((src,i)=>{
 const block=elem("div");block.append(picture(src),button("Рис. "+(i+1)+" · Подписать",()=>{const t=$("task");t.value+=(t.value?"\n":"")+"Рис. "+(i+1)+" — ";t.focus();t.setSelectionRange(t.value.length,t.value.length);t.dispatchEvent(new Event("input"))}),button("×",()=>{pictures.splice(i,1);paintPictures();saveDraft().catch(e=>msg(e.message))}));list.append(block)
 })
}
async function addImage(file){
 const owner=thread
 check(!running&&file?.type.startsWith("image/")&&file.size<25000000,"Выберите изображение до 25 МБ до запуска")
 const img=await createImageBitmap(file)
 const canvas=document.createElement("canvas")
 const scale=Math.min(1,1800/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
 const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close()
 let src=canvas.toDataURL("image/png")
 for(const quality of [.91,.78,.62,.45,.3])if(src.length>770000)src=canvas.toDataURL("image/jpeg",quality)
 check(owner===thread&&!running&&src.length<=770000&&pictures.length<4,"До четырёх изображений. Попробуйте уменьшить размер картинки.")
 pictures.push(src);paintPictures();await saveDraft();$("task").focus()
}
function ingest(files){
 for(const f of files)if(f.type.startsWith("image/"))addImage(f).catch(e=>msg(e.message))
}
$("attach").onclick=()=>$("pick").click()
$("pick").onchange=e=>{ingest([...e.target.files]);e.target.value=""}
document.addEventListener("paste",e=>{
 if(document.querySelector("dialog[open]"))return
 if(e.target!=$("task")&&e.target.matches("input,textarea"))return
 const images=[...e.clipboardData.files].filter(f=>f.type.startsWith("image/"))
 if(images.length){e.preventDefault();ingest(images)}
})
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();ingest(e.dataTransfer.files)}
async function spell(){
 const s=$("task").value,box=$("corrections")
 box.replaceChildren()
 const words=[...new Set(s.match(/[а-яё]{2,36}/giu)||[])].slice(0,100)
 if(!words.length)return
 const suggestions=await desktop.spell(words)
 if(s!==$("task").value)return
 for(const {word,list} of suggestions){
 const select=elem("select")
 select.add(new Option(word+" →",""))
 for(const w of list)select.add(new Option(w,w))
 select.onchange=()=>{
 if(!select.value)return
 const match=[...$("task").value.matchAll(/[а-яё]{2,36}/giu)].find(m=>m[0]===word)
 if(match)$("task").setRangeText(select.value,match.index,match.index+word.length,"end")
 $("task").focus();spell()
 }
 box.append(select)
 }
 if(!suggestions.length)msg("Для проверенных слов нет подсказок")
}
$("spelling").onclick=spell
$("task").oninput=()=>{
 $("corrections").replaceChildren()
 clearTimeout(spellTimer)
 spellTimer=setTimeout(()=>{if(!running)saveDraft()},650)
}
async function prepareBridge(){
 if(!turn)return
 if(prepared){const state=await desktop.chat("read","","");if(state.version===4)check(state.url===chatUrl&&state.ready&&!state.dirty&&!state.generating,"Диалог изменился или занят. Шаг не отправлен.");return}
 const state=await desktop.chat("read","","")
 check(!state.error,state.error)
 if(state.version===4){
 check(state.ready&&!state.dirty&&!state.generating,"Завершите ответ или очистите черновик в Edge")
 const wanted=chatUrl||thread.url||home
 if(state.url!==wanted||wanted===home&&state.count>0){
 await desktop.chat("switch",wanted,"")
 let ready=false
 for(let j=0;j<25;j++){
 await delay(400);guard()
 try{const next=await desktop.chat("read","","");if(next.url===wanted&&next.ready&&!next.generating&&!next.dirty&&(wanted!==home||next.count===0)){ready=true;break}}catch{}
 }
 check(ready,"Не удалось открыть выбранный чат. Проверьте Edge.")
 }
 chatUrl=wanted
 guard()
 if(thread.model&&(state.url!==wanted||thread.model!==state.model)){check(state.controls,"Обновите расширение до 0.4.5");const chosenModel=await desktop.chat("model",wanted,thread.model).catch(e=>({error:e.message}));guard();if(chosenModel.model!==thread.model){check(confirm("Не удалось включить "+thread.model+". Продолжить с текущим выбором Edge для этого чата?"),"Отправка отменена. Выберите модель в Edge.");thread.model="";$("modelPicker").textContent="Выбор Edge";await persist()}}
 }else check(!turn.images.length&&thread.mode!=="talk"&&!thread.url,"Обновите расширение Gemini Local в edge://extensions")
 if(thread.thinking){const r=await desktop.chat("thinking",chatUrl,thread.thinking);check(r.requested===thread.thinking,r.error||"Проверьте уровень мышления в Edge");guard()}
 for(const [i,img] of turn.images.entries()){try{await interact("image",img)}catch(e){throw Error("Вложение "+(i+1)+" не подтверждено. Сообщение не отправлено. "+e.message)}}
 if(turn.images.length)await delay(1600)
 prepared=true
}
function activeTurnUI(){$("question").textContent="";$("log").textContent=""}
function beginTurn(task){
 $("liveActivity")?.remove()
 $("recovery")?.remove()
 additions.clear();$("suggest").hidden=true
 $("answer").hidden=false;$("answer").replaceChildren()
 prepared=false
 thread.queued=[...inbox]
 thread.inFlight=true;thread.interrupted=false;turn={id:crypto.randomUUID(),text:task,images:pictures,role:"user",time:Date.now()};startTimerGL()
 if(!thread.messages.length&&!thread.renamed)thread.title=task.replace(/\s+/g," ").slice(0,55)
 thread.messages.push(turn);thread.time=Date.now();thread.pictures=[];pictures=[];thread.draft=""
 $("task").value="";$("corrections").replaceChildren();$("task").placeholder="Добавить уточнение…";$("run").textContent="Уточнить ↑"
 $("queueLine").textContent="";paintPictures();paintMessages();listThreads();drawQueue();bottom()
}
function bottom(){requestAnimationFrame(()=>{$("work").scrollTop=$("work").scrollHeight})}
async function endTurn(text,run){
 if(!turn)return
 if(/^https:\/\/gemini\.google\.com\/app\/[\w-]+$/.test(chatUrl))thread.url=chatUrl
 const actions=(run?.events||[]).filter(s=>!/^Шаг \d+$|^Отправлено/.test(s))
 thread.messages.push({role:"model",id:crypto.randomUUID(),replyTo:turn.id,text,request:turn.text,actions,budget:run?.budget,baseline:run?.baseline,touched:run?.touched,time:Date.now(),elapsed:Date.now()-turn.time,status:run?.state,steps:run?.flow?.plan.map(p=>(p.note?"✓ ":"○ ")+p.title),proof:run?.evidence,packets:run?.packets,plan:thread.mode==="plan"})
 thread.scroll=Number.MAX_SAFE_INTEGER
 thread.time=Date.now()
 $("liveActivity")?.remove();thread.inFlight=false;stopTimerGL();notifyGL(run,text)
 turn=null;prepared=false
 $("task").placeholder="Напишите сообщение…";$("run").textContent="Отправить　↑"
 if(inbox.length&&(run||stopped||!text||text.startsWith("Ответ не получен"))){$("task").value=[...inbox,$("task").value].filter(Boolean).join("\n");inbox=[]}
 if(thread.nextTask){$("task").value=[thread.nextTask,$("task").value].filter(Boolean).join("\n");thread.nextTask="";resizeRC()}
 $("queueLine").textContent="";thread.draft=$("task").value;thread.queued=[...inbox]
 const follow=nearBottom();const oldScroll=$("work").scrollTop
 await persist();paintMessages();deliveryUI(thread)
 $("question").textContent="";$("answer").hidden=true;$("activity").hidden=true
 $("proof").hidden=true;$("progress").hidden=true;if(follow)bottom();else $("work").scrollTop=oldScroll
}
function agentContext(){
 return {mode:thread.mode,...historyGL(thread,1),instruction:thread.mode==="plan"?"Подготовь только план реализации с критериями приёмки. Не изменяй проект.":"Учитывай историю как контекст. Применяй только актуальную задачу и текущие разрешения."}
}
async function plainChat(text,draft="",queued=false){
 check(text||pictures.length,"Введите сообщение")
 await connectGL()
 check(queued||$("task").value.trim()===text,"Текст изменился. Нажмите Enter ещё раз.")
 if(queued&&(inbox[0]!==text||stopped))return
 $("mode").disabled=true;running=true;stopped=false;chatUrl="";$("stop").disabled=false
 if(queued){if(inbox[0]!==text||stopped)return;inbox.shift();draft=$("task").value}
 beginTurn(text||"Опиши изображение.")
 $("task").value=draft;$("run").textContent="В очередь ↑"
 try{
 await persist()
 journey("Gemini отвечает","Можно добавить следующее сообщение в очередь.")
 const reply=await ask(turn.text+(thread.messages.some(m=>m.status)?"\n\nОтветь обычным текстом Markdown, без протокола локального агента.":""),true)
 thread.pendingSend=null;await endTurn(reply)
 clearJourney();msg("Ответ получен")
 }catch(e){await endTurn("Ответ не получен. "+e.message);clearJourney();msg(e.message)}
 finally{running=false;listThreads();$("mode").disabled=false;$("stop").disabled=true}
}
const runAgent=$("run").onclick
$("run").onclick=async()=>{
 const input=$("task").value.trim()
 if(running){
 if(!input)return
 inbox.push(input);$("task").value="";resizeRC();saveQueue()
 return
 }
 if(busy||!thread)return
 if(!canSendGL())return
 if(input==="/test"||input==="/undo"){if(!root)return msg("Откройте проект");$(input==="/test"?"cmdtest":"undo").click();return}
 if(/^\/(plan|review)\s/.test(input)){setMode(input.startsWith("/plan")?"plan":"read");$("task").value=input.replace(/^\/\w+\s+/,"")}
 if(["edit","auto"].includes(thread.mode)&&audit8(input)){setMode("read");msg("Для проверки включено только чтение.")}
 if(thread.mode!=="talk"&&space&&!chosen.size&&!resumeRun&&input){await suggestScope8();return}
 if(thread.mode!=="talk"){
 if(!space||!root||root.dir!==space){msg("Выберите проект слева или режим «Общение»");return}
 if(!input&&pictures.length)$("task").value="Изучи вложенное изображение в контексте проекта."
 return runAgent()
 }
 busy=true
 try{
 await saveDraft();await plainChat(input)
 while(!stopped&&!thread.pendingSend&&inbox.length){const next=inbox[0];await plainChat(next,"",true)}
 }catch(e){if(inbox.length){$("task").value=[...inbox,$("task").value].filter(Boolean).join("\n");inbox=[];saveQueue();resizeRC()}msg(e.message)}finally{busy=false}
}
$("task").onkeydown=e=>{
 if(e.key==="Escape")$("suggest").hidden=true
 if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("run").click()}
}
document.addEventListener("keydown",e=>{
 if(document.querySelector("dialog[open]"))return
 if(e.ctrlKey&&["KeyN","KeyK"].includes(e.code)){
 e.preventDefault();document.body.classList.remove("narrow")
 if(e.code==="KeyN")createThread();else $("searchThread").focus()
 }
 if(e.key==="Escape"&&!document.querySelector("dialog[open]"))openPane("work")
})
window.addEventListener("beforeunload",()=>{if(!running)saveDraft()})
openPane("work")
$("mode").disabled=true
const chatReady=new Promise(resolve=>window.addEventListener("DOMContentLoaded",resolve,{once:true})).then(()=>startWorkspace()).finally(()=>{$("mode").disabled=false;document.body.dataset.ready="yes";$("task").focus()})
$("planView").onclick=()=>{
 if(!$("progress").hidden){$("progress").open=true;$("progress").scrollIntoView({block:"start"});return}
 const last=[...document.querySelectorAll(".timeline")].reverse().find(d=>d.querySelector("summary")?.textContent.startsWith("План"))
 if(last){last.open=true;last.scrollIntoView({block:"center"})}
 else msg("План появится после начала глубокого анализа.")
}
function mentions(){
 const area=$("task"),list=$("suggest")
 list.hidden=true
 if(!space||thread?.mode==="talk"||!root||space!==root.dir)return
 const token=area.value.slice(0,area.selectionStart).match(/(?:^|\s)@([^\n@]*)$/)
 if(!token)return
 const query=token[1].toLowerCase(),end=area.selectionStart
 list.replaceChildren()
 for(const path of files.keys()){
 if(!path.toLowerCase().includes(query))continue
 list.append(button((chosen.has(path)?"✓ ":"＋ ")+path,()=>{
 if(!chosen.has(path)){
 if(running){
 if(!confirm("Добавить файл в доступные Gemini при следующем уточнении?\n"+path))return
 additions.add(path)
 }else{chosen.add(path);render()}
 }
 area.setRangeText("@"+path+" ",end-query.length-1,end,"end")
 list.hidden=true;area.focus();resizeRC();saveDraft().catch(e=>msg(e.message))
 }))
 if(list.childElementCount===6)break
 }
 list.hidden=!list.childElementCount
}
$("mention").onclick=()=>{
 if(!space||thread.mode==="talk")return msg("Для упоминания файла откройте проект и выберите режим анализа или разработки.")
 const area=$("task");area.focus();area.setRangeText(" @",area.selectionStart,area.selectionEnd,"end");mentions()
}
$("task").addEventListener("input",mentions)
document.addEventListener("click",e=>{if(!e.target.closest("#mention,#suggest,#task"))$("suggest").hidden=true})
for(const id of ["autoWrite","readOnly","requireChange","verify"])$(id).addEventListener("change",()=>{
 if(!thread||thread.mode==="talk")return
 $("mode").value=thread.mode=$("readOnly").checked?"read":$("autoWrite").checked?"auto":"edit"
 syncMode()
})
async function loadModels(){
 if(busy||running||!thread)return
 const d=$("provider"),info=$("providerInfo"),list=$("variants"),current=thread
 if(!d.open)d.showModal()
 list.replaceChildren()
 const option=name=>{
 const b=button((current.model===name?"✓ ":"")+(name||"Использовать выбор Edge"),async()=>{
 if(thread!==current||running)return
 current.model=name;$("modelPicker").textContent=name||"Выбор модели"
 d.close()
 try{await persist(current)}catch(e){msg(e.message)}
 })
 list.append(b)
 }
 option("")
 info.textContent="Проверяю вкладку…"
 $("refreshModels").disabled=true
 try{
 await connectGL()
 const r=await desktop.chat("read","","")
 check(r.controls,"В Edge перезагрузите Gemini Local до версии 0.4.5.")
 check(r.ready&&!r.generating,"Дождитесь загрузки чата и завершения ответа.")
 const result=await desktop.chat("models",r.url,"")
 check(result.models?.length,result.error||"Выберите модель вручную в Edge. Меню не распознано.")
 if(current!==thread||!d.open)return
 info.textContent="Сейчас в Edge · "+(r.model||"по умолчанию")+". Выбор для этого чата применяется перед отправкой."
 result.models.forEach(option)
 if(result.thinking||current.thinking){
 list.append(elem("p","","Уровень мышления · запрашивается перед отправкой"))
 for(const [key,name] of [["","Как в Edge"],["Low","Низкий"],["Medium","Средний"],["High","Высокий"]]){
 const b=button((current.thinking===key?"✓ ":"")+name,async()=>{if(current!==thread||busy)return;current.thinking=key;await persist(current);d.close()})
 b.disabled=!!key&&!result.thinking;list.append(b)
 }
 }
 }catch(e){info.textContent=e.message}
 finally{$("refreshModels").disabled=false}
}
$("modelPicker").onclick=loadModels
$("refreshModels").onclick=loadModels
$("providerClose").onclick=()=>$("provider").close()
