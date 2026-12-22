const {app,BrowserWindow,dialog,ipcMain,shell}=require("electron")
const fs=require("node:fs"),path=require("node:path"),net=require("node:net"),commands=require("./commands.cjs")
const testing=!app.isPackaged&&process.argv.includes("--selftest")
if(testing)app.setPath("userData",fs.mkdtempSync(path.join(app.getPath("temp"),"GL-test-")))
if(!app.requestSingleInstanceLock())app.quit()
let writable=false
let win,root,socket,server,seq=0,pending,stalledRead=null
const history=path.join(app.getPath("userData"),"folders.json")
function folders(){try{return JSON.parse(fs.readFileSync(history,"utf8"))}catch{return []}}
function activate(dir){
 const resolved=fs.realpathSync.native(dir)
 if(!fs.statSync(resolved).isDirectory()||resolved===path.parse(resolved).root||[path.relative(resolved,__dirname),path.relative(__dirname,resolved)].some(x=>!path.isAbsolute(x)&&!x.startsWith("..")))throw Error("Выберите отдельную папку проекта")
 symbols.clear();writable=false;root=resolved
 fs.writeFileSync(history,JSON.stringify([root,...folders().filter(x=>x!==root)].slice(0,30)))
 return root
}
ipcMain.handle("choose",async(_,dir)=>{
 if(dir){if(!folders().includes(dir))throw Error("Выберите папку");return activate(dir)}
 if(testing)return activate(process.env.GL_FIXTURE)
 const r=await dialog.showOpenDialog(win,{properties:["openDirectory"]})
 return r.canceled?null:activate(r.filePaths[0])
})
ipcMain.handle("recent",folders)
ipcMain.handle("access",(_,dir,write)=>{
 writable=!!root&&dir===root&&write===true&&!(testing&&process.env.GL_LIVE_READ)
 return writable
})
ipcMain.handle("branchMarker",async(_,dir)=>{
 if(!root||dir!==root)throw Error("Проект сменился")
 if(!fs.existsSync(path.join(dir,".git")))return ""
 const git=path.join(process.env.ProgramFiles,"Git","cmd","git.exe")
 if(!fs.existsSync(git))return ""
 const run=async args=>(await require("util").promisify(require("child_process").execFile)(git,["-C",dir,...args],{windowsHide:true,timeout:5000})).stdout.trim()
 const name=await run(["symbolic-ref","-q","HEAD"]).catch(()=>run(["rev-parse","--verify","HEAD"]))
 return require("crypto").createHash("sha256").update(name).digest("hex")
})
ipcMain.handle("files",(_,dir,...args)=>{if(!writable&&!["kind","list","read"].includes(args[0]))throw Error("Только чтение");if(dir!==root)throw Error("Проект сменился");return require("./files.cjs")(root,...args)})
ipcMain.handle("command",(_,data)=>{if(!writable&&!["status","diff","log","sdk"].includes(data.op))throw Error("Только чтение");if(!root)throw Error("Откройте проект");return commands.run(root,data)})
ipcMain.handle("stop",()=>{commands.kill();symbols.clear()})
let pairing="",launched=0
ipcMain.handle("setupState",async()=>{
 const base=process.env.ProgramFiles||"C:\\Program Files"
 const edge=[base,process.env["ProgramFiles(x86)"],process.env.LOCALAPPDATA].some(p=>p&&fs.existsSync(path.join(p,"Microsoft","Edge","Application","msedge.exe")))
 const runtime=fs.existsSync(path.join(base,"nodejs","node.exe"))
 let bridge=false
 try{
 const {stdout}=await require("util").promisify(require("child_process").execFile)(path.join(process.env.SystemRoot,"System32","reg.exe"),["query","HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\local.gemini.desktop","/ve"],{windowsHide:true,timeout:4000})
 const file=stdout.match(/REG_SZ\s+([^\r\n]+)/)?.[1]?.trim()
 if(file)bridge=fs.existsSync(JSON.parse(fs.readFileSync(file,"utf8")).path)
 }catch{}
 return {edge,runtime,bridge,connected:!!socket&&!pairing}
})
ipcMain.handle("edge",async(_,auto=false)=>{
 if(typeof auto==="string"&&/^https:\/\/gemini\.google\.com\/app\/[\w-]+$/.test(auto))return shell.openExternal("microsoft-edge:"+auto)
 if(!auto)return shell.openExternal("microsoft-edge:https://gemini.google.com/app")
 if(socket&&pairing&&Date.now()-launched>18000){socket.destroy();socket=null}
 if(socket||Date.now()-launched<18000)return
 pairing=require("crypto").randomUUID()
 launched=Date.now()
 const url="https://gemini.google.com/app#gl-desktop-"+pairing
 if(testing&&process.env.GL_EDGE&&!process.env.GL_LIVE_READ)return fs.writeFileSync(path.join(process.env.GL_RESULT,"link.txt"),url)
 await shell.openExternal("microsoft-edge:"+url)
})
ipcMain.handle("connected",()=>!!socket&&!pairing)
ipcMain.handle("chat",(_,action,url,text)=>new Promise((resolve,reject)=>{
 if(!socket||pairing||pending)throw Error("В Edge нажмите значок Gemini Local в нужной вкладке")
 const id=++seq,timer=setTimeout(()=>{pending=null;
 if(action==="read"){
 if(stalledRead===socket){socket.destroy();socket=null;stalledRead=null}
 else stalledRead=socket
 }
 reject(Error("Нет ответа Edge"))},15000)
 pending={id,finish:r=>{clearTimeout(timer);pending=null;stalledRead=null;r.error?reject(Error(r.error)):resolve(r.result)}}
 socket.write(JSON.stringify({id,action,url,text})+"\n")
}))
function listen(){
 server=net.createServer(s=>{
 if(socket)return s.destroy()
 socket=s;let data=""
 s.setEncoding("utf8").on("data",chunk=>{
 if(socket!==s)return
 data+=chunk
 if(data.length>2000000)return s.destroy()
 while(data.includes("\n")){
 const i=data.indexOf("\n")
 try{const r=JSON.parse(data.slice(0,i));if(Object.hasOwn(r,"pair")){if(r.pair&&r.pair!==pairing){s.destroy();return}if(pairing){pairing="";launched=0;win?.focus()}}else if(pending&&r.id===pending.id)pending.finish(r)}catch{s.destroy()}
 data=data.slice(i+1)
 }
 }).on("error",()=>{}).on("close",()=>{if(socket!==s)return;socket=null;pending?.finish({error:"Связь с Edge закрыта"})})
 })
 server.on("error",e=>dialog.showErrorBox("Связь Edge",e.message))
 server.listen(require("./bridge/pipe.cjs")+(process.argv.includes("--isolated-ui-test")?"-ui-"+process.pid:testing&&!process.env.GL_EDGE?"-test":""))
}
app.on("second-instance",()=>{win?.show();win?.restore();win?.focus()})
app.whenReady().then(async()=>{
 listen()
 win=new BrowserWindow({width:1420,height:940,minWidth:960,minHeight:640,show:!testing,icon:path.join(__dirname,"app.ico"),autoHideMenuBar:true,backgroundColor:"#10141c",webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,sandbox:true,nodeIntegration:false}})
 require("./studio.cjs")(win,()=>root,()=>writable)
 require("./updates.cjs").installHandlers(win)
 const web=win.webContents
 web.on("did-start-loading",()=>{writable=false})
 const langs=web.session.availableSpellCheckerLanguages.filter(l=>["ru","ru-RU","en-US"].includes(l))
 if(langs.length)web.session.setSpellCheckerLanguages(langs)
 web.on("context-menu",(_,p)=>{
 const items=[]
 if(p.misspelledWord){
 for(const word of p.dictionarySuggestions.slice(0,6))items.push({label:word,click:()=>web.replaceMisspelling(word)})
 items.push({label:"Добавить в словарь",click:()=>web.session.addWordToSpellCheckerDictionary(p.misspelledWord)},{type:"separator"})
 }
 for(const [role,label] of [["undo","Отменить"],["redo","Повторить"],["cut","Вырезать"],["copy","Копировать"],["paste","Вставить"],["selectAll","Выделить всё"]]){
 if(p.isEditable||role==="copy"||role==="selectAll")items.push({role,label})
 }
 require("electron").Menu.buildFromTemplate(items).popup({window:win})
 })
 win.webContents.setWindowOpenHandler(()=>({action:"deny"}))
 win.webContents.on("will-navigate",e=>e.preventDefault())
 await win.loadFile("ui/panel.html")
 if(testing)require(process.env.GL_LIVE_READ&&process.env.GL_EDGE?"./tests/live-read.cjs":process.env.GL_DEEP?"./tests/deep.cjs":process.env.GL_REGRESSION?"./tests/regression.cjs":process.env.GL_METRICS?"./tests/index.cjs":process.env.GL_EDGE?"./tests/integration.cjs":"./tests/smoke.cjs")(win,app)
})
app.on("window-all-closed",()=>app.quit())
app.on("before-quit",()=>{symbols.clear();commands.kill();socket?.destroy();server?.close()})





