const fs=require("fs"),path=require("path"),assert=require("assert"),net=require("net")
module.exports=async(win,app)=>{
 const socket=net.connect(require("../bridge/pipe.cjs")+"-test")
 let count=0,line="",reply,received=[]
 const replies=[{read:["Calculator.cs","CalculatorTests.cs","DemoNet.csproj"]},{writes:[{find:"a - b",replace:"a + b"}]},{writes:[],summary:"Исправлено ранее"},{writes:[{filePath:"Calculator.cs",edits:[{oldText:"a - b",newText:"a + b"}]}],summary:"Исправлено"}]
 socket.on("data",chunk=>{
 line+=chunk
 while(line.includes("\n")){
 const i=line.indexOf("\n"),m=JSON.parse(line.slice(0,i));line=line.slice(i+1)
 const result={url:"https://gemini.google.com/app/test",count,answer:reply}
 if(m.action==="send"){received.push(m.text);reply=JSON.stringify(replies[count++])}
 socket.write(JSON.stringify({id:m.id,result})+"\n")
 }
 })
 try{
 const report=await win.webContents.executeJavaScript(`(async()=>{
 window.confirm=()=>true;$("deep").checked=false
 await selectProject();$("all").click();setMode("auto");$("verify").checked=true
 $("task").value="Исправь сложение и добейся успешного прохождения тестов. Не изменяй тесты и конфигурацию проекта."
 const suite=$("suite").value
 await $("run").onclick()
 const run=project.runs[0],file=await read(files.get("Calculator.cs"))
 $("filterTests").value="FullyQualifiedName~GlNonexistent"
 let empty=false
 try{await command("test")}catch(e){empty=e.message.includes("TRX")}
 $("task").value=run.task
 const target=$("suite");target.value=""
 await $("run").onclick()
 const blocked=$("status").textContent.includes("Выберите решение")
 return {suite,run,file,empty,blocked}
 })()`)
 assert.equal(received.length,4)
 assert(received.slice(2).every(t=>t.includes('"applied":false')))
 assert(report.file.includes("a + b")&&report.empty&&report.blocked&&report.run.evidence[2].includes("2 из 2"))
 fs.writeFileSync(path.join(process.env.GL_RESULT,"result.json"),JSON.stringify(report))
 }catch(e){fs.writeFileSync(path.join(process.env.GL_RESULT,"result.json"),JSON.stringify({error:e.stack,received:received.length}))}
 socket.destroy();app.quit()
}

