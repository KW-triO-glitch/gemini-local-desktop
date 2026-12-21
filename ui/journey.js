let pauseRequested=false,lastInterrupted=null,requireFreshChat=false
function clearJourney(){
 lastInterrupted=null;requireFreshChat=false
 $("journey").hidden=true
 $("stageTitle").textContent=""
 $("activity").hidden=true
 $("extra").hidden=true
 $("checkpoint").checked=false;$("separateReview").checked=false
 $("optionsToggle").setAttribute("aria-expanded","false")
}
function journey(title,hint,interrupted=null){
 lastInterrupted=interrupted
 $("journey").hidden=$("work").hidden
 $("stageTitle").textContent=title
 $("nextStep").textContent=hint
 $("newTask").hidden=running
 $("pauseRun").hidden=!running||!activeRun?.flow||!!interrupted
 $("resumeNow").hidden=$("newChat").hidden=!interrupted?.flow
}
function syncMode(){
 const safe=$("readOnly").checked,auto=$("autoWrite").checked
 $("safeMode").setAttribute("aria-pressed",String(safe))
 $("reviewMode").setAttribute("aria-pressed",String(!safe&&!auto))
 $("modeHint").textContent=(safe?"Без записи":auto?"Автозапись включена":"Вы подтверждаете правки")+(!safe&&$("verify").checked?" · запуск кода":"")+(!safe&&$("allowGit").checked?" · Git":"")
 $("modeHint").classList.toggle("warning",!safe&&(auto||$("verify").checked))
}
function updateWelcome(connected){
 $("welcome").textContent=document.body.classList.contains("talk")?(connected?"Общайтесь с Gemini или откройте проект слева.":"Напишите сообщение. Gemini подключится автоматически.") :!root?"Откройте папку слева, затем отметьте нужные файлы.":!chosen.size?"Задайте вопрос или добавьте файлы через @.":!connected?"Выбрано файлов · "+chosen.size+". Gemini подключится при отправке.":"Выбрано файлов · "+chosen.size+". Выберите пример или опишите задачу своими словами."
 syncMode()
}
$("optionsToggle").onclick=()=>{
 $("extra").hidden=!$("extra").hidden
 $("optionsToggle").setAttribute("aria-expanded",String(!$("extra").hidden))
}
for(const id of ["safeMode","reviewMode"])$(id).onclick=()=>{
 $("readOnly").checked=id==="safeMode"
 for(const key of ["allowGit","autoWrite","verify","requireChange"])$(key).checked=false
 syncMode()
}
document.addEventListener("change",syncMode)
document.addEventListener("click",e=>{if(e.target.dataset.prompt)syncMode()})
$("pauseRun").onclick=()=>{
 pauseRequested=true
 $("pauseRun").disabled=true
 $("nextStep").textContent="Завершаю текущий шаг и сохраняю место остановки."
}
$("resumeNow").onclick=()=>{if(lastInterrupted)prepareResume(lastInterrupted)}
$("newChat").onclick=async()=>{
 if(!lastInterrupted||busy)return
 prepareResume(lastInterrupted)
 requireFreshChat=true
 await connectGL()
 $("nextStep").textContent="После отправки Desktop откроет новый чат и перенесёт план."
}
function stepInfo(flow,i,limit){
 const state=flow?phase(flow):"quick"
 const names={plan:"Составляю план",research:"Изучаю проект",draft:"Готовлю решение",review:"Перепроверяю выводы",quick:"Ожидаю ответ"}
 const item=flow?.plan.find(p=>!p.note)
 journey(names[state]+" · шаг "+i+" из "+limit,item?.title||"Ожидаю Gemini. Подробности доступны в журнале действий.")
}
function workGroup(f){
 const pending=f.plan.flatMap((p,i)=>p.note?[]:[i+1])
 const size=f.groupSize||3,start=pending.length?Math.floor((pending[0]-1)/size)*size:0
 return {current:pending.filter(id=>id<=start+size),remaining:pending.length,instruction:"Сначала исследуй текущую группу. Закрой её через done. Для каждого пункта приведи собственные доказательства. Затем переходи к следующей группе."}
}
async function inspectChanges(rows){
 for(const row of rows){
 guard()
 const {path,value,old}=row
 check(!/^(?:<<<<<<< |>>>>>>> |\|{7} )/m.test(value),"Остались маркеры конфликта в "+path)
 if(/\.json$/i.test(path)){
 let strict=true
 if(old!==null)try{JSON.parse(old.replace(/^\uFEFF/,""))}catch{strict=false}
 if(strict)try{JSON.parse(value.replace(/^\uFEFF/,""))}catch{throw Error("Некорректный JSON в "+path+". Исправь синтаксис.")}
 }
 if(/\.cs$/i.test(path)){
 const errors=await desktop.syntax(root.dir,value)
 check(!errors.length,"Ошибка синтаксиса C# в "+path+" "+errors.map(e=>e.line+" "+e.id+" "+e.message).join(" · "))
 }
 }
 guard()
}
function handover(f){
 return {plan:f.plan.map(p=>({title:p.title,note:p.note,refs:p.refs?.map(r=>[r.path,r.line])})),draft:f.candidate?.summary||f.sections.join("\n"),written:f.written,next:phase(f),group:workGroup(f),missing:missingActions(f),failure:f.failure,instruction:"Продолжай с указанного этапа. Не повторяй запись. Перечитай файлы перед изменением."}
}
function fitPrompt(prefix,data){
 const render=()=>prefix+"\n"+JSON.stringify(data)
 if(render().length>95000)data.paths=data.paths.slice(0,30)
 if(render().length>95000)data.facts=[]
 if(render().length>95000&&data.resume){
 data.resume.plan=data.resume.plan.map(p=>({...p,note:p.note?.slice(0,420),refs:p.refs?.slice(0,2)}))
 }
 check(render().length<=100000,"Слишком большой контекст. Сократите задание или память проекта.")
 return render()
}
function interruptionHint(message){
 if(/Edge|Gemini|диалог|ответ/i.test(message))return "Проверьте вкладку Gemini или подключите новый чат. План сохранён."
 if(/диске|конфликт|частичная/i.test(message))return "Проверьте файлы на вкладке «Изменения» до продолжения."
 return "Проверьте журнал и продолжите с сохранённого шага."
}
$("newTask").onclick=async()=>{
 if(busy||running)return
 const draft=$("task").value.trim()
 if(draft&&!project.runs.some(r=>r.task===draft)&&!confirm("Очистить несохранённый текст задачи?"))return
 resumeRun=null;lastReport="";snapshots.clear()
 clearJourney()
 for(const id of ["task","draft","reply"])$(id).value=""
 for(const id of ["question","log","answer"])$(id).replaceChildren()
 for(const id of ["proof","exportBar","progress"])$(id).hidden=true
 $("safeMode").click()
 $("task").focus()
 await remember()
 msg("Новая задача · история проекта сохранена. Для чистого контекста подключите новый чат Gemini.")
}
clearJourney()
syncMode()
async function recoverPacket(f,paths){
 if(!f.pending?.length)return
 const applied=[]
 for(const item of f.pending){
 const {file}=await locate(item.path)
 if(file)check(paths.has(item.path),"Отметьте файл из незавершённой записи "+item.path)
 const hash=file?await digest(await read(file)):null
 if(hash===item.hash)applied.push(item.path)
 else check(hash===item.before,"Конфликт версий после прерывания · "+item.path)
 }
 if(applied.length){
 f.written=[...new Set([...f.written,...applied])]
 f.failure="После прерывания подтверждено файлов "+applied.length+" из "+f.pending.length+". Проверь текущее состояние. Не повторяй уже применённые правки."
 f.plan=f.plan.map(p=>({title:p.title}));f.sections=[];f.candidate=null;f.ranges=[];f.reviewed=[]
 log(f.failure)
 }
 f.pending=null
}
