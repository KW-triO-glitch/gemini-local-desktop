const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict")
;(async()=>{
 const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLLong-")),dir=path.join(data,"Project")
 fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,"example.txt"),"test")
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc9/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 try{
 const w=await app.firstWindow()
 await w.waitForSelector('body[data-ready="yes"]')
 await app.evaluate(({dialog},dir)=>{dialog.showOpenDialog=async()=>({filePaths:[dir]})},dir)
 await w.click("#open");await w.waitForFunction(()=>project&&!busy&&space===root.dir)
 for(const repeat of [false,true]){
 const result=await w.evaluate(async repeat=>{
 window.confirm=()=>true;connectGL=async()=>{}
 setMode("read");if(!chosen.size)$("all").click()
 $("limit").value=120;$("deep").checked=false;$("task").value="Изучи пример "+repeat
 let i=0
 ask=async()=>++i===1?{plan:["Изучить файл","Проверить вывод"]}:{list:repeat?"example":String(i)}
 await $("run").onclick()
 const r=project.runs[0]
 return [i,r?.state,r?.events.slice(-2),$("status").textContent]
 },repeat)
 console.log(result)
 assert.equal(result[0],repeat?5:120);assert.equal(result[1],"Пауза")
 }
 }finally{await app.close()}
})()
