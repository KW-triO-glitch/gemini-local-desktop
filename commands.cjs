const fs=require("node:fs"),path=require("node:path"),{spawn}=require("node:child_process")
let child
function kill(){
 if(child?.pid)spawn(process.env.SystemRoot+"\\System32\\taskkill.exe",["/T","/F","/PID",String(child.pid)],{windowsHide:true,stdio:"ignore"})
}
module.exports={kill,run(root,{op,target="",filter=""}){return new Promise((send,reject)=>{if(child)throw Error("Занято"); const commands={
 status:"& $env:GL_GIT --no-optional-locks -c core.fsmonitor=false status --short --branch",
 diff:"& $env:GL_GIT --no-optional-locks -c core.fsmonitor=false diff --no-ext-diff --stat HEAD",
 log:"& $env:GL_GIT --no-optional-locks log -8 --oneline",
 sdk:"& $env:GL_NET --version",
 build:"& $env:GL_NET build $env:GL_TARGET -c Release --nologo",
 test:"$a=@('test',$env:GL_TARGET,'-c','Release','--nologo','--logger','trx','--results-directory',$env:GL_RESULTS); if($env:GL_FILTER){$a+=@('--filter',$env:GL_FILTER)}; & $env:GL_NET @a"
 }
 if(!Object.hasOwn(commands,op))throw Error("Команда запрещена")
 if(["test","build"].includes(op)){
 if(!/^[\p{L}\p{N}_ .\-/]+\.(csproj|slnx?|fsproj)$/iu.test(target)||target.split("/").some(n=>!n||n.startsWith(".")||n.startsWith("-")))throw Error("Выберите .slnx, .sln или .csproj")
 const rel=path.relative(root,fs.realpathSync.native(path.resolve(root,target)))
 if(rel.startsWith("..")||path.isAbsolute(rel))throw Error("Вне проекта")
 }
 const script="[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);$ErrorActionPreference='Stop';"+commands[op]+";exit $LASTEXITCODE"
 const reports=op==="test"?fs.mkdtempSync(path.join(require("os").tmpdir(),"GL-tests-")):"";const env={...process.env,GL_RESULTS:reports,GL_TARGET:target,GL_FILTER:filter,GL_GIT:"C:\\Program Files\\Git\\cmd\\git.exe",GL_NET:"C:\\Program Files\\dotnet\\dotnet.exe",GIT_TERMINAL_PROMPT:"0",DOTNET_CLI_TELEMETRY_OPTOUT:"1"}
 child=spawn(process.env.SystemRoot+"\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",["-NoProfile","-NonInteractive","-EncodedCommand",Buffer.from(script,"utf16le").toString("base64")],{cwd:root,windowsHide:true,env,stdio:["ignore","pipe","pipe"]})
 let output="",error=""
 const timer=setTimeout(()=>{error="Превышено 15 минут";kill()},900000)
 for(const stream of [child.stdout,child.stderr])stream.setEncoding("utf8").on("data",s=>output=(output+s).slice(-24000))
 child.on("error",e=>error=e.message)
 child.on("close",code=>{clearTimeout(timer);child=null;let stats
 if(reports)try{
 stats={passed:0,failed:0,total:0,reports:0}
 for(const name of fs.readdirSync(reports).filter(x=>x.endsWith(".trx"))){
 const file=path.join(reports,name)
 const fd=fs.openSync(file,"r")
 let tail
 try{
 const size=fs.fstatSync(fd).size,buf=Buffer.alloc(Math.min(1048576,size))
 fs.readSync(fd,buf,0,buf.length,size-buf.length)
 tail=buf.toString()
 }finally{fs.closeSync(fd)}
 const tag=tail.match(/<Counters\s[^>]+>/)?.[0]
 if(!tag)throw Error("Не найден итог TRX")
 for(const key of ["passed","failed","total"]){
 const count=Number(tag.match(new RegExp(' '+key+'="([0-9]+)"'))?.[1])
 if(!Number.isSafeInteger(count))throw Error("Некорректный счётчик TRX")
 stats[key]+=count
 }
 stats.reports++
 }
 if(code===0&&(!stats.passed||stats.failed))error="Нет подтверждения успешных тестов в TRX. Проверьте проект и фильтр в Терминале."
 }catch(e){if(code===0)error=e.message}
 send({code,output,error,stats,reports})})
})}}


