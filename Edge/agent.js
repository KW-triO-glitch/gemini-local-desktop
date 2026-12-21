let root, stopped=false
function log(text){
 const el=$("log")
 if(activeRun)activeRun.events.push(String(text).slice(0,2000));el.textContent+="\n"+new Date().toLocaleTimeString()+"  "+text
 el.scrollTop=el.scrollHeight
}
$("all").onchange=()=>{
 chosen.clear()
 if($("all").checked)for(const path of files.keys())chosen.add(path)
 render()
}
function preview(rows){
 check(rows.length,"Нет изменений")
 pending=rows
 const batch=$("batch");batch.replaceChildren()
 for(const row of rows){
 const b=document.createElement("button")
 b.textContent=(row.old===null?"+ ":"✎ ")+row.path
 b.onclick=()=>{
 for(const item of batch.children)item.classList.toggle("active",item===b)
 $("path").textContent=row.path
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
 if(target===null)await parent.removeEntry(name)
 else{
 const h=file||await parent.getFileHandle(name,{create:true})
 const out=await h.createWritable()
 await out.write(target);await out.close()
 }
 log((undo?"Восстановлено ":"Записано ")+row.path)
}
async function refresh(){
 snapshots.clear();files.clear();await scan(root)
 for(const path of chosen)if(!files.has(path))chosen.delete(path)
 render()
}
click("cancel",()=>dialog.close())
click("save",async()=>commitRows(pending))
async function commitRows(pending){
 check(await root.requestPermission({mode:"readwrite"})==="granted","Нет доступа к записи")
 for(const row of pending){
 const {file}=await locate(row.path)
 check((file?await read(file):null)===row.old,"Файл изменился: "+row.path)
 }
 const backup={root,rows:pending,dirs:[],time:new Date().toLocaleString()}
 const id=await historyOp(s=>s.add(backup))
 dialog.close()
 try{
 for(const row of pending){if(running)guard();await write(row,false,backup.dirs)}
 msg("Пакет сохранён. Доступен откат.")
 }catch(e){throw Error(e.message+" Возможна частичная запись. Проверьте журнал и выполните откат.")}
 finally{await historyOp(s=>s.put(backup,id));await refresh()}
}
click("undo",async()=>{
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
 await historyOp(s=>s.delete(id));await refresh();msg("Пакет восстановлен");return
 }
 msg("Нет резервных копий для этой папки")
})
function bridge(action,url,text){
 if(location.origin!=="https://gemini.google.com"||url&&url!==location.href)return {error:"Изменился адрес чата"}
 const visible=s=>[...document.querySelectorAll(s)].find(x=>x.offsetHeight&&!x.disabled)
 const responses=document.querySelectorAll("model-response"),last=responses[responses.length-1]
 const state={url:location.href,count:responses.length,answer:last?.querySelector("pre code,pre")?.innerText||last?.innerText||"",generating:!!visible('button[aria-label*="Stop" i],button[aria-label*="Останов" i],button.stop-button')}
 if(action==="read")return state
 const el=visible('rich-textarea [contenteditable=true],.ql-editor[contenteditable=true],textarea')
 if(!el||state.generating)return {error:"Чат занят или поле ввода не найдено"}
 const norm=s=>s.replace(/\s+/g," ").trim()
 const current=norm(el.value??el.innerText)
 if(action==="fill"){
 if(current)return {error:"Очистите поле ввода в Gemini"}
 el.focus()
 if(!document.execCommand("insertText",false,text))return {error:"Не удалось вставить запрос"}
 }else{
 const button=visible('button.send-button,button[aria-label*="Send message" i],button[aria-label*="Отправить" i],button[data-test-id="send-button"]')
 if(!button||current!==norm(text))return {error:"Проверьте черновик и кнопку отправки в Gemini"}
 button.click()
 }
 return state
}
function guard(){check(!stopped,"Остановлено. Уже отправленный запрос может завершиться в Gemini.")}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let chatUrl
async function interact(action,text=""){
 guard()
 const result=await page(bridge,action,chatUrl,text)
 guard();check(!result.error,result.error)
 chatUrl=result.url
 return result
}
async function ask(text){
 check(text.length<=100000,"Слишком большой запрос. Уменьшите выбор.")
 $("draft").value=text
 await interact("fill",text);await delay(650)
 const start=await interact("send",text)
 log("Отправлено символов: "+text.length)
 let prev="",since=0
 const end=Date.now()+240000
 while(Date.now()<end){
 await delay(900);guard()
 const r=await page(bridge,"read","","")
 guard()
 if(r.url!==chatUrl){
 check(r.url&&/\/app\/?$/.test(new URL(chatUrl).pathname)&&/\/app\/[\w-]+$/.test(new URL(r.url).pathname),"Диалог изменился")
 chatUrl=r.url
 }
 if(r.count<=start.count||r.generating||!r.answer){since=0;continue}
 if(!since||prev!==r.answer){since=Date.now();prev=r.answer;continue}
 if(Date.now()-since<3000)continue
 $("reply").value=prev
 try{return JSON.parse(prev.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""))}
 catch{throw Error("Ответ не соответствует JSON. Проверьте чат.")}
 }
 throw Error("Нет завершённого ответа за 4 минуты")
}

