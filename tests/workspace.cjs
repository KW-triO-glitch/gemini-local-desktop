const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict")
const {compare,latest}=require("../updates.cjs")
const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLWorkspace-")),dir=path.join(data,"Project")
fs.mkdirSync(dir)
fs.writeFileSync(path.join(dir,"Example.cs"),"class Example {}")
const asset=v=>{
 const name="Gemini-Local-Desktop-"+v+"-win-x64.zip"
 return {tag_name:"v"+v,body:"## Notes",assets:[{name,size:3,digest:"sha256:"+require("crypto").createHash("sha256").update("abc").digest("hex"),state:"uploaded",browser_download_url:"https://github.com/KW-triO-glitch/gemini-local-desktop/releases/download/v"+v+"/"+name}]}
}
const rc=asset("1.0.0-rc.11")
assert(compare("1.0.0","1.0.0-rc.11")>0)
assert(compare("1.0.0-rc.11","1.0.0-rc.9")>0)
assert.equal(latest([rc],false),null)
assert.equal(latest([rc,{...asset("2.0.0"),draft:true}],true).version,"1.0.0-rc.11")
const fake=asset("9.0.0");fake.assets[0].browser_download_url="https://invalid.example/test"
assert.equal(latest([fake],true),null)
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc9/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 try{
 const w=await app.firstWindow(),errors=[]
 w.setDefaultTimeout(10000);w.on("pageerror",e=>errors.push(String(e)))
 await w.waitForSelector('body[data-ready="yes"]')
 console.log(data)
 assert(await w.evaluate(()=>{
 const rows=[{path:"a.cs",old:"old\nline\nold2",value:"new\nline\nnew2"},{path:"b.cs",old:null,value:"create"}]
 selectPatch8(rows)
 const boxes=$("patch8").querySelectorAll('input')
 boxes[2].click();boxes[3].click();applyPatch8(rows)
 $("patch8").remove()
 return rows.length===1&&rows[0].value==="new\nline\nold2"&&audit8("Проверь проект")&&!audit8("Проверь и исправь ошибки")
 }))
 assert(await w.evaluate(()=>{
 const tracker=progressGuardGL()
 for(let i=0;i<4;i++){
 const reply={hits:[]}
 tracker.observe({search:"foo"},reply)
 if(!!reply.strategy!==(i>=2)||tracker.stalled!==(i===3))return false
 }
 tracker.reset()
 const card=runCardGL({budget:{step:70,limit:120},actions:["Чтение a"],touched:["a.cs"]})
 return !tracker.stalled&&card.textContent.includes("70 / 120")&&card.textContent.includes("a.cs")&&$("limit").max==="120"
 }))
 if(process.env.GL_CHECK_GITHUB){
 const info=await w.evaluate(()=>desktop.updates(true))
 assert(info.release?.version);console.log("Live GitHub",info.current,info.release.version)
 }
 await app.evaluate(({dialog,net},{dir,rc,data})=>{
 dialog.showOpenDialog=async()=>({filePaths:[dir]})
 let k=0
 dialog.showSaveDialog=async()=>({filePath:data+"/result"+(++k)+".zip"})
 net.fetch=async url=>url.startsWith("https://api.github.com/")?{ok:true,json:async()=>[rc]}:{ok:true,body:new Response(k===1?"abc":"xyz").body}
 },{dir,rc,data})
 await w.click("#updateButton")
 const download=w.locator(".updateBox .go")
 await download.click()
 await w.waitForFunction(()=>!document.querySelector(".updateBox .go").disabled);console.log(await w.innerText(".updateBox p"));assert.match(await w.innerText(".updateBox p"),/Архив проверен/)
 assert.equal(fs.readFileSync(path.join(data,"result1.zip"),"utf8"),"abc")
 await download.click();await w.getByText(/сумма не совпадает/).waitFor()
 assert(!fs.existsSync(path.join(data,"result2.zip")))
 assert(!fs.readdirSync(data).some(n=>n.endsWith(".partial")))
 await w.keyboard.press("Escape")
 await w.click("#open");await w.waitForFunction(()=>project&&!busy&&space===root.dir)
 await w.evaluate(async()=>{
 openPane("work");setMode("auto");window.confirm=()=>true
 $("task").value="Изучи Example";await suggestScope8()
 if(!document.querySelector(".scopeList8 input:checked"))throw Error("scope")
 document.querySelector("dialog[open]").close()
 const original=await read(files.get("Example.cs"))
 await commitRows([{path:"Example.cs",old:original,value:"first"}])
 await commitRows([{path:"Example.cs",old:"first",value:"second"}])
 const packets=await historyOp(s=>s.getAllKeys())
 await undoTask8({packets})
 if(await read(files.get("Example.cs"))!==original)throw Error("rollback · "+$("status").textContent)
 })
 await w.evaluate(async()=>{openPane("work");setMode("auto");$("task").value="Продолжение";await saveDraft()})
 await w.reload();await w.waitForSelector('body[data-ready="yes"]')
 assert.equal(await w.inputValue("#task"),"Продолжение")
 assert.equal(await w.inputValue("#mode"),"read")
 assert.equal(await w.inputValue("#cwd"),dir)
 await w.keyboard.press("Control+p")
 await w.fill(".palette input","example.cs");await w.keyboard.press("Enter")
 await w.waitForSelector("#source[open]");await w.click("#closeSource")
 await w.fill("#task","Покажи @Ex");await w.waitForSelector("#suggest button");await w.press("#task","Enter")
 assert.equal(await w.inputValue("#task"),"Покажи @Example.cs ")
 await w.evaluate(async()=>{thread.inFlight=true;thread.queued=["В очереди"];thread.messages=[{role:"user",text:"Запрос до сбоя"}];await persist()})
 await w.reload();await w.waitForSelector("#recovery");assert.match(await w.inputValue("#task"),/В очереди/)
 assert.equal(await w.evaluate(()=>running),false)
 await w.locator("#recovery button").last().click()
 for(const width of [1060,1380,1920]){
 await w.setViewportSize({width,height:width===1060?690:900})
 assert(await w.evaluate(()=>document.body.scrollWidth<=innerWidth&&$("run").getBoundingClientRect().bottom<=innerHeight))
 }
 assert.deepEqual(errors,[])
 console.log("Updater, checksum failure, restore, commands, mentions, interruption and layout passed")
 }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
