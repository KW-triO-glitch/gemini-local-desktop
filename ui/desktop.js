class Entry{
 constructor(dir,rel="",kind="directory"){this.dir=dir;this.rel=rel;this.name=rel.split("/").pop()||dir.split("\\").pop();this.kind=kind}
 isSameEntry(other){return this.dir===other.dir&&this.rel===other.rel}
 requestPermission(){return "granted"}
 path(n){return this.rel?this.rel+"/"+n:n}
 async *values(){for(const [n,k] of await desktop.files(this.dir,"list",this.rel))yield new Entry(this.dir,this.path(n),k)}
 async child(n,type,create){
 const p=this.path(n),k=await desktop.files(this.dir,"kind",p)
 if(!k&&create&&type==="directory")await desktop.files(this.dir,"mkdir",p)
 else if(!k)throw new DOMException("Нет файла","NotFoundError")
 else if(k!==type)throw Error("Конфликт имён "+p)
 return new Entry(this.dir,p,type)
 }
 getDirectoryHandle(n,opt){return this.child(n,"directory",opt?.create)}
 getFileHandle(n){return this.child(n,"file")}
 removeEntry(n){return desktop.files(this.dir,"rmdir",this.path(n))}
}
async function recent(){
 const el=$("recent");el.replaceChildren(new Option("Недавние проекты",""))
 const dirs=await desktop.recent()
 for(const dir of dirs)el.add(new Option(dir.split("\\").pop(),dir))
 if(typeof projectLinks==="function")projectLinks(dirs)
}
async function selectProject(path,restore=false){
 if(!restore)await chatReady
 const dir=await desktop.choose(path)
 if(!dir)return
 if(typeof saveDraft==="function")await saveDraft()
 await loadProject(new Entry(dir));await recent();await switchSpace(dir);localStorage.lastSpace=dir;if(restore)setMode("read");openPane(restore||thread.messages.length?"work":"filePane")
 $("cwd").value=dir;$("cwd").title=dir
 port=true;$("link").textContent="Готов"
 msg("Проект открыт · "+dir)
}
$("recent").onchange=async e=>{
 if(!busy&&e.target.value){busy=true;try{await selectProject(e.target.value)}catch(e){msg(e.message)}finally{busy=false}}
}
let connectingGL,cancelLink=false
async function connectGL(){
 if(connectingGL)return connectingGL
 cancelLink=false
 connectingGL=(async()=>{
 const linked=await desktop.connected()
 if(!linked)await desktop.edge(true)
 $("linkWait").hidden=false
 let reopened=!linked,stableUrl="",recoveries=0
 for(let i=0;i<70;i++){
 if(cancelLink)throw Error("Подключение отменено. Запрос не отправлен.")
 if(await desktop.connected()){
 try{
 const r=await desktop.chat("read","","")
 if(r.error)throw Error(r.error)
 if((r.version!==4&&!r.error)||r.ready&&r.url&&!r.url.includes("#gl-desktop-")){
 if(cancelLink)break
 if(r.version===4&&reopened&&stableUrl!==r.url){stableUrl=r.url;await delay(600);continue}
 if(r.model&&!thread?.model)$("modelPicker").textContent=r.model
 return
 }
 }catch(e){if(i>=65||cancelLink)throw e
 if(/Нет ответа Edge|закрыта/.test(e.message)){
 if(recoveries++>=2)throw e
 stableUrl=""
 $("linkText").textContent="Восстанавливаю связь с Edge…"
 await delay(800)
 if(!await desktop.connected()){await desktop.edge(true);reopened=true}
 continue
 }}
 }else if(!reopened&&i>=4){await desktop.edge(true);reopened=true}
 $("linkText").textContent=i<12?"Подключаю Gemini…":"Ожидаю вкладку. Проверьте вход в Edge."
 await delay(350)
 }
 throw Error(cancelLink?"Подключение отменено":"Нет связи. Проверьте вход в Gemini и версию расширения 0.4.5. Нажмите значок Gemini Local в пустой вкладке Gemini.")
 })().finally(()=>{connectingGL=null;$("linkWait").hidden=true})
 return connectingGL
}
$("edge").onclick=async()=>{try{await connectGL();msg("Gemini подключён. Можно писать в чат.")}catch(e){msg(e.message)}}
async function connection(){
 const ok=await desktop.connected()
 if(typeof updateWelcome==="function")updateWelcome(ok)
 $("edge").hidden=ok
 $("connection").textContent=ok?"●  На связи":connectingGL?"Подключаю…":"Автоподключение"
 $("connection").style.color=ok?"#82dbbe":"#a8abad"
}
recent();connection();setInterval(connection,1500)
function tab(id){
 if(typeof openPane==="function")return openPane(id)

 $("journey").hidden=id!=="work"||!$("stageTitle").textContent
 for(const el of document.querySelectorAll(".page"))el.hidden=el.id!==id
 for(const b of document.querySelectorAll("[data-tab]"))b.classList.toggle("selected",b.dataset.tab===id)
}
for(const b of document.querySelectorAll("[data-tab]"))b.onclick=()=>tab(b.dataset.tab)
const templates={architecture:"Изучи выбранные файлы, опиши архитектуру и основные зависимости. Не изменяй проект.",review:"Проверь код на ошибки. Приведи пути, номера строк и рекомендации. Не изменяй файлы.",fix:"Найди причину ошибки, предложи минимальные изменения и не изменяй тесты. Описание ошибки: "}
for(const b of document.querySelectorAll("[data-prompt]"))b.onclick=()=>{if($("task").value.trim()&&!confirm("Заменить текст задачи выбранным примером?"))return;$("autoWrite").checked=false;$("allowGit").checked=false;$("verify").checked=false;$("readOnly").checked=b.dataset.prompt!=="fix";$("readOnly").onchange();$("requireChange").checked=b.dataset.prompt==="fix";$("task").value=templates[b.dataset.prompt];$("task").focus()}
$("task").onkeydown=e=>{if(e.ctrlKey&&e.key==="Enter")$("run").click()}
new MutationObserver(()=>{
 $("start").hidden=!!$("conversation").childElementCount||!!$("question").textContent||!!$("answer").textContent
 $("activity").hidden=!running||!$("log").textContent
 if(running&&$("work").scrollHeight-$("work").scrollTop-$("work").clientHeight<160)$("work").scrollTop=$("work").scrollHeight
}).observe($("feed"),{childList:true,subtree:true})
function drawDiff(row,el){
 el.replaceChildren()
 const patch=Diff.structuredPatch(row.path,row.path,row.old??"",row.value,"","",{context:3,timeout:600,maxEditLength:8000})
 if(!patch){el.textContent="Большой объём правок. Используйте полные тексты для просмотра.";return}
 let count=0
 function line(text,style){
 const item=document.createElement("span")
 item.className=style;item.textContent=text;el.append(item)
 }
 for(const h of patch.hunks){
 line("@@ −"+h.oldStart+","+h.oldLines+"  +"+h.newStart+","+h.newLines+" @@","hunk")
 let left=h.oldStart,right=h.newStart
 for(const l of h.lines){
 if(++count>2500){line("Показано 2500 строк.","hunk");return}
 line(String(l[0]==="+"?"":left++).padStart(5)+" "+String(l[0]==="-"?"":right++).padStart(5)+"  "+l,l[0]==="+"?"plus":l[0]==="-"?"minus":"")
 }
 }
}
async function latest(){
 $("changeFiles").replaceChildren();$("patch").replaceChildren();$("changeTime").textContent="Сохранённые изменения появятся здесь."
 const keys=await historyOp(s=>s.getAllKeys())
 for(const id of keys.reverse()){
 const b=await historyOp(s=>s.get(id))
 if(!b||!root.isSameEntry(b.root))continue
 $("changeTime").textContent=b.time+" · файлов в пакете: "+b.rows.length
 for(const row of b.rows){
 const btn=document.createElement("button");btn.textContent=row.path
 btn.onclick=()=>{
 for(const item of $("changeFiles").children)item.classList.toggle("active",item===btn)
 drawDiff(row,$("patch"))
 }
 $("changeFiles").append(btn)
 }
 $("changeFiles").firstChild?.click();break
 }
}
$("closeSource").onclick=()=>$("source").close()
$("readOnly").onchange=()=>{
 if($("readOnly").checked){$("allowGit").checked=false;$("requireChange").checked=false;$("autoWrite").checked=false;$("verify").checked=false}
}
for(const id of ["autoWrite","verify"])$(id).onchange=()=>{if($(id).checked)$("readOnly").checked=false}

