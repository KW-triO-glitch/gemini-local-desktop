const fs=require("fs"),path=require("path"),cp=require("child_process"),assert=require("assert")
const out=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLEdge-"))
const fixture=path.join(out,"DemoNet")
fs.cpSync(path.resolve(__dirname,"DemoNet"),fixture,{recursive:true})
const {chromium}=require("playwright-core")
const dir=process.env.GL_EXTENSION
;(async()=>{
 const c=await chromium.launchPersistentContext("",{channel:"msedge",headless:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir]})
 try{
 const w=c.serviceWorkers()[0]||await c.waitForEvent("serviceworker",{timeout:8000})
 const chat=await c.newPage()
 await chat.route("**/*",r=>r.fulfill({contentType:"text/html",body:'<div contenteditable="true" class="ql-editor"></div><button class="send-button">Send</button>'}))
 await chat.goto("https://gemini.google.com/app")
 await chat.evaluate(()=>{
 const read={read:["Calculator.cs"]},patch=(find,replace)=>({summary:"Исправление",writes:[{path:"Calculator.cs",edits:[{find,replace}]}]})
 const ref={path:"CalculatorTests.cs",line:4,quote:"InlineData"}
 const batch=find=>[ {read:["Calculator.cs","CalculatorTests.cs"]},
 {done:[{id:1,note:"Проверка операции",refs:[{path:"Calculator.cs",line:3,quote:find}]},{id:2,note:"Проверка ожиданий",refs:[ref]}]},
 patch(find,find==="a - b"?"a * b":"a + b"),{read:["CalculatorTests.cs"]},{review:{accept:true,checked:[1,2],note:"Проверка по примерам",refs:[ref]}}]
 const replies=[{plan:["Код","Тесты"]},...batch("a - b"),...batch("a * b")]
 document.querySelector("button").onclick=()=>{
 document.querySelector(".ql-editor").innerText=""
 const r=document.createElement("model-response")
 r.innerText=JSON.stringify(replies.shift()||{writes:[],summary:"end"})
 document.body.append(r)
 }
 })
 await chat.evaluate(()=>{
 document.querySelector(".ql-editor").onpaste=e=>{
 if(!e.clipboardData.files[0]?.type.startsWith("image/"))return
 e.preventDefault();document.body.append(document.createElement("file-preview"))
 }
 })
 const attached=await w.evaluate(async()=>{
 const tab=(await chrome.tabs.query({url:"https://gemini.google.com/*"}))[0]
 const [value]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:bridge,args:["image",tab.url,"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9l5b0AAAAASUVORK5CYII="]})
 return value.result?.version
 })
 assert.equal(attached,4)
 assert.equal(await chat.locator("file-preview").count(),1)
 await chat.evaluate(()=>document.querySelector("file-preview").remove())
 console.log("Attachment preview confirmed")
 await chat.evaluate(()=>{
 const menu=document.createElement("div")
 menu.innerHTML='<button aria-expanded="false">Helium</button><div role="menu" hidden><button>Auto</button><button>Neon</button><button disabled>Carbon</button><button>Thinking level</button></div>'
 menu.firstChild.onclick=()=>{menu.lastChild.hidden=!menu.lastChild.hidden;menu.firstChild.setAttribute("aria-expanded",String(!menu.lastChild.hidden))}
 menu.lastChild.lastChild.onclick=()=>{
 const sub=document.createElement("div");sub.setAttribute("role","menu")
 sub.innerHTML="<button>Low</button><button>Medium</button><button>High</button>"
 sub.lastChild.onclick=()=>{document.body.dataset.level="High";sub.remove()}
 document.body.append(sub)
 }
 document.body.append(menu)
 })
 const models=await w.evaluate(async()=>{
 const tab=(await chrome.tabs.query({url:"https://gemini.google.com/*"}))[0]
 const [value]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:bridge,args:["models",tab.url,""]})
 return value.result
 })
 assert.deepEqual(models.models,["Auto","Neon"])
 assert(models.thinking)
 await w.evaluate(async()=>{
 const tab=(await chrome.tabs.query({url:"https://gemini.google.com/*"}))[0]
 await chrome.scripting.executeScript({target:{tabId:tab.id},func:bridge,args:["thinking",tab.url,"High"]})
 })
 assert.equal(await chat.evaluate(()=>document.body.dataset.level),"High")
 console.log("Model picker and thinking level OK")
 const p=cp.spawn(require("electron"),[".","--selftest"],{windowsHide:true,env:{...process.env,GL_FIXTURE:fixture,GL_RESULT:out,GL_EDGE:"1"},stdio:"inherit"})
 const done=new Promise(r=>p.once("exit",r))
 const link=path.join(out,"link.txt")
 for(let j=0;j<90&&!fs.existsSync(link);j++)await new Promise(r=>setTimeout(r,150))
 await chat.goto(fs.readFileSync(link,"utf8"))
 console.log("Pairing",out)
 
 const timer=setTimeout(()=>p.kill(),145000)
 await done
 clearTimeout(timer)
 const result=JSON.parse(fs.readFileSync(path.join(out,"integration.json")))
 console.log(result)
 assert(result.file?.includes("a + b")&&result.log.includes("test · код 1")&&result.log.includes("test · код 0"))
 }finally{await c.close()}
})()

