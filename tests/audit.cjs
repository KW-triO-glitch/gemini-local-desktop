const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict")
;(async()=>{
 const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLAudit-")),dir=path.join(data,"Project")
 fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,"example.txt"),"test")
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc8/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 try{
 const w=await app.firstWindow()
 await w.waitForSelector('body[data-ready="yes"]')
 await app.evaluate(({dialog},dir)=>{dialog.showOpenDialog=async()=>({filePaths:[dir]})},dir)
 await w.click("#open");await w.waitForFunction(()=>project&&!busy&&space===root.dir)
 const result=await w.evaluate(async()=>{
 window.confirm=()=>true;connectGL=async()=>{}
 setMode("auto");if(!chosen.size)$("all").click()
 $("task").value="Проверь проект"
 let i=0
 ask=async()=>++i===1?{read:["example.txt"]}:{writes:[{path:"example.txt",content:"wrong"}],summary:"oops"}
 await $("run").onclick()
 return [thread.mode,project.runs[0]?.state,project.runs[0]?.events.slice(-2)]
 })
 console.log(result)
 assert.equal(result[0],"read");assert.equal(fs.readFileSync(path.join(dir,"example.txt"),"utf8"),"test")
 }finally{await app.close()}
})()