function evidence(index,value,tone=""){
 const el=$("proof").children[index]
 el.className=tone;el.lastChild.textContent=value
 if(activeRun)activeRun.evidence=[...$("proof").children].map(x=>x.firstChild.textContent+" · "+x.lastChild.textContent)
}
function startEvidence(){
 $("proof").hidden=false;$("proof").replaceChildren()
 for(const title of ["Запись на диск","Сборка","Тесты"]){
 const card=document.createElement("div"),label=document.createElement("small"),value=document.createElement("strong")
 label.textContent=title;value.textContent="Не выполнялось"
 card.append(label,value);$("proof").append(card)
 }
}
function normalizeWrites(input){
 check(Array.isArray(input),"writes должен быть массивом объектов")
 return input.map((item,i)=>{
 check(item&&typeof item==="object"&&!Array.isArray(item),"Ожидается объект writes["+i+"]")
 const names=[item.path,item.filePath,item.file,item.filename].filter(v=>v!=null)
 check(names.length&&typeof names[0]==="string"&&names[0].trim()&&names.every(n=>n===names[0]),"В writes["+i+"] отсутствует однозначный path. Укажи относительный путь из списка.")
 const path=names[0].replaceAll("\\","/")
 valid(path)
 const edits=item.edits??(item.find!==undefined?[item]:undefined)
 if(edits!==undefined){
 check(Array.isArray(edits)&&edits.length>0&&item.content===undefined,"Укажи либо edits, либо content")
 return {path,edits:edits.map(e=>({find:e.find??e.oldText,replace:e.replace??e.newText}))}
 }
 return {path,content:item.content}
 })
}
async function confirmDisk(rows){
 for(const row of rows){
 const {file}=await locate(row.path)
 check(file&&await read(file)===row.value,"Запись не подтверждена: "+row.path)
 }
}
$("checksLink").onclick=()=>tab("tools")
$("requireChange").onchange=()=>{if($("requireChange").checked)$("readOnly").checked=false}
function updateChecks(){
 const name=$("suite").value.split("/").pop()
 $("checksLink").textContent=name?"Тесты · "+name:"Выбрать тесты →"
 $("checksLink").title=$("suite").value||"Выбор тестового проекта и фильтра"
}
for(const id of ["solution","suite","filterTests"])$(id).addEventListener("change",async()=>{
 updateChecks()
 if(project&&!busy)try{await remember()}catch(e){msg(e.message)}
})

