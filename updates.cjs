const repo="KW-triO-glitch/gemini-local-desktop"
const web="https://github.com/"+repo+"/releases"
const api="https://api.github.com/repos/"+repo+"/releases?per_page=50"
const version=require("./package.json").version
function parts(v){
 const match=/^(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-rc\.(\d{1,6}))?$/.exec(v)
 return match?[+match[1],+match[2],+match[3],Number(match[4]??Infinity)]:null
}
function compare(a,b){
 const aa=parts(a),bb=parts(b)
 for(let i=0;i<4;i++)if(aa[i]!==bb[i])return aa[i]>bb[i]?1:-1
 return 0
}
function latest(rows,includeRC){
 if(!Array.isArray(rows))throw Error("Некорректный ответ GitHub")
 let result=null
 for(const row of rows){
 if(row.draft||!/^v/.test(row.tag_name))continue
 const v=row.tag_name.slice(1)
 if(!parts(v)||(!includeRC&&(row.prerelease||v.includes("-")))||result&&compare(result.version,v)>=0)continue
 const name="Gemini-Local-Desktop-"+v+"-win-x64.zip"
 const asset=row.assets?.find(a=>a.name===name&&a.state==="uploaded"&&a.browser_download_url===web+"/download/v"+v+"/"+name)
 if(!asset||!/^sha256:[a-f0-9]{64}$/i.test(asset.digest))continue
 result={version:v,newer:compare(v,version)>0,hash:asset.digest.slice(7),size:asset.size,name,url:asset.browser_download_url,notes:String(row.body||"").slice(0,6000)}
 }
 return result
}
async function unpack(archive,hash,base,v){
 const fs=require("fs"),path=require("path")
 if(!parts(v))throw Error("Некорректная версия")
 const folder=await fs.promises.mkdtemp(path.join(base,"Gemini-"+v+"-"))
 const exe=path.join(folder,"release-"+v.replace(/\.0-rc\./,"-rc"),"Gemini Local Desktop.exe")
 await require("util").promisify(require("child_process").execFile)(
 path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe"),
 ["-NoProfile","-NonInteractive","-File",path.join(__dirname,"unpack.ps1")],
 {windowsHide:true,timeout:180000,env:{...process.env,GL_STAGE:folder,GL_ARCHIVE:archive,GL_SHA:hash}})
 if(!(await fs.promises.stat(exe)).isFile())throw Error("Отсутствует приложение")
 return exe
}
function installHandlers(win){
 const {ipcMain,shell,dialog,net}=require("electron")
 const {createHash,randomUUID}=require("crypto"),fs=require("fs"),path=require("path")
 const {pipeline}=require("stream/promises"),{Transform}=require("stream")
 let release,downloading=false
 ipcMain.handle("releases",()=>shell.openExternal(web))
 ipcMain.handle("updates",async(_,rc)=>{
 const res=await net.fetch(api,{credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error(res.status===403||res.status===429?"Лимит GitHub. Повторите позже.":"GitHub · HTTP "+res.status)
 release=latest(await res.json(),!!rc)
 return {current:version,release}
 })
 ipcMain.handle("download",async(_,requested,stage=false)=>{
 const item=release
 if(!item?.newer||item.version!==requested||downloading)throw Error("Проверьте версию ещё раз")
 downloading=true
 let temporary
 try{
 const dest=stage===true?{filePath:path.join(require("electron").app.getPath("downloads"),item.name)}:await dialog.showSaveDialog(win,{defaultPath:item.name,filters:[{name:"ZIP",extensions:["zip"]}]})
 if(dest.canceled)return false
 if(stage!==true&&(!dest.filePath.toLowerCase().endsWith(".zip")||fs.existsSync(dest.filePath)))throw Error("Выберите новое имя с расширением .zip")
 const res=await net.fetch(item.url,{credentials:"omit",signal:AbortSignal.timeout(300000)})
 if(!res.ok||!res.body)throw Error("Не удалось получить архив")
 temporary=path.join(path.dirname(dest.filePath),randomUUID()+".partial")
 const hash=createHash("sha256")
 let size=0
 await pipeline(res.body,new Transform({transform(chunk,_,done){
 size+=chunk.length
 if(size>item.size)return done(Error("Неверный размер архива"))
 hash.update(chunk);done(null,chunk)
 }}),fs.createWriteStream(temporary,{flags:"wx"}))
 if(size!==item.size||hash.digest("hex")!==item.hash.toLowerCase())throw Error("Контрольная сумма не совпадает. Архив отклонён.")
 if(stage===true){
 const exe=await unpack(temporary,item.hash,path.dirname(dest.filePath),item.version)
 shell.showItemInFolder(exe);return exe
 }
 await fs.promises.copyFile(temporary,dest.filePath,fs.constants.COPYFILE_EXCL)
 return true
 }finally{downloading=false;if(temporary)await fs.promises.unlink(temporary).catch(()=>{})}
 })
}
module.exports={unpack,installHandlers,latest,compare,api}
