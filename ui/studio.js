const optionsGL={notify:true,autoLink:false,reopen:true,checkUpdates:false,preview:true,background:false,zoom:100,history:6,group:3,...JSON.parse(localStorage.studio||"{}")}
function syncGL(){
 document.body.style.zoom=optionsGL.zoom+"%"
 document.body.style.height=(10000/optionsGL.zoom)+"vh"
 localStorage.studio=JSON.stringify(optionsGL)
 desktop.preferences(optionsGL).catch(e=>msg(e.message))
}
syncGL()
function historyGL(t,skip=0){
 const data=t.messages.slice(t.cut||0,skip?-skip:undefined)
 const tail=data.slice(-optionsGL.history)
 const older=data.slice(0,-optionsGL.history)
 let summary=""
 for(const m of older){
 const line=(m.role==="user"?"Запрос":"Ответ")+" · "+String(m.text).replace(/\s+/g," ").slice(0,320)
 summary=(summary+"\n"+line).slice(-3600)
 }
 return {summary,previous:tail.map(m=>({role:m.role,text:String(m.text).slice(0,1550)}))}
}
function notifyGL(run,text){
 desktop.notice(run?.state||(/^Ответ не получен/.test(text)?"Ответ не получен":"Новый ответ в чате")).catch(()=>{})
}
function diagnoseGL(r){
 return [...new Set((r.output||"").split(/\r?\n/).filter(s=>/error |ошибка |failed |не пройден|exception|assert\./i.test(s)).map(s=>s.trim().slice(0,450)))].slice(0,14)
}
async function relatedGL(path,paths,signal){
 check(paths.has(path),"Выберите исходный файл")
 const source=(await read(files.get(path))).slice(0,500000)
 const names=(p,s)=>new Set([p.split("/").pop().split(".")[0],...Array.from(s.matchAll(/\b(?:class|struct|interface|record|enum|class_name|function)\s+([A-Za-z_]\w*)/g),m=>m[1])].filter(x=>x.length>2))
 const tokens=s=>new Set(s.match(/[A-Za-z_]\w{2,}/g)||[])
 const original=names(path,source),used=tokens(source),links=[]
 let skipped=0
 for(const p of paths){
 if(signal)signal();else guard()
 if(p===path)continue
 try{
 const s=(await read(files.get(p))).slice(0,500000),words=tokens(s)
 const uses=[...names(p,s)].filter(n=>used.has(n)).slice(0,6)
 const callers=[...original].filter(n=>words.has(n)).slice(0,6)
 if(uses.length||callers.length)links.push({path:p,uses,callers})
 }catch{skipped++}
 }
 links.sort((a,b)=>b.uses.length+b.callers.length-a.uses.length-a.callers.length)
 return {path,total:links.length,skipped,links:links.slice(0,80),hint:"Предположительные связи по именам. uses — используется исходным файлом, callers — обратная ссылка. Проверь чтением."}
}
const studioGL=elem("dialog","studioGL"),contentGL=elem("section"),navGL=elem("div","studioNav"),noticeGL=elem("p","quiet")
studioGL.append(navGL,contentGL,noticeGL);document.body.append(studioGL)
const launchGL=button("Инструменты",()=>openGL(space?"Задачи":"Настройки"))
launchGL.id="studioOpen";$("edge").before(launchGL)
let generationGL=0,lockedGL=false,consoleGL
function actGL(name,fn){
 return button(name,async()=>{
 if(lockedGL)return
 noticeGL.textContent=""
 try{await fn()}catch(e){noticeGL.textContent=e.message}
 })
}
function titleGL(t){contentGL.append(elem("h3","",t))}
function hintGL(t){contentGL.append(elem("p","quiet",t))}
function fieldGL(placeholder,value="",multi=false){
 const el=elem(multi?"textarea":"input");el.placeholder=placeholder;el.value=value
 contentGL.append(el);return el
}
function lineGL(...items){const line=elem("div","glRow");line.append(...items);contentGL.append(line);return line}
function ensureGL(write=false){
 check(!busy&&!running&&space&&root?.dir===space&&project,"Откройте проект и дождитесь завершения задачи")
 if(write)check(!$("readOnly").checked,"Перейдите в режим разработки")
}
function openGL(page){
 if(lockedGL)return
 if(running||busy)return msg("Дождитесь остановки агента перед открытием инструментов")
 generationGL++
 navGL.replaceChildren();contentGL.replaceChildren();noticeGL.textContent=""
 for(const name of ["Задачи","Контекст","Связи","Git","Терминал","Настройки"]){
 const b=actGL(name,()=>openGL(name));b.classList.toggle("go",name===page);navGL.append(b)
 }
 navGL.append(button("Закрыть",()=>{if(!lockedGL)studioGL.close()}))
 if(!studioGL.open)studioGL.showModal()
 if(page==="Настройки")return settingsGL()
 if(!thread)return hintGL("Откройте чат")
 if(page==="Контекст")return memoryGL()
 if(!space||!project)return hintGL("Сначала откройте папку проекта.")
 if(page==="Задачи")return tasksGL()
 if(page==="Связи")return graphGL()
 toolGL(page==="Git")
}
studioGL.oncancel=e=>{if(lockedGL)e.preventDefault()}
studioGL.onclose=()=>generationGL++
function settingsGL(){
 titleGL("Рабочая среда");appearanceGL()
 lineGL(actGL("Обновления GitHub",()=>{studioGL.close();openUpdates()}))
 for(const [key,name] of [["keepImages","Сохранять вложения незавершённых черновиков на компьютере"],["autoLink","Подключать Gemini в Edge при запуске Desktop"],["background","При закрытии свернуть в системный трей и продолжать работу"],["reopen","Восстанавливать проект и последний диалог при запуске"],["notify","Уведомлять о завершении, когда окно не в фокусе"]]){
 const l=elem("label"),c=elem("input");c.type="checkbox";c.checked=optionsGL[key]
 c.onchange=()=>{optionsGL[key]=c.checked;syncGL()};l.append(c," "+name);lineGL(l)
 }
 for(const [key,name,values] of [["zoom","Масштаб, %",[85,90,100,110,120]],["history","Последних сообщений в контексте агента",[2,4,6,8,12]],["group","Пунктов в группе плана",[1,2,3,4]]]){
 const s=elem("select");values.forEach(v=>s.add(new Option(v,v)));s.value=optionsGL[key]
 s.onchange=()=>{optionsGL[key]=Number(s.value);syncGL()};lineGL(elem("span","",name),s)
 }
 hintGL("Фоновая работа требует открытой вкладки Gemini и работающего компьютера. Для полного выхода используйте меню в трее.")
 hintGL("Desktop 1.0 RC9 · расширение Edge 0.4.5 · Ctrl+N новый чат · Ctrl+K поиск · Ctrl+V изображение")
}
function memoryGL(){
 titleGL("Память диалога")
 const h=historyGL(thread)
 hintGL("В запрос агента войдут последние сообщения ("+h.previous.length+") и сокращённые выдержки из старых. Сайт Gemini хранит свою историю отдельно.")
 const area=fieldGL("Пока нет старых сообщений",h.summary,true);area.readOnly=true
 lineGL(actGL("Начать с чистого контекста",async()=>{
 check(!busy&&!running,"Дождитесь окончания работы")
 if(!confirm("Сохранить историю локально и продолжить с нового веб-чата без прошлых сообщений? Правила проекта останутся."))return
 thread.cut=thread.messages.length;thread.url="";await persist();openGL("Контекст")
 }))
 if(!space)return
 titleGL("Правила и решения проекта")
 const note=fieldGL("Добавьте договорённости, обязательные для следующих задач",$("memo").value,true)
 note.maxLength=8000
 lineGL(actGL("Сохранить",async()=>{ensureGL();$("memo").value=note.value;await remember();noticeGL.textContent="Память сохранена"}),actGL("Факты и источники",()=>{studioGL.close();openPane("memory")}))
}
function tasksGL(){
 titleGL("План работы")
 const items=project.board??=[]
 const input=fieldGL("Одна задача на строку","",true)
 lineGL(actGL("Добавить задачи",async()=>{
 ensureGL();for(const t of input.value.split("\n").map(x=>x.trim()).filter(Boolean))items.push({title:t})
 await remember();openGL("Задачи")
 }),actGL("Составить план с Gemini",()=>{
 ensureGL();check(input.value.trim(),"Опишите цель");studioGL.close();setMode("plan");$("deep").checked=true;$("deep").onchange();$("task").value=input.value;$("task").focus()
 }))
 for(const r of project.runs.filter(r=>r.flow?.plan?.length).slice(0,1)){
 lineGL(actGL("Импортировать последний план",async()=>{
 ensureGL();for(const p of r.flow.plan)if(!items.some(x=>x.title===p.title))items.push({title:p.title})
 await remember();openGL("Задачи")
 }))
 }
 hintGL(items.filter(i=>i.done).length+" из "+items.length+" выполнено · отметки на доске подтверждаете вы")
 for(const [i,t] of items.entries()){
 const c=elem("input");c.type="checkbox";c.checked=!!t.done;c.disabled=busy||running
 c.onchange=async()=>{t.done=c.checked;await remember();openGL("Задачи")}
 lineGL(c,elem("span","",t.title),actGL("В чат",()=>{ensureGL();studioGL.close();$("task").value=[$("task").value,t.title].filter(Boolean).join("\n");$("task").focus()}),actGL("↑",async()=>{ensureGL();if(i)items.splice(i-1,0,...items.splice(i,1));await remember();openGL("Задачи")}),actGL("×",async()=>{ensureGL();items.splice(i,1);await remember();openGL("Задачи")}))
 }
 titleGL("Незавершённые запуски")
 for(const r of project.runs.filter(x=>x.flow&&!x.flow.finished&&x!==activeRun).slice(0,8)){
 lineGL(elem("span","",r.state+" · "+r.task.slice(0,120)),actGL("Продолжить",async()=>{
 ensureGL();const target=threads.find(t=>t.id===r.threadId)
 await saveDraft();showThread(target||blank());studioGL.close();prepareResume(r)
 }))
 }
}
function graphGL(){
 titleGL("Поиск по выбранным файлам · "+chosen.size)
 const query=fieldGL("Название файла, символ или фрагмент кода")
 const result=elem("div")
 async function search(){
 ensureGL();const term=query.value.trim().toLowerCase(),rev=++generationGL
 check(term&&chosen.size,"Введите запрос и отметьте файлы")
 result.replaceChildren()
 let n=0
 for(const path of chosen){
 if(rev!==generationGL)return
 let text=""
 try{text=await read(files.get(path))}catch{continue}
 const i=text.toLowerCase().indexOf(term)
 if(i<0&&!path.toLowerCase().includes(term))continue
 const line=i<0?1:text.slice(0,i).split("\n").length
 const row=elem("div","glRow")
 row.append(elem("span","",path+" · "+line),actGL("Открыть",()=>{studioGL.close();jumpLink(path,line).click()}),actGL("Связи",async()=>{
 const token=++generationGL
 noticeGL.textContent="Ищу возможные зависимости…"
 const data=await relatedGL(path,new Set(chosen),()=>check(token===generationGL,"Поиск отменён"))
 if(token!==generationGL)return
 result.replaceChildren(elem("h3","",path))
 for(const item of data.links)result.append(actGL(item.path+"   "+(item.uses.length?"→ "+item.uses.join(", "):"")+" "+(item.callers.length?"← "+item.callers.join(", "):""),()=>{studioGL.close();jumpLink(item.path,1).click()}))
 noticeGL.textContent="Связей по именам · "+data.total+" · пропущено "+data.skipped+" · показано до 80"
 }))
 result.append(row)
 if(++n>=80)break
 }
 noticeGL.textContent="Найдено файлов · "+n+(n===80?" или больше":"")
 }
 const find=actGL("Искать",search);lineGL(find);query.onkeydown=e=>{if(e.key==="Enter")find.click()}
 hintGL("→ использует имя из файла    ← встречается в файле. Совпадения по именам требуют проверки.")
 contentGL.append(result)
}
desktop.onConsole(s=>{if(consoleGL){consoleGL.textContent=(consoleGL.textContent+s).slice(-180000);consoleGL.scrollTop=consoleGL.scrollHeight}})
function toolGL(git){
 titleGL(git?"Локальный репозиторий":"PowerShell · "+space)
 const output=elem("pre","glConsole")
 const cancel=button("Прервать",()=>desktop.cancelTool());cancel.hidden=true
 async function run(op,arg=""){
 ensureGL(["push","shell","stage","unstage","commit","fork","checkout"].includes(op))
 consoleGL=output;output.textContent="";lockedGL=true;cancel.hidden=false
 try{
 noticeGL.textContent="Выполняется…"
 noticeGL.textContent=await desktop.tool(space,op,arg)
 if(["shell","fork","checkout"].includes(op)){indexStamp="";await refresh();await remember()}
 }finally{lockedGL=false;cancel.hidden=true;consoleGL=null}
 }
 if(git){
 lineGL(...Object.entries({state:"Статус",changes:"Изменения",staged:"К коммиту",history:"История",branch:"Ветки"}).map(([k,t])=>actGL(t,()=>run(k))))
 const arg=fieldGL("Относительный путь, сообщение коммита или имя новой ветки")
 lineGL(...Object.entries({stage:"Подготовить файл",unstage:"Снять отметку",commit:"Коммит",fork:"Создать ветку",checkout:"Сменить ветку"}).map(([k,t])=>actGL(t,()=>run(k,arg.value.trim()))))
 lineGL(actGL("Опубликовать ветку на GitHub…",()=>run("push")))
 hintGL("Коммит включает все подготовленные изменения. Публикация отправит историю текущей ветки в origin после отдельного подтверждения.")
 lineGL(actGL("Контрольная точка",snapshotGL),actGL("Восстановить выбранные файлы",restoreGL),actGL("Пакеты агента",()=>{studioGL.close();openPane("changes")}))
 hintGL(project.snapshot?"Снимок · "+project.snapshot.time+" · файлов "+project.snapshot.count:"Снимок сохраняет выбранные текстовые файлы вне рабочей папки.")
 }else{
 const cmd=fieldGL("Введите команду PowerShell","",true)
 lineGL(actGL("Выполнить",()=>run("shell",cmd.value)),actGL("Сборка и тесты",()=>{studioGL.close();openPane("tools")}))
 hintGL("Каждая команда открывает новый процесс с вашими правами. Агент не имеет доступа к этому полю. Вывод не отправляется в чат.")
 }
 lineGL(cancel,actGL("Копировать вывод",()=>navigator.clipboard.writeText(output.textContent)))
 contentGL.append(output)
}
async function snapshotGL(){
 ensureGL();check(chosen.size,"Выберите файлы")
 if(project.snapshot&&!confirm("Заменить предыдущую ручную контрольную точку?"))return
 const rows=[];let size=0
 lockedGL=true
 try{
 for(const path of chosen){
 const text=await read(files.get(path));size+=text.length;check(size<=12000000,"Снимок превышает 12 млн символов. Сократите выбор.")
 rows.push({path,text})
 }
 const snap={time:new Date().toLocaleString(),rows}
 await checkpointGL("save",snap);project.snapshot={time:snap.time,count:rows.length};await remember()
 }finally{lockedGL=false}
 openGL("Git")
}
async function restoreGL(){
 ensureGL(true);check(project.snapshot,"Нет контрольной точки")
 const rows=[]
 const point=await checkpointGL("get")
 check(point?.time===project.snapshot.time,"Снимок недоступен. Создайте новый.")
 for(const {path,text} of point.rows){
 if(!chosen.has(path))continue
 const old=await read(files.get(path))
 if(old!==text)rows.push({path,old,value:text})
 }
 check(rows.length,"Нет различий в отмеченных файлах")
 if(!confirm("Вернуть содержимое файлов на момент снимка? Текущие версии будут сохранены в пакет отката.\n"+rows.map(x=>x.path).join("\n")))return
 lockedGL=true
 try{await commitRows(rows);noticeGL.textContent="Восстановлено файлов · "+rows.length}finally{lockedGL=false}
}
async function checkpointGL(action,point){
 const id=project.key
 const db=await new Promise((ok,fail)=>{
 const req=indexedDB.open("GLCheckpoints",1)
 req.onupgradeneeded=()=>req.result.createObjectStore("snapshots")
 req.onsuccess=()=>ok(req.result)
 req.onerror=()=>fail(req.error)
 })
 try{return await new Promise((ok,fail)=>{
 const tx=db.transaction("snapshots",action==="save"?"readwrite":"readonly")
 const store=tx.objectStore("snapshots")
 const req=action==="save"?store.put(point,id):store.get(id)
 tx.oncomplete=()=>ok(req.result)
 tx.onabort=()=>fail(tx.error)
 })}finally{db.close()}
}
