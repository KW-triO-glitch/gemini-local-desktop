let historyDepth=60
const nearBottom=()=>{const w=$("work");return w.scrollHeight-w.clientHeight-w.scrollTop<190}
function loadEarlier(){
 const w=$("work"),height=w.scrollHeight,top=w.scrollTop
 historyDepth+=60;paintMessages();w.scrollTop=top+w.scrollHeight-height
}
function formatMath(el){
 if(typeof renderMathInElement==="function")renderMathInElement(el,{trust:false,throwOnError:false,maxExpand:300,maxSize:10,output:"mathml",delimiters:[
 {left:"$$",right:"$$",display:true},{left:"\\[",right:"\\]",display:true},{left:"\\(",right:"\\)",display:false},{left:"$",right:"$",display:false}
 ]})
}
function canSendGL(){
 if(thread.pendingSend){deliveryUI(thread);msg("Уточните состояние прошлого запроса перед отправкой.");return false}
 return true
}
async function sendOnceGL(text,plain){
 const owner=thread
 check(!owner.pendingSend,"Есть неподтверждённое сообщение")
 if(activeRun){guard();if(activeRun.transmitted+text.length>activeRun.maxChars){activeRun.paused=!!activeRun.flow;throw Error("Лимит передаваемого текста исчерпан.")}activeRun.transmitted+=text.length}
 const filled=await interact("fill",text)
 await delay(650);guard()
 const ticket={schema:1,id:crypto.randomUUID(),threadId:owner.id,turnId:turn?.id,url:chatUrl,count:filled.count,plain,phase:"unknown",time:Date.now()}
 owner.pendingSend=ticket
 await persist(owner)
 guard();check(owner===thread,"Диалог изменился")
 const start=await interact("send",text)
 ticket.phase="clicked";ticket.count=start.count
 await persist(owner)
 return start
}
function deliveryUI(t){
 $("delivery")?.remove()
 const p=t?.pendingSend
 if(!p||t!==thread||running&&turn)return
 const box=elem("div","recover");box.id="delivery";box.setAttribute("role","status")
 const status=elem("div","",p.phase==="clicked"?"Ответ пока не подтверждён. Повторно запрос не отправлялся.":"Не удалось подтвердить отправку. Проверьте исходный диалог.")
 const inspect=button("Проверить ответ",async()=>{
 if(busy||t!==thread||t.pendingSend!==p)return
 busy=true;inspect.disabled=true
 try{
 await connectGL()
 const a=await desktop.chat("plain","","")
 check(p.plain&&p.phase==="clicked"&&p.threadId===t.id&&p.url!==home&&a.url===p.url&&a.count===p.count+1&&a.answer&&!a.generating,"Сверьте ответ в Edge. Автоматически связать его с этим запросом нельзя.")
 await delay(1500)
 const b=await desktop.chat("plain","","")
 check(b.url===a.url&&b.count===a.count&&b.answer===a.answer&&!b.generating,"Ответ изменился. Проверьте позже.")
 const source=t.messages.find(m=>m.id===p.turnId&&m.role==="user")
 check(source&&t===thread&&t.pendingSend===p,"Исходное сообщение недоступно")
 const answer={role:"model",id:crypto.randomUUID(),replyTo:p.turnId,text:b.answer,request:source.text,time:Date.now()}
 const index=t.messages.findIndex(m=>m.role==="model"&&m.replyTo===p.turnId)
 if(index<0)t.messages.push(answer);else t.messages[index]=answer
 await resolve();paintMessages();bottom()
 }catch(e){status.textContent=e.message}finally{busy=false;inspect.disabled=false}
 })
 async function resolve(){t.pendingSend=null;t.interrupted=false;t.inFlight=false;await persist(t);box.remove()}
 box.append(status)
 if(p.plain&&p.phase==="clicked"&&p.url!==home)box.append(inspect)
 box.append(button("Открыть в Edge",()=>desktop.edge(p.url===home?false:p.url)),button("Завершить ожидание",async()=>{if(!busy&&thread===t){await resolve();msg("Ожидание завершено. Запрос не повторялся.")}}))
 $("conversation").after(box)
}
async function stopRemoteGL(url){
 try{const r=await desktop.chat("cancel",url,"");msg(r.cancelled?"Команда остановки передана в Gemini.":"Локальная задача остановлена. Проверьте генерацию в Gemini.")}
 catch{msg("Локальная задача остановлена. Остановка в Gemini не подтверждена.")}
}
function sheetGL(title){
 const d=elem("dialog","sheetGL"),head=elem("header")
 head.append(elem("strong","",title),button("Закрыть",()=>d.close()))
 d.append(head);document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d
}
function branchGL(m){
 if(busy)return
 const t=thread,i=t.messages.indexOf(m)
 const source=m.role==="user"?m:t.messages.slice(0,i).reverse().find(x=>x.role==="user")
 if(!source)return msg("Исходный вопрос не найден")
 const d=sheetGL(m.role==="user"?"Изменить в новой ветке":"Другой вариант ответа")
 const context=elem("textarea"),prompt=elem("textarea")
 context.value=t.messages.slice(0,t.messages.indexOf(source)).slice(-6).map(x=>(x.role==="user"?"Вы":"Gemini")+" · "+x.text).join("\n\n").slice(-8000)
 prompt.value=source.text
 d.append(elem("p","","Новый чат без доступа к файлам. Проверьте текст перед отправкой. Вложения автоматически не переносятся."),elem("label","","Контекст предыдущей беседы"),context,elem("label","","Запрос"),prompt,button("Создать черновик",async()=>{
 if(busy||thread!==t||!prompt.value.trim())return
 await saveDraft()
 const next=blank();next.mode="talk";next.parent=t.id;next.title="Ветка · "+t.title.slice(0,55);next.renamed=true
 next.draft=(context.value.trim()?"Контекст беседы:\n"+context.value.trim()+"\n\n":"")+prompt.value.trim()
 await persist(next);showThread(next);d.close();resizeRC();$("task").focus()
 }))
}
function messageTools(row,m){
 row.dataset.message=thread.messages.indexOf(m)
 const bar=row.querySelector(":scope > footer")||elem("footer","userTools")
 const mark=button(m.star?"★ В закладках":"☆ В закладки",async()=>{
 m.star=!m.star;mark.textContent=m.star?"★ В закладках":"☆ В закладки";await persist()
 })
 bar.append(mark,button(m.role==="user"?"Изменить в ветке":"Другой ответ",()=>branchGL(m)))
 if(!bar.parentNode)row.append(bar)
 row.addEventListener("contextmenu",e=>{
 if(window.getSelection().toString()||e.target.closest("button,input,textarea"))return
 e.preventDefault();e.stopPropagation()
 const d=sheetGL("Сообщение")
 d.append(button("Копировать текст",()=>{navigator.clipboard.writeText(m.text);d.close()}),button(mark.textContent,()=>{mark.click();d.close()}),button("Создать ветку",()=>{d.close();branchGL(m)}))
 })
}
function findInChat(){
 const d=sheetGL("Поиск по диалогу"),q=elem("input"),results=elem("div","hitsGL")
 q.placeholder="Введите текст…"
 let stars=false
 const filter=button("☆ Только закладки",()=>{stars=!stars;filter.textContent=stars?"★ Все сообщения":"☆ Только закладки";draw()})
 function draw(){
 results.replaceChildren()
 const query=q.value.trim().toLowerCase()
 thread.messages.forEach((m,i)=>{
 if(stars&&!m.star)return
 const at=m.text.toLowerCase().indexOf(query)
 if(at<0)return
 results.prepend(button((m.star?"★ ":"")+(m.role==="user"?"Вы · ":"Gemini · ")+m.text.slice(Math.max(0,at-45),at+95),()=>{
 if(thread.messages.length-i>historyDepth){historyDepth=thread.messages.length-i;paintMessages()}
 d.close()
 const target=$("conversation").querySelector('[data-message="'+i+'"]')
 target?.scrollIntoView({block:"center"});target?.classList.add("foundGL");setTimeout(()=>target?.classList.remove("foundGL"),2000)
 }))
 })
 if(!results.childElementCount)results.append(elem("p","","Совпадений нет"))
 }
 q.oninput=draw;d.append(q,filter,results);draw();q.focus()
}
const searchGLButton=button("Поиск",findInChat)
searchGLButton.title="Поиск и закладки · Ctrl+F";searchGLButton.id="findChat"
$("chatName").after(searchGLButton)
document.addEventListener("keydown",e=>{
 if(document.querySelector("dialog[open]")||!e.ctrlKey)return
 if(e.code==="KeyF"){e.preventDefault();findInChat()}
 if(e.code==="KeyB"){e.preventDefault();$("railToggle").click()}
 if(e.shiftKey&&e.code==="KeyO"&&!busy){e.preventDefault();$("open").click()}
})
function appearanceGL(){
 const theme=elem("select")
 for(const [v,label] of [["dark","Тёмная"],["light","Светлая"],["system","Системная"]])theme.add(new Option(label,v))
 theme.value=optionsGL.theme||"dark"
 theme.onchange=()=>{optionsGL.theme=theme.value;syncGL();applyThemeGL()}
 lineGL(elem("span","","Тема"),theme)
 lineGL(actGL("Первый запуск и подключение",()=>{studioGL.close();setupGL()}))
}
function applyThemeGL(){document.body.classList.toggle("dayGL",optionsGL.theme==="light"||optionsGL.theme==="system"&&matchMedia("(prefers-color-scheme:light)").matches)}
applyThemeGL();matchMedia("(prefers-color-scheme:light)").onchange=applyThemeGL
function setupGL(){
 const d=sheetGL("Подключение Gemini"),info=elem("p","","Проверяю связь…")
 d.append(info,elem("p","","1. Войдите в Google в Edge.\n2. В edge://extensions включите расширение Gemini Local 0.4.4 и зарегистрируйте мост по инструкции из комплекта.\n3. Проверьте соединение. Проект можно открыть позже."),button("Войти в Google",()=>desktop.edge(false)),button("Проверить соединение",async()=>{
 if(busy)return
 info.textContent="Ожидаю Gemini…";busy=true
 try{await connectGL();const s=await desktop.chat("read","","");info.textContent=s.version===4&&s.ready?"Вкладка Gemini, расширение и мост отвечают. "+(s.dirty?"В Edge есть черновик.":"Можно начинать."):"Проверьте версию расширения и вход."}catch(e){info.textContent=e.message}finally{busy=false}
 }))
 const checks=elem("div","checksGL");info.before(checks)
 desktop.setupState().then(state=>{
 for(const [key,name] of [["edge","Microsoft Edge"],["runtime","Node.js"],["bridge","Регистрация моста"],["connected","Связь с расширением"]]){
 checks.append(elem("div","",name+" · "+(state[key]?"✓ обнаружено":"требуется проверка")))
 }
 info.textContent=state.connected?"Мост на связи. Проверьте готовность чата.":"Для проверки откроется вкладка Gemini."
 }).catch(e=>info.textContent=e.message)
}
const setupButton=button("Как подключиться",setupGL);setupButton.id="setupGL";$("start").append(setupButton)


