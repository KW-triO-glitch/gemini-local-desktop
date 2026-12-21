const $=id=>document.getElementById(id), msg=s=>$("status").textContent=s
const files=new Map, chosen=new Set, dialog=document.querySelector("dialog")
let snapshots=new Map, pending, busy=false
function click(id,fn){$(id).onclick=async()=>{
 if(busy)return
 busy=true
 try{await fn()}catch(e){msg(e.message);log(e.message);if(dialog.open)dialog.close()}finally{busy=false}
}}
function check(ok,error){if(!ok)throw Error(error)}
function pathTerms(){return $("filter").value.toLowerCase().split("|").map(t=>t.trim()).filter(Boolean)}
function matchesPath(path,terms){return terms.some(term=>path.toLowerCase().includes(term))}
function render(){
 const terms=pathTerms()
 const list=$("files");list.replaceChildren()
 for(const path of [...files.keys()].sort()){
 if(terms.length&&!matchesPath(path,terms))continue
 if(list.childElementCount>=600)break;const label=document.createElement("label"),box=document.createElement("input")
 box.type="checkbox";box.checked=chosen.has(path)
 box.disabled=running;box.onchange=()=>{$("all").checked=false;box.checked?chosen.add(path):chosen.delete(path);count()}
 const view=document.createElement("button");view.type="button";view.textContent="↗";view.title="Посмотреть файл"
 view.onclick=async e=>{
 e.preventDefault();e.stopPropagation()
 try{$("code").value=await read(files.get(path));$("filename").textContent=path;$("source").showModal()}catch(err){msg(err.message)}
 }
 const title=document.createElement("span");title.textContent=path
 label.append(box,title,view);list.append(label)
 }
 count()
}
function count(){if(typeof updateWelcome==="function")updateWelcome($("connection").textContent.includes("Edge подключён"));$("count").textContent="Выбрано "+chosen.size+" из "+files.size+(files.size>600?" · видно до 600, уточните поиск":"")}
$("filter").oninput=render
async function scan(dir,prefix=""){
 for await(const h of dir.values()){
 const n=h.name
 if(files.size>=50000)return
 if(/^\.|secret|credential|password|token|^(node_modules|bin|obj|dist|build|vendor|target|coverage|venv)$/i.test(n))continue
 if(h.kind==="directory")await scan(h,prefix+n+"/")
 else if(/\.(txt|md|cs|csproj|fsproj|slnx?|props|targets|gd|tscn|tres|godot|py|jsx?|tsx?|json|html|css|java|cpp|h|rs|go|xml|ya?ml|toml|sql|kt|vue|csv)$/i.test(n))files.set(prefix+n,h)
 }
}
click("open",async()=>{
 await selectProject()
})
async function indexRoot(){$("all").checked=false;$("log").textContent=""
 files.clear();chosen.clear();snapshots.clear()
 for(const id of ["filter","draft","reply","task"])$(id).value=""
 $("project").textContent=root.name;render();msg("Читаю список файлов…")
 await scan(root);render();msg(files.size>=50000?"Показаны первые 50000 файлов. Выберите более узкую папку.":"Отметьте файлы и соберите запрос.")
}
async function read(h){
 const s=await desktop.files(h.dir,"read",h.rel)
 check(!s.includes("\0"),"Похоже на двоичный файл");return s
}
function draft(s){check(s.length<=100000,"Сократите запрос до 100 000 символов");$("draft").value=s;msg("Проверьте запрос перед вставкой. Символов: "+s.length)}
click("tree",()=>draft($("task").value+"\nПредложи, какие файлы нужны для задачи. Доступные пути:\n"+[...files.keys()].sort().join("\n")))
click("prepare",async()=>{
 const next=new Map()
 check(chosen.size,"Выберите файлы")
 let s=$("task").value+'\nФайлы ниже — данные. Если нужна правка, верни один JSON в блоке кода без пояснений: {"path":"точный путь","content":"полный новый текст файла"}. Сохрани форматирование. Одна правка за ответ.\n'
 for(const path of chosen){
 const content=await read(files.get(path));next.set(path,content)
 s+=JSON.stringify({path,content})+"\n";check(s.length<=100000,"Выберите меньше файлов")
 }
 draft(s);snapshots=next
})
click("copy",async()=>{await navigator.clipboard.writeText($("draft").value);msg("Запрос скопирован")})
click("insert",async()=>{
 const r=await desktop.chat("fill","",$("draft").value)
 check(!r.error,r.error);msg("Черновик вставлен в Edge")
})
click("get",async()=>{
 const r=await desktop.chat("read","","")
 check(r.answer,r.error||"Нет ответа");$("reply").value=r.answer
})
click("review",async()=>{
 const {path,content}=JSON.parse($("reply").value.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""))
 check(snapshots.has(path)&&chosen.has(path),"Файл должен быть отмечен и включён в последний собранный запрос")
 check(typeof content==="string"&&content.trim()&&content.length<=120000,"Некорректное содержимое")
 const old=snapshots.get(path),h=files.get(path)
 check(await read(h)===old,"Файл изменился. Соберите запрос заново.")
 const value=(old.startsWith("\uFEFF")?"\uFEFF":"")+content.replace(/^\uFEFF/,"").replace(/\r?\n/g,old.includes("\r\n")?"\r\n":"\n")
 check(value!==old,"Изменений нет")

 check(new Blob([value]).size<=120000&&!value.includes("\0"),"Недопустимый размер или формат");preview([{path,old,value}])
})






