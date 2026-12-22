const {ipcMain,dialog,Notification,Tray,Menu,app}=require("electron")
const path=require("path"),fs=require("fs"),{spawn}=require("child_process")
module.exports=function(win,getRoot,canWrite){
 let job,tray,settings={},quitting=false
 const reveal=()=>{win.show();win.restore();win.focus()}
 app.on("before-quit",()=>{quitting=true;stop()})
 function stop(){
 if(job?.pid)spawn(path.join(process.env.SystemRoot,"System32","taskkill.exe"),["/T","/F","/PID",String(job.pid)],{windowsHide:true,stdio:"ignore"})
 }
 win.on("close",e=>{if(!quitting&&settings.background&&tray){e.preventDefault();win.hide()}})
 ipcMain.handle("preferences",(_,v)=>{
 settings=v
 win.webContents.setBackgroundThrottling(!v.background)
 if(v.background&&!tray){
 tray=new Tray(path.join(__dirname,"app.ico"))
 tray.setToolTip("Gemini Local Desktop")
 tray.on("click",reveal)
 tray.setContextMenu(Menu.buildFromTemplate([{label:"Открыть",click:reveal},{label:"Завершить приложение",click:()=>app.quit()}]))
 }else if(!v.background&&tray){tray.destroy();tray=null}
 })
 ipcMain.handle("notice",(_,body)=>{
 if(settings.notify&&!win.isFocused()&&Notification.isSupported()){
 const n=new Notification({title:"Gemini Local Desktop",body:String(body).slice(0,120)})
 n.on("click",reveal);n.show()
 }
 })
 ipcMain.handle("cancelTool",()=>stop())
 ipcMain.handle("tool",async(_,dir,op,arg="")=>{
 if(!dir||dir!==getRoot()||job)throw Error("Проверьте проект и завершите текущую команду")
 const git="C:\\Program Files\\Git\\cmd\\git.exe"
 const args={push:[],branch:["branch","-avv"],changes:["diff","--no-ext-diff","--no-textconv"],staged:["diff","--cached","--no-ext-diff","--no-textconv"],state:["status","--short","--branch"],history:["log","-25","--oneline","--graph","--decorate"],stage:["add","--",arg],unstage:["restore","--staged","--",arg],commit:["commit","-m",arg],fork:["switch","-c",arg],checkout:["switch","--no-guess",arg]}
 if(typeof arg!=="string"||arg.length>8000||arg.includes("\0"))throw Error("Недопустимый ввод")
 if(op!=="shell"&&!Object.hasOwn(args,op))throw Error("Неизвестная операция")
 if(["stage","unstage"].includes(op)&&require("./files.cjs")(dir,"kind",arg)!=="file")throw Error("Укажите файл")
 if(["fork","checkout"].includes(op)&&!/^[a-zA-Z0-9][a-zA-Z0-9_./-]{0,100}$/.test(arg))throw Error("Укажите имя новой ветки")
 const stagedPreview=async()=>(await require("util").promisify(require("child_process").execFile)(git,["--no-pager","diff","--cached","--no-ext-diff","--no-textconv","--stat"],{cwd:dir,windowsHide:true,timeout:10000})).stdout
 if(op==="push"){
 if(!canWrite())throw Error("Только чтение")
 const query=async(...params)=>(await require("util").promisify(require("child_process").execFile)(git,params,{cwd:dir,windowsHide:true,timeout:10000})).stdout.trim()
 const branch=await query("symbolic-ref","--short","HEAD"),head=await query("rev-parse","HEAD")
 const url=await query("remote","get-url","--push","--all","origin")
 if(!/^(https:\/\/github\.com\/|git@github\.com:)[\w.-]+\/[\w.-]+$/.test(url)||!/^[\w][\w./-]*$/.test(branch))throw Error("Требуется одна ветка и один адрес GitHub origin без встроенных ключей")
 const ref="refs/heads/"+branch
 const changes=await query("log","-12","--oneline","origin/"+branch+"..HEAD").catch(()=>query("log","-12","--oneline"))
 const a=await dialog.showMessageBox(win,{type:"warning",buttons:["Отмена","Опубликовать"],defaultId:0,cancelId:0,message:"Отправить историю ветки на GitHub?",detail:dir+"\n"+url+" · "+branch+"\n"+head+"\nДо 12 последних коммитов\n"+changes})
 if(a.response!==1)return "Отменено"
 if(!canWrite()||dir!==getRoot()||head!==await query("rev-parse","HEAD")||branch!==await query("symbolic-ref","--short","HEAD")||url!==await query("remote","get-url","--push","--all","origin"))throw Error("Состояние Git изменилось")
 args.push=["-c","push.followTags=false","push","--no-force","--recurse-submodules=no",url,head+":"+ref]
 }
 if(["stage","unstage","commit","fork","checkout","shell"].includes(op)){
 if(!canWrite())throw Error("Только чтение")
 if(!arg.trim())throw Error("Заполните поле")
 const preview=op==="commit"?await stagedPreview():""
 const answer=await dialog.showMessageBox(win,{type:"warning",buttons:["Отмена","Выполнить"],defaultId:0,cancelId:0,message:op==="shell"?"Запустить PowerShell с вашими правами без песочницы?":op==="commit"?"Создать коммит из ВСЕХ подготовленных изменений?":"Изменить состояние Git?",detail:dir+"\n\n"+(op==="shell"?arg:"git "+args[op].join(" "))+"\n"+preview})
 if(!answer.response)return "Отменено"
 if(op==="commit"&&preview!==await stagedPreview())throw Error("Состав коммита изменился")
 if(!canWrite())throw Error("Только чтение")
 }
 if(job||dir!==getRoot()||fs.realpathSync.native(dir)!==dir)throw Error("Рабочая папка изменилась")
 const shell=op==="shell"
 const cmd=shell?path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe"):git
 const params=shell?["-NoProfile","-NonInteractive","-EncodedCommand",Buffer.from("[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);\n"+arg+"\nif(!$?){exit 1}","utf16le").toString("base64")]:["--no-pager","--literal-pathspecs","--no-optional-locks","-c","core.fsmonitor=false","-c","core.quotePath=false",...args[op]]
 return new Promise(resolve=>{
 job=spawn(cmd,params,{cwd:dir,env:{...process.env,GIT_TERMINAL_PROMPT:"0"},windowsHide:true,stdio:["ignore","pipe","pipe"]})
 const timer=setTimeout(stop,900000)
 let bytes=0,err=""
 for(const stream of [job.stdout,job.stderr])stream.setEncoding("utf8").on("data",s=>{
 if(!win.isDestroyed()&&bytes<500000)win.webContents.send("consoleData",s)
 bytes+=s.length
 })
 job.on("error",e=>err=e.message)
 job.on("close",code=>{clearTimeout(timer);job=null;resolve((bytes>=500000?"Показана часть вывода · ":"")+(err||"Код завершения · "+code))})
 })
 })
}
