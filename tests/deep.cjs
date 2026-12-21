const fs=require("fs"),path=require("path"),net=require("net")
module.exports=async(win,app)=>{
 const socket=net.connect(require("../bridge/pipe.cjs")+"-test")
 let pending=""
 socket.setEncoding("utf8").on("data",chunk=>{
 pending+=chunk
 while(pending.includes("\n")){
 const i=pending.indexOf("\n"),m=JSON.parse(pending.slice(0,i));pending=pending.slice(i+1)
 socket.write(JSON.stringify({id:m.id,result:{ready:true,version:4,count:0,url:"https://gemini.google.com/app"}})+"\n")
 }
 })
 const run=s=>win.webContents.executeJavaScript(s)
 const save=x=>fs.writeFileSync(path.join(process.env.GL_RESULT,"result.json"),JSON.stringify(x))
 try{
 const report=await run(`(async()=>{
 window.confirm=()=>true
 await selectProject();$("deep").checked=true;$("all").click();$("readOnly").checked=true;$("task").value="Проверка калькулятора"
 const before=await read(files.get("Calculator.cs"))
 const ref={path:"Calculator.cs",line:3,quote:"a - b"}
 const test={path:"CalculatorTests.cs",line:4,quote:"InlineData"}
 const planned={plan:["Проверка калькулятора","Исследовать тесты"]}
 const readRequest={read:[ref.path,test.path]}
 const evidence={done:[{id:1,note:"Обнаружено вычитание",refs:[ref]},{id:2,note:"Тесты на сложение",refs:[test]}]}
 const candidate={writes:[],summary:"# Отчёт\\n\\n| x | y |\\n|---|---|\\n|1|2|\\n\\nCalculator.cs:3\\n\\n<script>alert(1)</script>\\n\\n"+"длинный отчёт ".repeat(2000)+"КОНЕЦ"}
 const review={review:{accept:true,checked:[1,2],note:"Ссылки проверены повторно",refs:[test]}}
 $("filter").value=" Tests | отсутствует "
 if(matchesPath(ref.path,pathTerms())||!matchesPath(test.path,pathTerms()))throw Error("filter mismatch")
 $("filter").value=""
 const probe=newFlow(),scope=new Set([ref.path])
 probe.scope=await digest(JSON.stringify([...scope]))
 await recordReads(probe,[{path:ref.path,start:1,end:1,content:before.split("\\n")[0]}])
 probe.candidate={summary:"draft",writes:[]};probe.reviewed=[...probe.ranges]
 await restoreFlow(probe,scope,true)
 if(!probe.candidate||probe.reviewed.length)throw Error("lost checkpoint")
 const stale=structuredClone(probe);stale.ranges[0].hash="changed"
 await restoreFlow(stale,scope,true)
 if(stale.candidate)throw Error("stale draft")
 await restoreFlow(probe,new Set(),true)
 if(probe.candidate)throw Error("scope changed")
 const originalRead=read
 try{
 activeRun={flow:newFlow(),events:[]}
 read=async()=>("X".repeat(500)+"\\n").repeat(200)
 const first=(await inspect({read:[ref.path]},scope)).data[0]
 if(!first.end||first.end>=120||first.content.length>30000)throw Error("read limit")
 const second=(await inspect({read:[{path:ref.path,start:first.end+1}]},scope)).data[0]
 if(second.start!==first.end+1||second.end<second.start)throw Error("read continuation")
 }finally{read=originalRead;activeRun=null;snapshots.clear()}
 const contract={required:coverage("@symbol Add\\n@read Calculator.cs:1-5",scope),ranges:[{path:ref.path,start:1,end:2},{path:ref.path,start:4,end:5}]}
 let blockedDraft=false
 try{checkCoverage(contract,"premature")}catch(e){blockedDraft=e.message.includes("Add")}
 if(!blockedDraft)throw Error("missing symbol not enforced")
 if(missingActions(contract).length!==2)throw Error("coverage gap")
 contract.symbols=["Add"];blockedDraft=false
 try{checkCoverage(contract,"premature")}catch(e){blockedDraft=e.message.includes("Calculator.cs")}
 if(!blockedDraft)throw Error("missing lines not enforced")
 contract.ranges.push({path:ref.path,start:3,end:3})
 checkCoverage(contract,"complete")
 if(missingActions(contract).length)throw Error("merged coverage")
 let refused=false
 try{coverage("@read hidden.cs:1",scope)}catch{refused=true}
 if(!refused)throw Error("invalid path accepted")
 await inspectChanges([{path:"Calculator.cs",value:before}])
 for(const row of [{path:"a.cs",value:"class X {"},{path:"a.json",old:null,value:"{"},{path:"a.txt",value:"<<<<<"+"<< HEAD"}]){
 let caught=false
 try{await inspectChanges([row])}catch{caught=true}
 if(!caught)throw Error("bad candidate "+row.path)
 }
 const packet=newFlow()
 packet.pending=[{path:ref.path,before:"old",hash:await digest(before)}]
 await recoverPacket(packet,scope)
 if(packet.pending||packet.written[0]!==ref.path)throw Error("recovery")
 packet.pending=[{path:ref.path,before:"old",hash:"other"}]
 let conflict=false
 try{await recoverPacket(packet,scope)}catch{conflict=true}
 if(!conflict)throw Error("conflict")
 const unit={plan:[{note:"done"},{},{},{},{}]}
 if(workGroup(unit).current.join()!=="2,3")throw Error("group")
 unit.plan[1].note="done";unit.plan[2].note="done"
 if(workGroup(unit).current.join()!=="4,5")throw Error("group transition")
 const series=newFlow()
 await advance(series,{plan:["first","second","third","fourth"]},scope,true)
 let future=false
 try{await advance(series,{done:[{id:4}]},scope,true)}catch(e){future=e.message.includes("текущие пункты")}
 if(!future)throw Error("future group accepted")
 const prompts=[]
 const queue=[planned,{writes:[],summary:"рано"},{symbol:"Add"},readRequest,{writes:[],summary:"рано"},evidence]
 ask=async p=>{prompts.push(p);return queue.shift()||{writes:[]}}
 $("limit").value=6
 await $("run").onclick()
 const interrupted=project.runs[0].state==="Пауза"&&project.runs[0].paused===true
 await selectProject(root.dir)
 const resume=Array.from($("runs").querySelectorAll("button")).find(b=>b.textContent==="Продолжить")
 if(!resume)throw Error("No checkpoint "+$("status").textContent)
 resume.click()
 queue.push(candidate,review,readRequest,{review:{accept:false,note:"Не описано ограничение",reopen:[2]}},readRequest,evidence,{writes:[],summary:candidate.summary.split("\\n")},readRequest,review)
 await $("run").onclick()
 const r=project.runs[0]
 const facts=await contextFacts(chosen,"Проверка калькулятора")
 if(!r.summary.includes("Журнал чтения Desktop")||!r.summary.includes("Calculator.cs · 1–"))throw Error("ledger")
 const pinned=project.facts[0]
 pinned.pinned=true
 if(!(await contextFacts(chosen,"unrelated")).length)throw Error("pin")
 if((await contextFacts(new Set(),"unrelated")).length)throw Error("scope leak")
 const hash=pinned.refs[0].hash;pinned.refs[0].hash="stale"
 if((await contextFacts(chosen,"unrelated")).length)throw Error("stale pin")
 pinned.refs[0].hash=hash
 if(!compactState(r.flow,5).evidence.length)throw Error("missing context")
 const savedRead=read
 try{
 read=async h=>h?.rel===ref.path?"Hydrate":""
 const virtual=new Set(Array.from({length:40},(_,i)=>"module/"+i+".txt").concat(ref.path))
 const map=await projectMap(virtual,"Hydrate")
 if(map.ranked[0]!==ref.path||map.ranked.length!==virtual.size)throw Error("ranking")
 }finally{read=savedRead}
 const results={interrupted,state:r.state,events:r.events.slice(-14),facts:facts.length,length:r.summary?.length,table:!!$("answer").querySelector("table"),noScript:!$("answer").querySelector("script"),unchanged:before===await read(files.get("Calculator.cs")),linked:!!$("answer").querySelector("button"),resume:prompts[6]?.includes("Обнаружено вычитание"),symbols:prompts.some(p=>p.includes('"kind":"Method"'))}
 await selectProject(root.dir)
 results.persisted=project.runs[0].summary?.includes("КОНЕЦ")
 $("task").value="Проверка паузы и продолжения"
 $("readOnly").checked=true;$("separateReview").checked=true
 queue.push(planned,readRequest,evidence,{writes:[],summary:"Контроль переноса"})
 await $("run").onclick()
 const paused=project.runs[0]
 if(!paused.paused||!paused.flow.candidate||$("resumeNow").hidden)throw Error("pause failed "+paused.state)
 $("resumeNow").click()
 const start=prompts.length
 queue.push(readRequest,review)
 await $("run").onclick()
 if(!prompts[start]?.includes("Контроль переноса")||!project.runs[0].flow.finished)throw Error("handover failed "+project.runs[0].state)
 if(!fitPrompt("prefix",{facts:["x".repeat(96000)],paths:[],task:"safe"}).includes("safe"))throw Error("budget")
 const totalRuns=project.runs.length
 await $("newTask").onclick()
 if($("task").value||project.runs.length!==totalRuns||!$("readOnly").checked||!$("journey").hidden)throw Error("new task")
 return results
 })()`)
 save(report)
 }catch(e){save({error:e.stack})}
 socket.destroy();app.quit()
}

