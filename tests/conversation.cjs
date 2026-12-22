const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict"),net=require("net")
;(async()=>{
 const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLConversation-"))
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc9/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 let socket
 try{
 const w=await app.firstWindow(),errors=[]
 console.log(data)
 w.setDefaultTimeout(12000);w.on("pageerror",e=>errors.push(String(e)))
 await w.waitForSelector('body[data-ready="yes"]')
 const home="https://gemini.google.com/app",chats=new Map(),sent=[]
 let url=home,buf="",dirty=false,lost=false
 socket=net.connect(require("../bridge/pipe.cjs")+"-ui-"+await app.evaluate(({app})=>app.getAppMetrics().find(m=>m.type==="Browser").pid))
 socket.setEncoding("utf8").on("data",chunk=>{
 buf+=chunk
 while(buf.includes("\n")){
 const pos=buf.indexOf("\n"),m=JSON.parse(buf.slice(0,pos));buf=buf.slice(pos+1)
 if(m.action==="switch")url=m.url
 const items=chats.get(url)||[]
 const result={url,version:4,ready:true,count:items.length,answer:items.at(-1),dirty}
 if(m.action==="send"){
 if(url===home)url=home+"/t"+(chats.size+1)
 sent.push([m.text,url]);items.push("Ответ "+m.text+" · $x^2$");chats.set(url,items)
 if(lost){lost=false;socket.write(JSON.stringify({id:m.id,error:"Обрыв после отправки"})+"\n");continue}
 }
 socket.write(JSON.stringify({id:m.id,result})+"\n")
 }
 })
 for(let i=0;i<20;i++){
 if(i===1)await w.click("#createThread")
 if(i>=2)await w.evaluate(async id=>{await saveDraft();showThread(threads.find(t=>t.title==="Вопрос "+id))},i%2)
 await w.fill("#task","Вопрос "+i)
 await w.press("#task","Enter");await w.press("#task","Enter")
 await w.waitForFunction(()=>!busy&&thread.messages.at(-1)?.role==="model")
 assert.equal(sent.length,i+1)
 assert.equal(sent[i][1],home+"/t"+(i%2+1))
 assert((await w.evaluate(()=>thread.messages.at(-1).text)).includes("Ответ Вопрос "+i+" ·"))
 }
 console.log("20 messages, alternating dialogs and double Enter passed")
 await w.waitForSelector(".message math",{state:"attached"})
 await w.locator(".message.model").last().getByText("☆ В закладки").click()
 await w.keyboard.press("Control+f");await w.getByText("☆ Только закладки").click()
 assert.equal(await w.locator(".hitsGL button").count(),1)
 await w.locator(".hitsGL button").click()
 dirty=true
 await w.fill("#task","Блокировка");await w.press("#task","Enter")
 await w.waitForFunction(()=>!busy&&thread.messages.at(-1)?.text?.includes("черновик"))
 assert.equal(sent.length,20)
 dirty=false;lost=true
 await w.fill("#task","Не повторять");await w.press("#task","Enter")
 await w.waitForSelector("#delivery")
 await w.reload();await w.waitForSelector("#delivery")
 await w.fill("#task","Следующий");await w.press("#task","Enter")
 assert.equal(sent.length,21)
 await w.getByText("Завершить ожидание",{exact:true}).click()
 await w.locator(".message.user").last().getByText("Изменить в ветке").click()
 await w.getByText("Создать черновик").click()
 await w.waitForFunction(()=>thread.parent&&thread.mode==="talk")
 assert.equal(sent.length,21)
 await w.evaluate(()=>{
 thread.messages=Array.from({length:1000},(_,i)=>({role:i%2?"model":"user",text:"Пример "+i}))
 paintMessages();optionsGL.theme="light";applyThemeGL()
 })
 assert.equal(await w.locator(".message").count(),60)
 await w.getByText(/Загрузить предыдущие/).click()
 assert.equal(await w.locator(".message").count(),120)
 for(const width of [1024,1366,1920,3440]){
 await w.setViewportSize({width,height:width===1024?768:900})
 assert(await w.evaluate(()=>document.body.scrollWidth<=innerWidth&&$("run").getBoundingClientRect().bottom<=innerHeight))
 }
 assert.deepEqual(errors,[])
 console.log("Math, bookmarks, draft protection, uncertain delivery, branch, 1000 messages and layouts passed")
 }finally{socket?.destroy();await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
