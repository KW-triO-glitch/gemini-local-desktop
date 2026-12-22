const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict")
;(async()=>{
 const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLStudio-")),root=path.join(data,"Example")
 fs.mkdirSync(root)
 fs.writeFileSync(path.join(root,"Player.cs"),"class Player { Team team; }")
 fs.writeFileSync(path.join(root,"Team.cs"),"class Team {}")
 require("child_process").execFileSync("git",["init","-q"],{cwd:root,windowsHide:true})
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc9/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 try{
 const w=await app.firstWindow(),errors=[]
 w.setDefaultTimeout(5000)
 w.on("pageerror",e=>errors.push(String(e)))
 await w.waitForSelector('body[data-ready="yes"]')
 await app.evaluate(({dialog},dir)=>{dialog.showOpenDialog=async()=>({filePaths:[dir]});dialog.showMessageBox=async()=>({response:1})},root)
 await w.click("#open")
 await w.waitForFunction(()=>project&&!busy&&space===root.dir)
 const grants=await w.evaluate(async()=>{
 const old=window.confirm;let count=0
 try{
 window.confirm=()=>{count++;return true}
 const a=new Set(["Team.cs"]),b=new Set(["Player.cs"])
 await approveScopeGL(true,"test",a,false)
 await approveScopeGL(true,"test",a,false)
 const first=count
 await approveScopeGL(true,"test",b,false)
 await createThread()
 await approveScopeGL(true,"test",b,false)
 await approveScopeGL(false,"test",b,false)
 await approveScopeGL(false,"test",b,false)
 return [first,count]
 }finally{window.confirm=old}
 })
 assert.deepEqual(grants,[1,5])
 const blocks=await w.evaluate(async()=>{
 setMode("read")
 const invalid=[desktop.files(space,"write","Player.cs",{old:null,text:""}),desktop.files(space,"mkdir","Dummy"),desktop.command({op:"build",target:"fake.csproj"}),desktop.tool(space,"shell","Write-Output blocked"),desktop.tool(space,"fork","blocked"),desktop.tool(space,"push")]
 return (await Promise.allSettled(invalid)).map(r=>r.reason?.message.includes("Только чтение"))
 })
 assert.deepEqual(blocks,[true,true,true,true,true,true])
 await w.evaluate(()=>{for(const p of files.keys())chosen.add(p);render();setMode("edit")})
 await w.click("#studioOpen")
 const hub=w.locator(".studioGL"),click=t=>hub.getByRole("button",{name:t,exact:true}).click()
 await hub.locator("textarea").fill("Review Team\nCheck Player")
 await click("Добавить задачи")
 await hub.getByText("Review Team").waitFor()
 await click("Связи");await hub.locator("input").fill("Player");await click("Искать")
 await hub.locator(".glRow button").last().click()
 await hub.getByText(/Team.cs.*Team/).waitFor()
 await click("Git");await click("Статус");await hub.getByText(/Код завершения · 0/).waitFor()
 const git=async(name,value)=>{await hub.locator("input").fill(value);await click(name);await hub.getByText(/Код завершения · 0/).waitFor()}
 const local=(...args)=>require("child_process").execFileSync("git",args,{cwd:root,windowsHide:true}).toString().trim()
 local("config","user.name","Test");local("config","user.email","test@example.invalid")
 await git("Подготовить файл","Team.cs");await git("Коммит","Initial")
 local("remote","add","origin","https://github.com/example/test.git")
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0})})
 assert.equal(await w.evaluate(()=>desktop.tool(space,"push")),"Отменено")
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})})
 local("remote","remove","origin")
 const branch=local("branch","--show-current")
 await git("Создать ветку","trial");assert.equal(local("branch","--show-current"),"trial")
 await git("Сменить ветку",branch);assert.equal(local("branch","--show-current"),branch)
 await git("Подготовить файл","Player.cs");await git("Снять отметку","Player.cs")
 assert.equal(local("diff","--cached","--name-only"),"")
 await click("Контрольная точка");await hub.getByText(/Снимок ·/).waitFor()
 fs.writeFileSync(path.join(root,"Team.cs"),"class Team { int age; }")
 await w.evaluate(()=>window.confirm=()=>true)
 await click("Восстановить выбранные файлы")
 await hub.getByText(/Восстановлено файлов/).waitFor()
 assert.equal(fs.readFileSync(path.join(root,"Team.cs"),"utf8"),"class Team {}")
 await click("Терминал");await hub.locator("textarea").fill("Write-Output 'studio-ready'");await click("Выполнить")
 await hub.getByText(/Код завершения · 0/).waitFor()
 assert.match(await hub.locator("pre").textContent(),/studio-ready/)
 await click("Настройки");await hub.locator('input[type=checkbox]').first().check();await hub.locator('input[type=checkbox]').first().uncheck()
 await click("Контекст");await click("Закрыть")
 assert.deepEqual(errors,[]);console.log("Studio OK",data)
 }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

