let root, stopped=false
function log(text){
 const el=$("log")
 if(activeRun&&/^(Чтение |Поиск |Символ |Проверены ссылки|Шаг отклонён|План принят|Повторная проверка|Тесты ·)/.test(text))$("nextStep").textContent=text.slice(0,170)
 if(activeRun)activeRun.events.push(String(text).slice(0,2000));el.textContent+="\n"+new Date().toLocaleTimeString()+"  "+text
 el.scrollTop=el.scrollHeight
 if(activeRun)showActivityGL(activeRun)
}
$("all").onchange=()=>{
 chosen.clear()
 if($("all").checked)for(const path of files.keys())chosen.add(path)
 render()
}
function preview(rows){
 check(rows.length,"Нет изменений")
 pending=rows
 if(running)selectPatch8(rows);else $("patch8")?.remove()
 const batch=$("batch");batch.replaceChildren()
 for(const row of rows){
 const b=document.createElement("button")
 b.textContent=(row.old===null?"+ ":"✎ ")+row.path
 b.onclick=()=>{
 for(const item of batch.children)item.classList.toggle("active",item===b)
 $("side9")?.remove();const side=button("Сравнить рядом",()=>compare9(row));side.id="side9";$("reviewDiff").before(side)
 $("path").textContent=row.path;drawDiff(row,$("reviewDiff"))
 $("before").value=row.old??"";$("after").value=row.value
 }
 batch.append(b)
 }
 batch.firstChild.click()
 $("save").textContent="Записать весь пакет ("+rows.length+")"
 dialog.showModal()
}
const database=new Promise((resolve,reject)=>{
 const r=indexedDB.open("LocalHistory",1)
 r.onupgradeneeded=()=>r.result.createObjectStore("versions",{autoIncrement:true})
 r.onsuccess=()=>resolve(r.result)
 r.onerror=()=>reject(r.error)
})
async function historyOp(fn){
 const db=await database
 return new Promise((resolve,reject)=>{
 const tx=db.transaction("versions","readwrite")
 const req=fn(tx.objectStore("versions"))
 tx.oncomplete=()=>resolve(req.result)
 tx.onabort=()=>reject(tx.error)
 })
}
function valid(path){
 check(typeof path==="string"&&path.length<240&&path.split("/").every(n=>
 /^[\p{L}\p{N}_ -][\p{L}\p{N}_. -]*$/u.test(n)&&!/[. ]$/.test(n)&&
 !/secret|password|credential|token|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)|^(node_modules|bin|obj|dist|build|vendor|target|coverage|venv)$/i.test(n))
 &&/\.(txt|md|cs|csproj|fsproj|slnx?|props|targets|gd|tscn|tres|godot|py|jsx?|tsx?|json|html|css|java|cpp|h|rs|go|xml|ya?ml|toml|sql|kt|vue|csv)$/i.test(path),"Недопустимый путь: "+path)
}
async function locate(path,create=false,dirs=[]){
 valid(path)
 const parts=path.split("/"),name=parts.pop()
 let parent=root,prefix=""
 for(const n of parts){
 prefix+=n+"/"
 try{parent=await parent.getDirectoryHandle(n)}
 catch(e){
 if(e.name!=="NotFoundError")throw e
 if(!create)return {}
 parent=await parent.getDirectoryHandle(n,{create:true});dirs.push(prefix)
 }
 }
 let file
 try{file=await parent.getFileHandle(name)}catch(e){if(e.name!=="NotFoundError")throw e}
 return {parent,name,file}
}
async function write(row,undo=false,dirs=[]){
 const {parent,name,file}=await locate(row.path,!undo,dirs)
 const actual=file?await read(file):null, target=undo?row.old:row.value
 if(undo&&actual===target)return
 check(actual===(undo?row.value:row.old),"Конфликт версий: "+row.path)
 await desktop.files(root.dir,"write",row.path,{old:actual,text:target})
 log((undo?"Восстановлено ":"Записано ")+row.path)
}
async function refresh(){
 snapshots.clear();files.clear();await scan(root)
 for(const path of chosen)if(!files.has(path))chosen.delete(path)
 render()
}
click("cancel",()=>dialog.close())
click("save",async()=>{await inspectChanges(pending);await commitRows(pending)})
async function commitRows(pending){check(!$("readOnly").checked,"Включён режим чтения")
 check(await root.requestPermission({mode:"readwrite"})==="granted","Нет доступа к записи")
 for(const row of pending){
 const {file}=await locate(row.path)
 check((file?await read(file):null)===row.old,"Файл изменился: "+row.path)
 }
 const backup={root,rows:pending,dirs:[],time:new Date().toLocaleString()}
 const id=await historyOp(s=>s.add(backup))
 if(activeRun)(activeRun.packets??=[]).push(id)
 dialog.close()
 try{
 for(const row of pending){if(running)guard();await write(row,false,backup.dirs)}
 msg("Пакет сохранён. Доступен откат.")
 }catch(e){throw Error(e.message+" Возможна частичная запись. Проверьте журнал и выполните откат.")}
 finally{await historyOp(s=>s.put(backup,id));await refresh();await latest()}
}
click("undo",async()=>{check(!$("readOnly").checked,"Включён режим чтения")
 check(root,"Выберите папку проекта")
 check(await root.requestPermission({mode:"readwrite"})==="granted","Нет доступа к записи")
 const keys=await historyOp(s=>s.getAllKeys())
 for(const id of keys.reverse()){
 const b=await historyOp(s=>s.get(id))
 if(!b||!await root.isSameEntry(b.root))continue
 if(!confirm("Вернуть версии до "+b.time+"? Новые файлы будут удалены.\n"+b.rows.map(r=>r.path).join("\n")))return
 for(const row of b.rows){
 const {file}=await locate(row.path),now=file?await read(file):null
 check(now===row.value||now===row.old,"Откат остановлен: файл изменён "+row.path)
 }
 for(const row of b.rows.slice().reverse())await write(row,true)
 for(const d of b.dirs.reverse()){
 const {parent}=await locate(d+"placeholder.txt")
 if(parent){
 const parts=d.slice(0,-1).split("/"),name=parts.pop()
 let dir=root
 for(const n of parts)dir=await dir.getDirectoryHandle(n)
 try{await dir.removeEntry(name)}catch{log("Оставлена папка "+d)}
 }
 }
 await historyOp(s=>s.delete(id));await refresh();await latest();msg("Пакет восстановлен");return
 }
 msg("Нет резервных копий для этой папки")
})
function guard(){if(activeRun?.expires&&Date.now()>activeRun.expires){activeRun.paused=!!activeRun.flow;throw Error("Лимит времени. Проверьте результаты перед продолжением.")}check(!stopped,"Остановлено. Уже отправленный запрос может завершиться в Gemini.")}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let chatUrl
async function interact(action,text=""){
 guard()
 const result=await desktop.chat(action,chatUrl,text)
 guard();check(!result.error,result.error)
 chatUrl=result.url
 return result
}
let awaitingGemini=false
async function ask(text,plain=false){
 await prepareBridge()
 check(text.length<=100000,"Слишком большой запрос. Уменьшите выбор.")
 $("draft").value=text
 const start=await sendOnceGL(text,plain)
 if(activeRun?.flow)activeRun.flow.sent=(activeRun.flow.sent||0)+text.length
 log("Отправлено символов: "+text.length)
 let previewText="",prev="",since=0,readFailures=0
 awaitingGemini=true
 try{
 const end=Date.now()+(activeRun?.budget?.limit>60?480000:240000)
 while(Date.now()<end){
 await delay(900);guard()
 let r
 try{r=await desktop.chat(plain?"plain":"read","","");readFailures=0}catch(e){guard();if(++readFailures>6)throw e;log("Проверяю связь с Edge · "+readFailures+" из 6. Запрос повторно не отправляется.");await delay(Math.min(3000,750*readFailures));continue}
 check(!r.error,r.error)
 guard()
 if(r.url!==chatUrl){
 check(r.url&&/\/app\/?$/.test(new URL(chatUrl).pathname)&&/\/app\/[\w-]+$/.test(new URL(r.url).pathname),"Диалог изменился")
 chatUrl=r.url
 if(turn&&/^https:\/\/gemini\.google\.com\/app\/[\w-]+$/.test(chatUrl)){thread.url=chatUrl;if(thread.pendingSend)thread.pendingSend.url=chatUrl;await persist()}
 }
 if(r.count>start.count+1)throw Error("В диалоге появились другие ответы. Проверьте переписку в Edge.")
 if(plain&&r.count>start.count&&r.answer&&previewText!==r.answer){const follow=nearBottom();previewText=r.answer;const body=elem("div","prose");md(body,r.answer);$("answer").replaceChildren(body);if(follow)bottom()}
 if(r.count<=start.count||r.generating||!r.answer){since=0;continue}
 if(!since||prev!==r.answer){since=Date.now();prev=r.answer;continue}
 if(Date.now()-since<(plain?1400:3000))continue
 if(turn&&!plain){thread.pendingSend=null;await persist()}
 if(plain)return prev
 $("reply").value=prev
 try{return JSON.parse(prev.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""))}
 catch(error){
 if(Date.now()-since<9000)continue
 const pos=error.message.match(/position \d+/)?.[0]||""
 const help=activeRun?.flow&&phase(activeRun.flow)==="draft"&&activeRun.mode.readOnly
 ?' Передай {"writes":[],"summary":["## Заголовок","Первая строка","Вторая строка"]}. По одной строке Markdown на элемент, без вложенных блоков кода.'
 :' Верни только один JSON в блоке кода. Экранируй кавычки и переносы строк.'
 throw Error("Ответ не соответствует JSON. "+pos+help)
 }
 }
 throw Error("Время ожидания истекло. Проверьте ответ в исходном диалоге.")
 }finally{awaitingGemini=false}
}




