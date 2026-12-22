async function startWorkspace(){
 const last=localStorage.lastSpace
 if(optionsGL.autoLink)connectGL().catch(e=>msg(e.message))
 busy=true
 try{
 if(optionsGL.reopen&&last&&(await desktop.recent()).includes(last)){
 try{await selectProject(last,true);return}
 catch{localStorage.lastSpace="";msg("Не удалось восстановить папку. Выберите проект слева.")}
 }
 await switchSpace("");await recent()
 }finally{busy=false}
}
$("cancelLink").onclick=()=>{cancelLink=true}
const clockGL=elem("small","duration")
$("stageTitle").after(clockGL)
let tickerGL
function durationGL(milliseconds){
 const s=Math.floor(milliseconds/1000)
 return s>=60?Math.floor(s/60)+" мин "+s%60+" с":s+" с"
}
function startTimerGL(){
 stopTimerGL()
 const now=Date.now()
 clockGL.textContent="0 с"
 tickerGL=setInterval(()=>clockGL.textContent=durationGL(Date.now()-now),1000)
}
function stopTimerGL(){clearInterval(tickerGL);clockGL.textContent=""}
function insertDraft(text){
 const input=$("task")
 input.value=[input.value,text].filter(Boolean).join("\n")
 input.dispatchEvent(new Event("input"));input.focus()
}
function recoverUI(t){
 $("recovery")?.remove()
 deliveryUI(t)
 if(!t.interrupted||t.pendingSend)return
 const d=elem("div","recover","Задача прервана. Проверьте последнее сообщение перед повтором.")
 d.id="recovery"
 const last=t.messages.findLast(m=>m.role==="user")
 const task=space&&project?.runs.find(r=>r.threadId===t.id&&(r.state==="Прервано"&&r.checkpoint||r.flow&&!r.flow.finished))
 function dismiss(){d.remove();t.interrupted=false;persist(t).catch(e=>msg(e.message))}
 if(task?.checkpoint)d.append(button("Восстановить · "+task.checkpoint.phase,async()=>{if(!busy&&await restore9(task))dismiss()}))
 else if(task)d.append(button("Продолжить план",()=>{if(!busy){prepareResume(task);dismiss()}}))
 if(last)d.append(button("В черновик",()=>{if(!busy){pictures=[...(last.images||[]),...pictures].slice(0,4);paintPictures();insertDraft(last.text);dismiss()}}))
 d.append(button("Скрыть",dismiss));$("conversation").after(d)
}
function decorateMessage(row,m){
 if(m.time)row.title=new Date(m.time).toLocaleString("ru-RU")
 if(m.role==="user"){
 const edit=button("В черновик",()=>{if(!busy)insertDraft(m.text)})
 edit.className="editPrompt";row.append(edit)
 }else if(m.elapsed){
 row.querySelector(".author")?.after(elem("small","duration",durationGL(m.elapsed)))
 }
 for(const img of row.querySelectorAll("img")){
 img.tabIndex=0;img.title="Открыть изображение"
 img.onclick=()=>{const dialog=elem("dialog","zoomPic");dialog.append(picture(img.src),button("Закрыть",()=>dialog.close()));dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal()}
 img.onkeydown=e=>{if(e.key==="Enter")img.click()}
 }
}
function drawQueue(){
 const list=$("queueLine");list.replaceChildren()
 if(!inbox.length)return
 list.append(elem("small","",activeRun?"Уточнения к текущей задаче":"Следующие сообщения"))
 inbox.forEach((value,i)=>{
 const row=elem("div","queueItem"),text=elem("span","",value)
 text.title=value
 function remove(edit){
 if(inbox[i]!==value)return
 inbox.splice(i,1)
 if(!inbox.length&&!edit)additions.clear()
 if(edit)insertDraft(value)
 saveQueue()
 }
 row.append(text,button("Изменить",()=>remove(true)),button("Убрать",()=>remove(false)))
 list.append(row)
 })
}
function saveQueue(){
 thread.queued=[...inbox];thread.draft=$("task").value
 drawQueue();persist().catch(e=>msg(e.message))
}
const palette=elem("dialog","palette"),queryGL=elem("input"),resultsGL=elem("div","paletteList")
queryGL.placeholder="Команда, файл или диалог";queryGL.setAttribute("aria-label",queryGL.placeholder)
palette.append(queryGL,resultsGL,elem("small","","↑ ↓  Выбор      Enter  Открыть      Esc  Закрыть"))
document.body.append(palette)
let cursorGL=0
function paintPalette(){
 resultsGL.replaceChildren()
 const q=queryGL.value.trim().toLowerCase()
 const items=[
 ["Новый чат","Ctrl N",createThread],["Открыть проект","Папка",()=>$("open").click()],
 ["Модель Gemini","Выбор",loadModels],["Настройки","Приложение",()=>openGL("Настройки")],
 ["Обновления GitHub","Версии",openUpdates]]
 if(space)items.push(["План работы","Задачи",()=>openGL("Задачи")],["Файлы проекта","Выбор",()=>openPane("filePane")],["Состояние Git","Git",()=>openGL("Git")],["Контекст и память","Диалог",()=>openGL("Контекст")],["Терминал","Команды",()=>openGL("Терминал")],["Только чтение","Режим",()=>setMode("read")],["Составить план","Режим",()=>setMode("plan")])
 for(const t of threads)if(!t.archived)items.push([t.title,"Диалог",async()=>{await saveDraft();showThread(t)}])
 if(space&&q)for(const path of files.keys())if(path.toLowerCase().includes(q)){
 items.push([path,"Просмотр",()=>jumpLink(path,1).click()])
 if(items.length>threads.length+70)break
 }
 for(const [name,kind,fn] of items.filter(([n,k])=>(n+" "+k).toLowerCase().includes(q)).slice(0,45)){
 const b=button("",async()=>{palette.close();if(!busy)await fn()})
 b.append(elem("span","",name),elem("small","",kind));resultsGL.append(b)
 }
 cursorGL=0
 if(!resultsGL.childElementCount)resultsGL.append(elem("p","","Нет совпадений"))
 else resultsGL.firstChild.classList.add("current")
}
function openPalette(){
 if(busy||document.querySelector("dialog[open]"))return
 queryGL.value="";paintPalette();palette.showModal();queryGL.focus()
}
const paletteButton=button("Команды",openPalette)
paletteButton.id="paletteButton";paletteButton.append(elem("kbd","","Ctrl P"));$("createThread").after(paletteButton)
iconRC(paletteButton,"M4 5l7 7-7 7 M12 19h8")
queryGL.oninput=paintPalette
function selectKeyGL(e,list,index){
 const rows=list.querySelectorAll("button")
 if(!rows.length||e.isComposing)return index
 if(["ArrowDown","ArrowUp","Enter"].includes(e.key)){
 e.preventDefault();e.stopImmediatePropagation()
 if(e.key==="Enter"){rows[index]?.click();return index}
 index=(index+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length
 rows.forEach((b,i)=>b.classList.toggle("current",i===index))
 rows[index].scrollIntoView({block:"nearest"})
 }
 return index
}
queryGL.onkeydown=e=>cursorGL=selectKeyGL(e,resultsGL,cursorGL)
let mentionIndex=0
new MutationObserver(()=>{mentionIndex=0;$("suggest").firstChild?.classList.add("current")}).observe($("suggest"),{childList:true})
document.addEventListener("keydown",e=>{
 if(e.ctrlKey&&e.code==="KeyP"){e.preventDefault();openPalette();return}
 if(document.querySelector("dialog[open]"))return
 if(e.target===$("task")&&!$("suggest").hidden&&!e.shiftKey)mentionIndex=selectKeyGL(e,$("suggest"),mentionIndex)
 if(e.key==="Escape"&&running&&!$("suggest").hidden)return
 if(e.key==="Escape"&&running&&!$("task").value&&!panel){e.preventDefault();$("stop").click()}
},true)
const updateButton=button("Обновления",openUpdates)
updateButton.id="updateButton";$("standalone").after(updateButton)
iconRC(updateButton,"M20 10a8 8 0 1 0-2 8 M20 4v6h-6")
const updateBox=elem("dialog","updateBox"),updateInfo=elem("p"),releaseInfo=elem("div","releaseInfo")
const updateCheck=button("Проверить",()=>checkReleases(false)),openReleases=button("Открыть GitHub",()=>desktop.releases())
updateBox.append(elem("h2","","Обновления"),elem("small","","Gemini Local Desktop · 1.0 RC9"))
for(const [key,text] of [["preview","Включать предварительные версии"],["checkUpdates","Проверять GitHub при запуске"]]){
 const l=elem("label"),c=elem("input");c.type="checkbox";c.checked=optionsGL[key]
 c.onchange=()=>{optionsGL[key]=c.checked;syncGL();if(key==="preview")checkReleases(false)}
 l.append(c," "+text);updateBox.append(l)
}
const closeUpdates=button("Закрыть",()=>updateBox.close())
const updateActions=elem("footer");updateActions.append(updateCheck,openReleases,closeUpdates)
updateInfo.setAttribute("role","status")
updateBox.append(updateInfo,releaseInfo,updateActions);document.body.append(updateBox)
function openUpdates(){
 updateBox.showModal()
 if(!updateInfo.textContent)checkReleases(false)
}
let checking=false
async function checkReleases(quiet){
 if(checking)return
 checking=true;updateCheck.disabled=true
 updateBox.querySelectorAll("input").forEach(i=>i.disabled=true)
 updateInfo.textContent="Проверяю выпуски на GitHub…";releaseInfo.replaceChildren()
 try{
 const {release:r}=await desktop.updates(optionsGL.preview)
 updateButton.classList.toggle("available",!!r?.newer)
 updateInfo.textContent=!r?"Подходящих выпусков пока нет.":r.newer?"Доступна версия "+r.version:"Установлена последняя доступная версия."
 if(!r)return
 if(r.newer&&quiet)msg("Доступна версия "+r.version+" · Обновления")
 const notes=elem("div","prose");md(notes,r.notes)
 const d=elem("details");d.append(elem("summary","","Что изменилось · "+r.version),notes)
 releaseInfo.append(d)
 if(r.newer){
 const download=button("Скачать ZIP · "+Math.ceil(r.size/1048576)+" МБ",async()=>{
 stage.disabled=download.disabled=updateCheck.disabled=true
 updateInfo.textContent="Загружаю и сверяю SHA-256…"
 try{updateInfo.textContent=await desktop.download(r.version)?"Архив проверен. Закройте приложение и распакуйте ZIP в новую папку.":"Сохранение отменено."}
 catch(e){updateInfo.textContent=e.message}
 finally{stage.disabled=download.disabled=updateCheck.disabled=false}
 })
 const stage=button("Подготовить обновление",async()=>{
 stage.disabled=download.disabled=updateCheck.disabled=true
 updateInfo.textContent="Проверяю архив и распаковываю в новую папку в Загрузках…"
 try{
 const exe=await desktop.download(r.version,true)
 updateInfo.textContent="Готово. Закройте Desktop, включая трей, и запустите выделенный файл. Старая версия сохранена. "+exe
 }catch(e){updateInfo.textContent="Не удалось подготовить выпуск. Попробуйте скачать ZIP вручную. "+e.message}
 finally{stage.disabled=download.disabled=updateCheck.disabled=false}
 })
 download.className="go";releaseInfo.append(stage,download)
 }
 }catch(e){updateInfo.textContent="Не удалось проверить GitHub. "+e.message}
 finally{checking=false;updateCheck.disabled=false;updateBox.querySelectorAll("input").forEach(i=>i.disabled=false)}
}
if(optionsGL.checkUpdates)chatReady.then(()=>checkReleases(true))

function progressGuardGL(){
 const recent=[]
 return {
 stalled:false,
 reset(){recent.length=0;this.stalled=false},
 observe(request,reply){
 const tool=["search","list","read","symbol","related","git"].find(k=>Object.hasOwn(request,k))
 if(!tool)return
 const key=JSON.stringify([tool,request[tool],offset(request),reply])
 const n=recent.filter(k=>k===key).length
 recent.push(key);if(recent.length>6)recent.shift()
 if(n>=2){
 reply.strategy="Нет новых данных. Смени запрос, диапазон строк или инструмент. При достаточных данных перейди к следующей части плана."
 log("Повтор · предлагаю другой способ поиска")
 }
 this.stalled=n>=3||recent.length===6&&recent.slice(0,3).every((k,i)=>k===recent[i+3])
 }
 }
}
function runCardGL(run,live=false){
 const box=elem("section","runCard"),{step,limit}=run.budget
 const actions=run.events||run.actions||[]
 const title=elem("div","runTitle")
 title.append(elem("b","",live?"В работе":"Ход задачи"),elem("span","",step+" / "+limit+" шагов"))
 const meter=elem("progress");meter.value=step;meter.max=limit
 box.append(title,meter)
 const counts=[["Чтение","прочитано фрагментов"],["Поиск","поисков"],["Шаг отклонён","отклонено"]].map(([key,label])=>{
 const n=actions.filter(a=>a.startsWith(key)).length
 return n?label+" · "+n:""
 }).filter(Boolean)
 if(live&&run.maxChars)counts.push("текст · "+Math.ceil(run.transmitted/1000)+" / "+Math.ceil(run.maxChars/1000)+" тыс. знаков")
 if(counts.length)box.append(elem("small","",counts.join("    /    ")))
 if(live){
 const last=actions.filter(a=>!/^(Отправлено|Шаг \d+$)/.test(a)).at(-1)
 box.append(elem("div","runAction",last?.slice(0,160)||"Изучаю задачу…"))
 }else if(run.touched?.length){
 const d=elem("details");d.open=run.touched.length<=4
 d.append(elem("summary","","Записано файлов · "+run.touched.length))
 for(const p of run.touched)d.append(files.has(p)?jumpLink(p,1):elem("div","",p))
 box.append(d)
 }
 return box
}
function showActivityGL(run){
 if(!run.budget)return
 const box=runCardGL(run,true);box.id="liveActivity"
 if($("liveActivity"))$("liveActivity").replaceWith(box)
 else $("answer").before(box)
}
