async function bridge(action,url,text){
 if(location.origin!=="https://gemini.google.com"||url&&url!==location.href)return {error:"Изменился адрес чата"}
 const visible=s=>[...document.querySelectorAll(s)].find(x=>x.offsetHeight&&!x.disabled)
 const responses=document.querySelectorAll("model-response"),last=responses[responses.length-1]
 const state={version:4,url:location.href,count:responses.length,answer:last?.querySelector("pre code,pre")?.innerText||last?.innerText||"",generating:!!visible('button[aria-label*="Stop" i],button[aria-label*="Останов" i],button.stop-button')}

 const picker=()=>visible('button[data-test-id="bard-mode-menu-button"],bard-mode-switcher button,model-switcher button,button[aria-label*="mode picker" i],button[aria-label*="model picker" i],button[aria-label*="выбрать режим" i],button[aria-label*="Выбрать модель" i]')||[...document.querySelectorAll('button,[role="button"]')].find(n=>n.offsetHeight&&/^(Helium|Neon|Carbon|Auto)$/i.test(n.innerText.trim().split("\n")[0]))
 function label(n){
 const raw=(n?.innerText||n?.getAttribute("aria-label")||"").trim()
 return raw.match(/\b(Auto|Helium|Neon|Carbon)\b/i)?.[1]||raw.split("\n").map(x=>x.trim()).find(x=>x&&!/^(selected|выбрано)$/i.test(x))?.slice(0,90)||""
 }
 state.model=label(picker());state.controls=true;state.revision=45
 if(action==="cancel"){
 const stop=visible('button[aria-label*="Stop response" i],button[aria-label*="Остановить ответ" i],button.stop-button')
 if(stop)stop.click()
 return {cancelled:!!stop}
 }
 if(action==="models"||action==="model"||action==="thinking"){
 const p=picker()
 if(!p||state.generating)return {error:"Меню моделей недоступно. Проверьте вкладку Gemini."}
 if(action==="model"&&label(p)===text)return {model:text}
 if(p.getAttribute("aria-expanded")!=="true")p.click()
 const sleep=()=>new Promise(r=>setTimeout(r,120))
 let rows=[]
 for(let i=0;i<12&&!rows.length;i++){
 await sleep()
 rows=[...document.querySelectorAll('[role="menu"] button,[role="listbox"] [role="option"],[role="menu"] [role="menuitemcheckbox"],[role="menu"] [role="menuitemradio"],[role="menu"] [role="menuitem"],.cdk-overlay-pane [role="menuitem"],.cdk-overlay-pane [role="menuitemradio"],.cdk-overlay-pane [role="option"],[data-test-id^="bard-mode-option"]')].filter(n=>n.offsetHeight&&!n.disabled&&n.getAttribute("aria-disabled")!=="true"&&label(n)&&!n.querySelector('[data-icon="lock"],[aria-label*="locked" i]')&&!/lock|замок|thinking level|уровень мышления|low|medium|high/i.test(n.innerText)&&!/(upgrade|подписк|обновить тариф|manage|управлен)/i.test(label(n)))
 }
 const close=()=>p.getAttribute("aria-expanded")==="true"?p.click():document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",keyCode:27,bubbles:true}))
 const menuItems=()=>[...document.querySelectorAll('[role="menu"] button,[role="menuitem"],[role="menuitemradio"],[role="option"],.cdk-overlay-pane button')].filter(n=>n.offsetHeight&&!n.disabled&&n.getAttribute("aria-disabled")!=="true")
 const levels=()=>menuItems().find(n=>/^(thinking level|уровень мышления|уровень размышлений)/i.test(n.innerText.trim()))
 if(action==="thinking"){
 const target=levels()
 if(!target||!["Low","Medium","High"].includes(text)){close();return {error:"Уровень мышления недоступен"}}
 target.click()
 const aliases={Low:["low","низкий"],Medium:["medium","средний"],High:["high","высокий"]}
 const choices=()=>menuItems().filter(n=>aliases[text].includes(n.innerText.trim().split("\n")[0].trim().toLowerCase()))
 for(let i=0;i<12&&!choices().length;i++)await sleep()
 const found=choices()
 if(found.length!==1){close();return {error:"Выберите уровень вручную в Edge"}}
 found[0].click();await sleep()
 if(p.getAttribute("aria-expanded")==="true")close()
 return {requested:text}
 }
 if(action==="models"){const thinking=!!levels();const models=[...new Set(rows.map(label))];close();return {models,thinking,model:state.model}}
 const matches=rows.filter(n=>label(n)===text)
 if(matches.length!==1){close();return {error:"Модель недоступна. Обновите список в Desktop."}}
 matches[0].click()
 for(let i=0;i<20;i++){await sleep();if(label(picker())===text)return {model:text}}
 return {error:"Gemini не подтвердил выбор модели. Проверьте её в Edge."}
 }
 if(action==="plain"){
 const content=last?.querySelector(".markdown,message-content")||last
 function format(n){
 if(n.nodeType===3)return n.textContent
 if(n.nodeType!==1||n.matches("button,svg,style,script,[aria-hidden=true]"))return ""
 const tag=n.tagName,raw=[...n.childNodes].map(format).join("")
 if(tag==="PRE")return "\n\n~~~"+(n.querySelector("code")?.className.match(/language-([\w-]+)/)?.[1]||"")+"\n"+(n.querySelector("code")||n).innerText+"\n~~~\n\n"
 if(tag==="LI")return "- "+raw.trim()+"\n"
 if(tag==="STRONG"||tag==="B")return "**"+raw+"**"
 if(tag==="BR")return "\n"
 if(/^H[1-6]$/.test(tag))return "\n"+"#".repeat(+tag[1])+" "+raw+"\n\n"
 if(tag==="TR")return "| "+[...n.cells].map(c=>c.innerText.replaceAll("|","\\|")).join(" | ")+" |\n"+(n.rowIndex===0?"|"+Array(n.cells.length).fill("---|").join("")+"\n":"")
 return raw+(/^(P|DIV|UL|OL|TABLE)$/.test(tag)?"\n\n":"")
 }
 state.answer=content?format(content).trim():"";return state
 }
 const el=visible('rich-textarea [contenteditable=true],.ql-editor[contenteditable=true],textarea')
 if(action==="read"){state.ready=!!el;state.dirty=!!(el?.value||el?.innerText?.trim()||document.querySelector("file-preview,attachment-preview,.attachment-container img"));return state}
 if(!el||state.generating)return {error:"Чат занят или поле ввода не найдено"}
 const norm=s=>s.replace(/\s+/g," ").trim()
 const current=norm(el.value??el.innerText)
 if(action==="image"){
 if(current||!/^data:image\/(jpeg|png|webp);base64,/.test(text)||text.length>780000)throw Error("Проверьте изображение и очистите поле ввода")
 const payload=atob(text.split(",")[1])
 const type=text.split(";")[0].slice(5)
 const dt=new DataTransfer()
 dt.items.add(new File([Uint8Array.from(payload,c=>c.charCodeAt(0))],"image."+type.split("/")[1],{type}))
 const previews=()=>document.querySelectorAll('file-preview,attachment-preview,.attachment-container img,.file-preview,button[aria-label*="Remove file" i],button[aria-label*="Удалить файл" i],img[src^="blob:"]').length
 const before=previews()
 el.focus()
 el.dispatchEvent(new ClipboardEvent("paste",{bubbles:true,cancelable:true,clipboardData:dt}))
 for(let i=0;i<35;i++){
 await new Promise(resolve=>setTimeout(resolve,250))
 if(previews()>before)return state
 }
 throw Error("Вложение не подтверждено. Проверьте вкладку Gemini перед повтором.")
 }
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

let active,retryTimer
function badge(tabId,text){chrome.action.setBadgeText({tabId,text}).catch(()=>{})}
function attach(tab,attempt=0,pair=""){
 clearTimeout(retryTimer)
 if(!tab.url?.startsWith("https://gemini.google.com/"))return chrome.tabs.create({url:"https://gemini.google.com/app"})
 if(active){badge(active.tabId,"");active.port.disconnect();active=null}
 const tabId=tab.id,port=chrome.runtime.connectNative("local.gemini.desktop")
 active={port,tabId}
 let ready=false
 port.onDisconnect.addListener(()=>{
 void chrome.runtime.lastError
 if(active?.port!==port)return
 active=null;badge(tabId,"")
 if(!ready&&pair)return
 if(ready||attempt){
 if(attempt<10)retryTimer=setTimeout(async()=>{
 try{const same=await chrome.tabs.get(tabId);if(!active&&same.url?.startsWith("https://gemini.google.com/app"))attach(same,attempt+1)}catch{}
 },2000)
 }else chrome.tabs.create({url:chrome.runtime.getURL("panel.html#"+tabId)})
 })
 port.onMessage.addListener(async m=>{
 if(m.ready){
 if(pair){
 try{
 const t=await chrome.tabs.get(tabId)
 if(t.url!=="https://gemini.google.com/app#gl-desktop-"+pair)throw Error()
 const [cleared]=await chrome.scripting.executeScript({target:{tabId},func:token=>{
 if(location.href!=="https://gemini.google.com/app#gl-desktop-"+token)return false
 history.replaceState(history.state,"","/app")
 return true
 },args:[pair]})
 if(!cleared.result)throw Error()
 }catch{if(active?.port===port)active=null;port.disconnect();return}
 }
 port.postMessage({pair})
 ready=true;attempt=0;badge(tabId,"PC");return
 }
 const {id,action,url,text}=m
 try{
 if(action==="switch"){
 if(!/^https:\/\/gemini\.google\.com\/app(?:\/[\w-]+)?$/.test(url))throw Error("Неверный адрес Gemini")
 const [old]=await chrome.scripting.executeScript({target:{tabId},func:bridge,args:["read","",""]})
 if(!old.result?.ready||old.result.dirty||old.result.generating)throw Error("Завершите ответ или очистите черновик в Edge")
 await chrome.tabs.update(tabId,{url})
 for(let k=0;k<40;k++){await new Promise(r=>setTimeout(r,150));const current=await chrome.tabs.get(tabId);if(current.status==="complete"&&current.url===url)break}
 port.postMessage({id,result:{url}});return
 }
 if(!["cancel","models","model","thinking","read","plain","image","fill","send"].includes(action))throw Error("Недопустимый запрос")
 const [r]=await chrome.scripting.executeScript({target:{tabId},func:bridge,args:[action,url,text]})
 port.postMessage({id,result:r.result})
 }catch(e){try{port.postMessage({id,error:e.message})}catch{}}
 })
}
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
 const token=/^https:\/\/gemini\.google\.com\/app#gl-desktop-([0-9a-f-]{36})$/.exec(tab.url||"")?.[1]
 if(token&&!active&&change.status==="complete")attach(tab,0,token)
})
chrome.action.onClicked.addListener(tab=>attach(tab))
chrome.tabs.onRemoved.addListener(id=>{if(active?.tabId===id){active.port.disconnect();active=null}})