const railGrip=elem("div","railGrip")
railGrip.title="Изменить ширину списка чатов"
$("rail").append(railGrip)
function railWidthGL(n){
 const size=Math.max(210,Math.min(390,n))
 $("rail").style.setProperty("--railSize",size+"px");localStorage.railWidth=String(size)
}
if(Number(localStorage.railWidth))railWidthGL(Number(localStorage.railWidth))
railGrip.onpointerdown=e=>railGrip.setPointerCapture(e.pointerId)
railGrip.onpointermove=e=>{if(railGrip.hasPointerCapture(e.pointerId))railWidthGL(e.clientX/(optionsGL.zoom/100))}
const moreGL=button("Ещё ▾",()=>{
 const d=sheetGL("Инструменты проекта")
 for(const b of document.querySelectorAll("nav [data-tab]")){
 if(["work","changes"].includes(b.dataset.tab))continue
 const item=button(b.textContent,()=>{d.close();openPane(b.dataset.tab)})
 item.dataset.pane=b.dataset.tab;d.append(item)
 }
})
moreGL.id="moreGL";document.querySelector("nav").append(moreGL)
function openRecoveryGL(){
 if(busy||!thread)return
 const d=sheetGL("Продолжить разговор")
 const choices=threads.filter(t=>!t.archived&&t.id!==thread.id).sort((a,b)=>b.time-a.time)
 if(!choices.length)d.append(elem("p","","Нет других разговоров в этом проекте."))
 for(const t of choices.slice(0,8))d.append(button(t.title,async()=>{await saveDraft();showThread(t);d.close()}))
}
document.addEventListener("keydown",e=>{
 if(e.ctrlKey&&e.shiftKey&&e.code==="KeyT"&&!document.querySelector("dialog[open]")){e.preventDefault();openRecoveryGL()}
})
