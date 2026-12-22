const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict"),net=require("net")
;(async()=>{
 const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLChat-"))
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc8/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 const errors=[],actions=[]
 let client
 try{
 const w=await app.firstWindow()
 w.setDefaultTimeout(13000)
 console.log(data)
 w.on("pageerror",e=>errors.push(String(e)))
 await w.setViewportSize({width:1400,height:910})
 await w.waitForSelector('body[data-ready="yes"]')
 client=net.connect(require("../bridge/pipe.cjs")+"-ui-"+await app.evaluate(({app})=>app.getAppMetrics().find(m=>m.type==="Browser").pid))
 let link="https://gemini.google.com/app",url=link,count=0,buf="",answer=""
 client.on("error",console.error);client.setEncoding("utf8").on("data",chunk=>{
 buf+=chunk
 while(buf.includes("\n")){
 const index=buf.indexOf("\n"),m=JSON.parse(buf.slice(0,index));buf=buf.slice(index+1)
 actions.push(m.action)
 if(m.action==="switch"){url=m.url;count=0}
 const result={url,answer,count,ready:true,version:4}
 if(m.action==="send"){url=link+"/mock";count++;answer=count===1?"**Сначала проверьте источник воды.**\n\n1. Сверьте уровень воды с высотой клетки.\n2. Проверьте доступность берега.\n3. Уточните, замёрз ли водоём.":"Для проверки границы используйте короткий пример.\n\n~~~csharp\nbool HasWater(float depth) => depth > 0f;\n~~~"}
 client.write(JSON.stringify({id:m.id,result})+"\n")
 }
 })
 await w.fill("#task","привте")
 await w.click("#spelling")
 await w.waitForSelector("#corrections select")
 const options=await w.locator("#corrections option").allTextContents()
 console.log(options);assert(options.includes("привет"))
 await w.selectOption("#corrections select","привет")
 assert.equal(await w.inputValue("#task"),"привет")
 await w.evaluate(async()=>{
 const dt=new DataTransfer(),c=document.createElement("canvas")
 c.width=220;c.height=95
 const ctx=c.getContext("2d");ctx.fillStyle="#182b31";ctx.fillRect(0,0,220,95);ctx.strokeStyle="#95e4cc";ctx.lineWidth=3
 ctx.beginPath();ctx.moveTo(12,65);ctx.lineTo(78,35);ctx.lineTo(135,63);ctx.lineTo(208,19);ctx.stroke()
 dt.items.add(new File([await new Promise(r=>c.toBlob(r))],"chart.png",{type:"image/png"}))
 document.getElementById("task").dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true}))
 })
 await w.waitForSelector("#attachments img")
 await w.getByText("Рис. 1 · Подписать").click();assert((await w.inputValue("#task")).includes("Рис. 1"))
 await w.fill("#task","Как проверить доступность воды в симуляции?")
 await w.press("#task","Enter")
 await w.waitForSelector(".message.user")
 await w.fill("#task","Убрать перед отправкой")
 await w.press("#task","Enter")
 await w.locator(".queueItem").getByText("Убрать",{exact:true}).click()
 await w.fill("#task","Изменить до отправки")
 await w.press("#task","Enter")
 await w.locator(".queueItem").getByText("Изменить",{exact:true}).click()
 assert.equal(await w.inputValue("#task"),"Изменить до отправки")
 await w.fill("#task","Покажи пример на C#.")
 await w.press("#task","Enter")
 await w.waitForSelector(".message.model code")
 assert(actions.includes("image"));assert.equal(actions.filter(s=>s==="send").length,2)
 await w.screenshot({path:path.join(data,"chat.png")})
 await w.click(".thread button:nth-child(2)")
 await w.getByText("Переименовать",{exact:true}).click()
 await w.fill("#renameValue","Вода и симуляция")
 await w.click("#renameSave")
 await w.click("#createThread")
 await w.waitForSelector("#start")
 await w.click("#threads .thread button:first-child")
 await w.waitForSelector(".message.model code")
 await w.reload()
 await w.waitForSelector(".message.model code")
 assert.equal(await w.locator(".message").count(),4)
 assert.deepEqual(errors,[])
 console.log("Chat, queue, spelling, attachment, rename, restoration OK")
 }finally{client?.destroy();await app.close()}
})()
