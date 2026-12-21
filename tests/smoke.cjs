const fs=require('node:fs'),path=require('node:path')
module.exports=async(win,app)=>{
 const js=s=>win.webContents.executeJavaScript(s)
 const save=(file,data)=>fs.writeFileSync(path.join(process.env.GL_RESULT,file),data)
 try{
 await new Promise(r=>setTimeout(r,600));save('screen.png',(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG())
 const report=await js(`(async()=>{
 window.confirm=()=>true
 await selectProject()
 setMode("edit")
 const initial=await read(files.get("Calculator.cs"))
 $("all").click()
 $("suite").value="DemoNet.csproj"
 $("memo").value="context";await remember()
 const old=await command("test")
 snapshots.set("Calculator.cs",initial)
 const rows=await makeRows([{path:"Calculator.cs",edits:[{find:"a - b",replace:"a + b"}]},{path:"docs/new.md",content:"test"}],chosen)
 await commitRows(rows)
 const build=await command("build"),test=await command("test")
 await $("undo").onclick()
 const back=await read(files.get("Calculator.cs"))
 await selectProject(root.dir)
 return {old:old.code,build:build.code,test:test.code,restored:back===initial&&!files.has("docs/new.md"),memory:$("memo").value,files:chosen.size,events:$("status").textContent}
 })()`)
 save("result.json",JSON.stringify(report))
 }catch(e){save("result.json",JSON.stringify({error:e.stack}))}
 app.quit()
}

