const fs=require('node:fs'),path=require('node:path')
module.exports=async(win,app)=>{
 const save=data=>fs.writeFileSync(path.join(process.env.GL_RESULT,"integration.json"),JSON.stringify(data))
 try{
 const timer=setInterval(async()=>{try{fs.writeFileSync(path.join(process.env.GL_RESULT,"progress.txt"),await win.webContents.executeJavaScript('JSON.stringify([$("status").textContent,$("log").textContent.slice(-700),$("autoWrite").checked,thread.mode,dialog.open])'))}catch{}},5000)
 timer.unref()
 const report=await win.webContents.executeJavaScript(`(async()=>{
 window.confirm=()=>true;$("deep").checked=true
 await selectProject()
 $("all").click();$("suite").value="DemoNet.csproj"
 setMode("auto");limits8.baseline=true;$("verify").checked=true
 $("task").value="Исправь сложение"
 await connectGL()
 await $("run").onclick()
 if(!thread.messages.at(-1)?.baseline?.code)throw Error("Expected failing baseline")
 if(!document.querySelector(".runCard")||!thread.messages.at(-1)?.touched?.includes("Calculator.cs"))throw Error("Missing activity summary")
 return {status:$("status").textContent,log:$("log").textContent,file:await read(files.get("Calculator.cs")),test:$("terminal").textContent.slice(-180)}
 })()`)
 save(report)
 }catch(e){save({error:e.stack})}
 app.quit()
}


