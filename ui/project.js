let project,activeRun,running=false,port,waiting
const prefs=["memo","solution","suite","filterTests"]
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
 project.paths=[...chosen];project.draft=$("task").value
 for(const id of prefs)project[id]=$(id).value
 await storeProject(s=>s.put(project))
 localStorage.lastProject=project.key
}
function showRuns(){
 $("runs").replaceChildren()
 for(const r of project.runs){
 const article=document.createElement("article"),b=document.createElement("button")
 b.textContent="Вставить задачу";b.onclick=()=>{if(!busy)$("task").value=r.task}
 const m=document.createElement("button");m.textContent="Добавить итог в память";m.onclick=()=>{if(!busy){const note=$("memo").value+"\n"+r.state+" · "+r.task+"\n"+(r.summary||"");if(note.length>8000)return msg("Для памяти выберите более короткий фрагмент отчёта");$("memo").value=note;tab("memory")}}; const d=document.createElement("details"),s=document.createElement("summary")
 s.textContent="Ход работы";d.append(s,document.createTextNode([...(r.evidence||[]),...r.events].join("\n")))
 article.append(document.createTextNode(r.time+" · "+r.state+"\n"+r.task+"\n"+(r.summary||"").slice(0,200)),b,m,d)
 historyActions(article,r);$("runs").append(article)
 }
}
async function loadProject(dir){
 
 const keepReadOnly=$("readOnly").checked
 port=null;$("link").textContent="Отключён";$("terminal").textContent=""
 for(const id of ["autoWrite","allowGit","verify","readOnly"])$(id).checked=false
 $("readOnly").checked=keepReadOnly&&!!root
 root=dir;project=null;$("question").textContent="";$("answer").textContent="";tab("work")
 await indexRoot()
 for(const p of await storeProject(s=>s.getAll()))if(await root.isSameEntry(p.root)){project=p;break}
 project??={root,key:crypto.randomUUID(),runs:[],paths:[]};resetResearch()
 for(const r of project.runs)if(r.state==="В процессе")r.state="Прервано";for(const path of project.paths)if(files.has(path))chosen.add(path)
 $("task").value=project.draft||"";$("all").checked=files.size>0&&chosen.size===files.size;const targets=[...files.keys()].filter(p=>/\.(slnx?|csproj|fsproj)$/i.test(p)).sort()
 for(const id of ["solution","suite"]){
 const el=$(id);el.replaceChildren(new Option(id==="suite"?"Выберите тестовый проект":"Выберите решение",""))
 for(const t of targets)el.add(new Option(t,t))
 }
 for(const id of prefs)$(id).value=project[id]||""
 if(!$("solution").value)$("solution").value=targets.find(t=>/\.slnx?$/i.test(t))||targets[0]||""
 const tests=[]
 for(const t of targets.filter(t=>/\.(csproj|fsproj)$/i.test(t))){
 try{if(/<IsTestProject>\s*true\s*<|Microsoft\.NET\.Test\.Sdk/i.test(await read(files.get(t))))tests.push(t)}catch{}
 }
 if(!$("suite").value&&tests.length===1)$("suite").value=tests[0]
 $("targets").textContent=tests.length>1?"Найдено тестовых проектов: "+tests.length+". Выберите нужный.":""
 updateChecks();$("requireChange").checked=false;$("protect").checked=false;$("proof").hidden=true
 render();showRuns();await remember();await latest()
}
click("remember",async()=>{await remember();msg("Настройки и выбор сохранены")})
click("restore",async()=>{const dirs=await desktop.recent();check(dirs.length,"Нет недавних проектов");await selectProject(dirs[0])})
async function rpc(data){
 waiting=true
 try{const r=await desktop.command(data);return r}finally{waiting=false}
}
async function command(op){
 const target=$(op==="test"?"suite":"solution").value,filter=$("filterTests").value
 if(["test","build"].includes(op))check(target,"Выберите цель команды")
 log("PowerShell · "+op+" "+(["build","test"].includes(op)?target:""))
 $("terminal").textContent="Выполняется "+op+"…"
 const r=await rpc({op,target,filter});
 const issues=diagnoseGL(r);if(issues.length&&r.code!==0){log("Диагностика · "+issues[0]);r.output="Основные ошибки\n"+issues.join("\n")+"\n\n"+r.output}
 if(activeRun&&r.reports)activeRun.events.push("Отчёты TRX · "+r.reports)
 $("terminal").textContent=(r.output||"")+(r.reports?"\nTRX · "+r.reports:"")+(r.error?"\n"+r.error:"");check(!r.error,r.error);if(r.stats)log("Тесты · прошло "+r.stats.passed+" из "+r.stats.total+", ошибок "+r.stats.failed)
 log(op+" · код "+r.code)
 return r
}
for(const btn of document.querySelectorAll("[data-op]")){
 btn.id="cmd"+btn.dataset.op
 click(btn.id,async()=>{
 if(["build","test"].includes(btn.dataset.op))check(!$("readOnly").checked,"Отключите режим чтения для запуска кода");if(["build","test"].includes(btn.dataset.op)&&!confirm("Выполнить код доверенного проекта с правами текущего пользователя?"))return
 $("stop").disabled=false;$("cwd").disabled=true
 try{await command(btn.dataset.op)}finally{$("stop").disabled=true;$("cwd").disabled=false}
 })
}
$("stop").onclick=()=>{
 stopped=true
 if(awaitingGemini&&chatUrl)desktop.chat("cancel",chatUrl,"").catch(()=>{})
 if(waiting)desktop.stop()
 msg("Останавливаю цикл…")
}
for(const id of ["include","exclude"])click(id,()=>{
 const query=pathTerms()
 check(query.length,"Укажите часть пути в строке поиска")
 for(const path of files.keys())if(matchesPath(path,query)){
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









