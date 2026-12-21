const areaRC=$("task"),workRC=$("work")
const iconRC=(el,d)=>{
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path")
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");path.setAttribute("d",d);svg.append(path);el.prepend(svg)
}
for(const [id,d,label] of [
 ["railToggle","M4 4h16v16H4z M10 4v16","Боковая панель"],
 ["attach","M12 5v14 M5 12h14","Добавить изображение"],
 ["open","M3 19V5h7l2 3h9v11z M12 11v5m-2.5-2.5h5","Открыть проект"],
 ["createThread","M13 5H5v15h15v-8 M10 14l1-4 8-8 3 3-8 8z","Новый чат"],
 ["filesToggle","M3 19V5h7l2 3h9v11z","Файлы"],
 ["planView","M4 6l2 2 3-4M12 6h9M4 16l2 2 3-4M12 16h9","План"],
 ["studioOpen","M4 7h8m4 0h4M4 17h3m4 0h9M12 5h4v4h-4zM7 15h4v4H7z","Инструменты"]
]){
 const b=$(id),key=b.querySelector("kbd")
 b.textContent=["railToggle","attach"].includes(id)?"":label
 b.setAttribute("aria-label",label);b.title=label;iconRC(b,d);if(key)b.append(key)
}
for(const [i,d] of ["M4 5h16v14H4zM10 5v14M10 11h10","M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6","M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"].entries())iconRC(document.querySelectorAll("#start [data-prompt]")[i],d)
const sendRC=()=>{
 const b=$("run"),label=b.textContent.trim().replace(/↑/,"").trim()
 b.setAttribute("aria-label",label);b.title=label+" (Enter)"
}
sendRC();new MutationObserver(sendRC).observe($("run"),{childList:true})
function resizeRC(){
 areaRC.style.height="auto"
 areaRC.style.height=Math.min(innerHeight*.22,Math.max(52,areaRC.scrollHeight+2))+"px"
}
areaRC.addEventListener("input",resizeRC)
window.addEventListener("resize",resizeRC)
new MutationObserver(resizeRC).observe($("conversation"),{childList:true})
const downRC=button("↓  К последнему сообщению",()=>{workRC.scrollTop=workRC.scrollHeight})
downRC.id="lastMessage";downRC.hidden=true
document.querySelector(".compose").prepend(downRC)
workRC.addEventListener("scroll",()=>downRC.hidden=workRC.scrollHeight-workRC.scrollTop-workRC.clientHeight<220)
$("railToggle").addEventListener("click",()=>localStorage.railHidden=document.body.classList.contains("narrow")?"1":"0")
if(localStorage.railHidden==="1")document.body.classList.add("narrow")
$("status").setAttribute("role","status")
$("searchThread").setAttribute("aria-label","Поиск по чатам")
$("chatName").title="Текущий диалог"
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!document.querySelector("dialog[open]")&&!busy)areaRC.focus()
 if(e.ctrlKey&&e.key==="Enter"&&!e.isComposing&&e.target!==areaRC&&!document.querySelector("dialog[open]")&&!busy){e.preventDefault();areaRC.focus()}
})
resizeRC()
let readGrant=""
async function approveScopeGL(readOnly,warning,paths,deep){
 if(!readOnly)return confirm(warning)
 const key=await digest(JSON.stringify([space,thread.id,[...paths].sort(),$("memo").value,deep,$("limit").value]))
 if(readGrant===key)return true
 if(!confirm(warning+"\n\nРазрешить Gemini читать выбранные файлы в этом диалоге до закрытия приложения? Если выбор изменится, спрошу снова."))return false
 readGrant=key
 return true
}
const scopeRC=button("",()=>openPane(panel==="filePane"?"work":"filePane"))
scopeRC.id="scope"
$("modelPicker").before(scopeRC)
function showScopeRC(){
 scopeRC.hidden=!space||thread?.mode==="talk"
 scopeRC.textContent=chosen.size?"Файлы · "+chosen.size:"＋ Файлы"
 scopeRC.title=chosen.size?[...chosen].slice(0,12).join("\n"):"Подключить файлы проекта"
}
new MutationObserver(showScopeRC).observe($("count"),{childList:true})
new MutationObserver(showScopeRC).observe($("conversation"),{childList:true})
showScopeRC()
const deepRow=elem("footer")
deepRow.append($("deep").parentNode,$("limit").previousElementSibling,$("limit"))
$("extra").prepend(deepRow)
$("deep").title="План, проверка цитат и повторное чтение. Для коротких вопросов можно отключить."
$("edge").title="Подключить Gemini автоматически"
const stopper=new MutationObserver(()=>{
 if(!running)return
 const gap=workRC.scrollHeight-workRC.scrollTop-workRC.clientHeight
 if(gap<210)workRC.scrollTop=workRC.scrollHeight
})
stopper.observe($("answer"),{childList:true})