const symbols=require("./symbols.cjs")
let spellWorker,spellId=0
ipcMain.handle("spell",async(_,words)=>{
 if(!Array.isArray(words)||words.length>100||words.some(w=>typeof w!=="string"||!/^[а-яё]{2,36}$/iu.test(w)))return []
 if(!spellWorker){
 spellWorker=new (require("worker_threads").Worker)(path.join(__dirname,"spell.cjs"))
 spellWorker.on("error",()=>{spellWorker=null})
 spellWorker.unref()
 }
 const worker=spellWorker,id=++spellId
 return new Promise(resolve=>{
 const timer=setTimeout(()=>finish([]),10000)
 function finish(x){clearTimeout(timer);worker.off("message",receive);resolve(x)}
 function receive(data){if(data.id===id)finish(data.results)}
 worker.on("message",receive)
 worker.postMessage({id,words})
 })
})
ipcMain.handle("syntax",async(_,dir,source)=>{
 if(!root||dir!==root||typeof source!=="string"||source.length>8388608)throw Error("Некорректный запрос проверки C#")
 const child=require("node:child_process").spawn(path.join(__dirname,"roslyn","Index.exe"),[],{cwd:__dirname,windowsHide:true,stdio:["pipe","pipe","ignore"]})
 let response=""
 child.stdout.setEncoding("utf8").on("data",chunk=>response+=chunk)
 child.stdin.on("error",()=>{})
 const timer=setTimeout(()=>child.kill(),20000)
 try{
 const done=require("node:events").once(child,"close")
 child.stdin.end(JSON.stringify({path:"candidate.cs",source,validate:true})+"\n")
 const [code]=await done
 if(code!==0||!response.trim())throw Error("Roslyn не завершил проверку")
 return JSON.parse(response)
 }finally{clearTimeout(timer)}
})
ipcMain.handle("index",(_,dir,paths)=>{if(!root||dir!==root)throw Error("Откройте проект");return symbols.build(root,paths)})
ipcMain.handle("lookup",(_,dir,...args)=>{if(!root||dir!==root)throw Error("Проект изменился");return symbols.query(root,...args)})
ipcMain.handle("export",async(_,text)=>{
 const result=await dialog.showSaveDialog(win,{title:"Сохранить отчёт",defaultPath:path.join(app.getPath("documents"),"Gemini-report.md"),filters:[{name:"Markdown",extensions:["md"]}]})
 if(result.canceled)return
 if(!result.filePath.toLowerCase().endsWith(".md"))throw Error("Выберите .md")
 const parent=fs.realpathSync.native(path.dirname(result.filePath))
 const rel=root&&path.relative(root,parent)
 if(root&&!path.isAbsolute(rel)&&!rel.startsWith(".."+path.sep)&&rel!=="..")throw Error("Экспортируйте за пределы проекта")
 await fs.promises.writeFile(result.filePath,text,{flag:"wx",encoding:"utf8"})
 return result.filePath
})


