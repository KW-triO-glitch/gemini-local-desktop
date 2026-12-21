let project,activeRun,running=false,port,waiting
const prefs=["memo","cwd","solution","suite","filterTests"]
const projects=new Promise((resolve,reject)=>{
 const req=indexedDB.open("GLProjects",1)
 req.onupgradeneeded=()=>req.result.createObjectStore("projects",{keyPath:"key"})
 req.onsuccess=()=>resolve(req.result)
 req.onerror=()=>reject(req.error)
})
async function storeProject(fn){
 const db=await projects
 return new Promise((resolve,reject)=>{
 const tx=db.transaction("projects","readwrite")
 const req=fn(tx.objectStore("projects"))
 tx.oncomplete=()=>resolve(req.result)
 tx.onabort=()=>reject(tx.error)
 })
}
async function remember(){
 check(root&&project,"Сначала откройте проект")
 project.paths=[...chosen]
 for(const id of prefs)project[id]=$(id).value
 await storeProject(s=>s.put(project))
 localStorage.lastProject=project.key
}
function showRuns(){
 $("runs").replaceChildren()
 for(const r of project.runs){
 const article=document.createElement("article"),b=document.createElement("button")
 b.textContent="Вставить задачу";b.onclick=()=>{if(!busy)$("task").value=r.task}
 const m=document.createElement("button");m.textContent="Добавить итог в память";m.onclick=()=>{if(!busy)$("memo").value=($("memo").value+"\n"+r.state+" · "+r.task+"\n"+(r.summary||"")).slice(0,8000)}; const d=document.createElement("details"),s=document.createElement("summary")
 s.textContent="Ход работы";d.append(s,document.createTextNode(r.events.join("\n")))
 article.append(document.createTextNode(r.time+" · "+r.state+"\n"+r.task+"\n"+(r.summary||"")),b,m,d)
 $("runs").append(article)
 }
}
async function loadProject(dir){
 if(port)port.disconnect()
 port=null;$("link").textContent="Отключён";$("terminal").textContent=""
 for(const id of ["autoWrite","allowGit","verify"])$(id).checked=false
 root=dir;project=null
 await indexRoot()
 for(const p of await storeProject(s=>s.getAll()))if(await root.isSameEntry(p.root)){project=p;break}
 project??={root,key:crypto.randomUUID(),runs:[],paths:[]}
 for(const path of project.paths)if(files.has(path))chosen.add(path)
 const targets=[...files.keys()].filter(p=>/\.(slnx?|csproj|fsproj)$/i.test(p)).sort()
 for(const id of ["solution","suite"]){
 const el=$(id);el.replaceChildren(new Option(id==="suite"?"Без тестов":"Выберите решение",""))
 for(const t of targets)el.add(new Option(t,t))
 }
 for(const id of prefs)$(id).value=project[id]||""
 if(!$("solution").value)$("solution").value=targets.find(t=>/\.slnx?$/i.test(t))||targets[0]||""
 render();showRuns();await remember()
}
click("remember",async()=>{await remember();msg("Настройки и выбор сохранены")})
click("restore",async()=>{
 const p=await storeProject(s=>s.get(localStorage.lastProject||""))
 check(p&&await p.root.requestPermission({mode:"read"})==="granted","Откройте папку через «Выбрать папку»")
 await loadProject(p.root)
})
function rpc(data){
 check(port&&!waiting,"Подключите PowerShell или дождитесь команды")
 return new Promise((resolve,reject)=>{
 waiting={resolve,reject}
 try{port.postMessage(data)}catch(e){waiting=null;reject(e)}
 })
}
$("cwd").oninput=()=>{port?.disconnect();port=null;$("link").textContent="Отключён"}
click("connect",async()=>{
 const cwd=$("cwd").value.trim()
 check(root&&cwd,"Выберите папку и введите полный путь к ней")
 check(await root.requestPermission({mode:"readwrite"})==="granted","Нет доступа для проверки папки")
 $("cwd").oninput()
 const proof="gl-"+crypto.randomUUID()+".tmp"
 await root.getFileHandle(proof,{create:true})
 try{
 const channel=chrome.runtime.connectNative("local.gemini.project")
 port=channel
 channel.onDisconnect.addListener(()=>{
 const error=chrome.runtime.lastError?.message
 if(channel!==port)return
 waiting?.reject(Error(error||"Соединение закрыто"));waiting=null;port=null;$("link").textContent="Отключён"
 })
 channel.onMessage.addListener(r=>{
 if(channel!==port||!waiting)return
 const req=waiting;waiting=null
 if(r.error)req.reject(Error(r.error));else req.resolve(r)
 })
 const r=await rpc({op:"connect",cwd,proof})
 $("link").textContent="Подключён";log("PowerShell · "+r.output)
 await remember()
 }catch(e){$("cwd").oninput();throw e}
 finally{await root.removeEntry(proof)}
})
async function command(op){
 const target=$(op==="test"?"suite":"solution").value,filter=$("filterTests").value
 if(["test","build"].includes(op))check(target,"Выберите цель команды")
 log("PowerShell · "+op+" "+(["build","test"].includes(op)?target:""))
 $("terminal").textContent="Выполняется "+op+"…"
 const r=await rpc({op,target,filter})
 $("terminal").textContent=r.output
 log(op+" · код "+r.code)
 return r
}
for(const btn of document.querySelectorAll("[data-op]")){
 btn.id="cmd"+btn.dataset.op
 click(btn.id,async()=>{
 if(["build","test"].includes(btn.dataset.op)&&!confirm("Выполнить код доверенного проекта с правами текущего пользователя?"))return
 $("stop").disabled=false;$("cwd").disabled=true
 try{await command(btn.dataset.op)}finally{$("stop").disabled=true;$("cwd").disabled=false}
 })
}
$("stop").onclick=()=>{
 stopped=true
 if(waiting)port?.postMessage({op:"stop"})
 msg("Останавливаю цикл…")
}
for(const id of ["include","exclude"])click(id,()=>{
 const query=$("filter").value.toLowerCase()
 check(query,"Укажите часть пути в строке поиска")
 for(const path of files.keys())if(path.toLowerCase().includes(query)){
 if(id==="include")chosen.add(path);else chosen.delete(path)
 }
 $("all").checked=chosen.size===files.size
 render()
})
$("jump").onclick=()=>{
 const a=$("before").value,b=$("after").value
 let i=0
 while(i<a.length&&a[i]===b[i])i++
 for(const id of ["before","after"]){
 const el=$(id)
 el.focus();el.setSelectionRange(i,i+1)
 const line=el.value.slice(0,i).split("\n").length-1
 el.scrollTop=Math.max(0,line*parseFloat(getComputedStyle(el).lineHeight)-80)
 }
}

