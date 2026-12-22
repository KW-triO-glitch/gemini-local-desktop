const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict")
const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLCheck9-")),dir=path.join(data,"Project")
fs.mkdirSync(dir)
const paths=["School.cs","Water.cs"]
for(const p of paths)fs.writeFileSync(path.join(dir,p),"class "+p.split(".")[0]+" {}")
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc9/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 try{
 const w=await app.firstWindow(),errors=[]
 w.on("pageerror",e=>errors.push(String(e)))
 await w.waitForSelector('body[data-ready="yes"]')
 await app.evaluate(({dialog},dir)=>{dialog.showOpenDialog=async()=>({filePaths:[dir]});dialog.showMessageBox=async()=>({response:0})},dir)
 await w.click("#open");await w.waitForFunction(()=>project&&!busy&&space===root.dir)
 await app.evaluate(({ipcMain})=>{
 ipcMain.removeHandler("connected");ipcMain.handle("connected",()=>true)
 ipcMain.removeHandler("chat")
 let attempts=0
 ipcMain.handle("chat",(_,action)=>{
 if(action!=="read")throw Error("Unexpected action")
 if(++attempts===1)throw Error("Нет ответа Edge")
 return {version:4,ready:true,url:"https://gemini.google.com/app"}
 })
 })
 await w.evaluate(()=>connectGL())
 assert.equal(await w.isVisible("#linkWait"),false)
 const cited=await w.evaluate(async()=>{
 const seen=new Map([["School.cs",new Map([[1,"class School {}"]])]])
 const valid=await citations9({summary:"ok",refs:[{path:"School.cs",line:4,quote:"class School"}]},seen)
 let blocked=false
 try{await citations9({summary:"wrong",refs:[{path:"School.cs",line:1,quote:"class Other"}]},seen)}catch{blocked=true}
 return [valid[0].line,blocked]
 })
 assert.deepEqual(cited,[1,true])
 const index=()=>w.evaluate(paths=>desktop.index(root.dir,paths),paths)
 assert.equal((await index()).reused,0)
 assert.equal((await index()).reused,2)
 fs.writeFileSync(path.join(dir,"Water.cs"),"class River {}")
 assert.equal((await index()).reused,1)
 assert.equal(await w.evaluate(async paths=>(await desktop.lookup(root.dir,"Water",paths)).total,paths),0)
 const r=await w.evaluate(async()=>{
 optionsGL.theme="light";applyThemeGL();setMode("read")
 project.facts=[{title:"Пример",note:"Текст карточки",refs:[],pinned:true,muted:true}];showFacts()
 const refs=await contextFacts(new Set(),"Пример")
 const el=document.querySelector("#knowledge article")
 const css=getComputedStyle(el)
 compare9({path:"example.txt",old:"one\\ntwo",value:"one\\nthree"})
 const n=document.querySelectorAll("#compare9 .old9").length
 document.querySelector("dialog[open]").close()
 const restored=await restore9({mode:{readOnly:true},task:"Восстановленная задача",checkpoint:{selected:["School.cs"],phase:"Ожидание ответа"}})
 return [css.color,css.backgroundColor,n,refs.length,expand9("обучение в школе").includes("school"),restored,$("task").value,thread.mode]
 })
 console.log(r)
 assert.deepEqual(r.slice(2),[1,0,true,true,"Восстановленная задача","read"])
 assert.equal(r[1],"rgb(244, 247, 251)")
 await w.setViewportSize({width:1852,height:932})
 await w.evaluate(()=>openPane("memory"))
 await w.screenshot({path:path.join(data,"memory.png")})
 await w.evaluate(()=>openGL("Git"))
 await w.screenshot({path:path.join(data,"git.png")})
 console.log(data);assert.deepEqual(errors,[])
 }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
