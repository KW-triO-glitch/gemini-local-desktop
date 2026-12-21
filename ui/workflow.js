const instructions=`
Рабочий процесс Desktop. Каждый ответ — один JSON без комментариев. Порядок обязателен, даже если исходная задача просит сразу итог.
1. Первым ответом составь {"plan":["задача 1","задача 2"]}, 2–12 проверяемых пунктов по всем требованиям. Не включай составление отчёта, оно выполняется отдельно.
2. Исследователь. Запрашивай list, search, read, symbol. Читай реализацию, документацию и тесты. Подтверди исследованные пункты одним или несколькими ответами {"done":[{"id":1,"note":"конкретный вывод","refs":[{"path":"относительный путь","line":42,"quote":"точная часть строки без номера"}]}]}. Цитаты минимум 4 символа только из прочитанных через read строк. id начинается с 1. Не выдумывай ссылки.
3. Разработчик или аналитик. Только после всех done предложи {"writes":[],"summary":"полный отчёт Markdown"} либо пакет правок с summary. Вместо строки summary можно вернуть массив строк Markdown, каждая строка отдельным элементом JSON. Для длинного отчёта можно предварительно передавать {"section":"часть Markdown"} несколько раз. Ссылайся на path:line. Разделяй подтверждённое, риски и предложения.
4. Проверяющий. После получения черновика заново запроси read, ищи опровержения и требования в документации. Проверь каждый пункт исходного задания, заявленные дефекты, побочные эффекты, тесты. Затем {"review":{"accept":true,"checked":[1,2],"note":"почему выводы корректны и какие ограничения","refs":[{"path":"...","line":1,"quote":"..."}]}}. Если что-то пропущено или не подтверждено, accept:false, note с причинами и reopen:[id] для повторного исследования. Не считай повторное утверждение доказательством. Принятый черновик применит приложение. До черновика выполни все действия progress.missing по одному за шаг. Обязательные источники required.sources изучай через read. Для required.sections используй заголовки ## Раздел N. Каждую обнаруженную ошибку обозначай BUG-01, BUG-02 и т.д. Для каждого такого ID добавляй в review массив findings объектов {"id":"BUG-01","category":"defect","counter":"какое опровержение проверено","refs":[...]}. Для defect нужны цитаты кода и при наличии docs требования. Варианты category: risk, proposal, defect. Если классификация ошибочна, отклони черновик.`
let resumeRun=null,indexStamp="",lastReport=""
const roles={plan:"Планирование",research:"Исследователь",draft:"Разработчик",review:"Проверяющий"}
function phase(f){return !f.plan.length?"plan":f.candidate?"review":f.plan.some(p=>!p.note)?"research":"draft"}
function newFlow(){return {plan:[],sections:[],ranges:[],reviewed:[],written:[],checks:[],step:0}}
function progress(f){
 $("progress").hidden=!f
 if(!f)return
 const done=f.plan.filter(p=>p.note).length
 $("phase").textContent=(f.finished?"Завершено":roadmap(f).role)+"  ·  "+done+" / "+f.plan.length+"  ·  шаг "+f.step
 $("meter").max=f.plan.length||1;$("meter").value=done
 $("steps").replaceChildren()
 const stats=document.createElement("small");stats.textContent=readStats(f)+(f.plan.length>(f.groupSize||3)&&phase(f)==="research"?" · текущие пункты "+workGroup(f).current.join(", "):"");$("steps").append(stats)
 for(const p of f.plan){
 const el=document.createElement("li");if(!p.note&&p===f.plan.find(x=>!x.note))el.className="current";el.textContent=(p.note?"✓ ":"○ ")+p.title
 if(p.note){el.append(document.createElement("br"),document.createTextNode(p.note+" "));for(const ref of p.refs)el.append(jumpLink(ref.path,ref.line))}
 $("steps").append(el)
 }
}
async function digest(text){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("")
}
async function recordReads(f,data){
 for(const r of data){
 const row={path:r.path,start:r.start,end:r.end,hash:await digest(r.content)}
 f.ranges.push(row)
 if(f.candidate)f.reviewed.push(row)
 }
}
async function validateRef(ref,ranges,paths){
 const {path,line,quote}=ref
 check(paths.has(path)&&Number.isSafeInteger(line)&&line>0&&typeof quote==="string"&&quote.trim().length>=4&&quote.length<=600,"Нужна точная ссылка path, line, quote из разрешённого файла")
 const range=ranges.findLast(x=>x.path===path&&x.start<=line&&x.end>=line)
 check(range,"Сначала прочти через read "+path+":"+line+" на текущем этапе")
 const lines=(await read(files.get(path))).split("\n")
 check(await digest(lines.slice(range.start-1,range.end).join("\n"))===range.hash,"Файл изменился. Перечитай "+path)
 if(!lines[line-1]?.includes(quote)){
 const hits=[];for(let n=range.start;n<=range.end;n++)if(lines[n-1]?.includes(quote))hits.push(n)
 throw Error("Цитата не найдена в "+path+":"+line+(hits.length===1?". Проверь строку "+hits[0]+" и повтори со сверенной ссылкой.":". Строка из прочитанного диапазона: "+lines[line-1]?.slice(0,320)))
 }
 return {path,line,quote,hash:range.hash,start:range.start,end:range.end}
}
async function refsFor(row,ranges,paths){
 check(Array.isArray(row.refs)&&row.refs.length&&row.refs.length<=8,"Нужны 1–8 ссылок refs")
 return Promise.all(row.refs.map(r=>validateRef(r,ranges,paths)))
}
function roadmap(f){
 return {stage:phase(f),role:phase(f)==="draft"&&f.readOnly?"Аналитик":roles[phase(f)],plan:f.plan.map((p,i)=>[i+1,p.title,!!p.note]),sections:f.sections.length,reviewReads:f.reviewed.length}
}
async function advance(f,r,paths,readOnly){
 const stage=phase(f)
 if(stage==="plan"){
 check(Array.isArray(r.plan)&&r.plan.length>=2&&r.plan.length<=12&&new Set(r.plan).size===r.plan.length&&r.plan.every(t=>typeof t==="string"&&t.trim()&&t.length<=500),"Сначала верни plan из 2–12 разных строк")
 f.groupSize=optionsGL.group;f.plan=r.plan.map(title=>({title}));log("План принят · "+f.plan.length)
 return {group:workGroup(f),next:"Исследуй пункты плана и передай done с цитатами."}
 }
 if(r.done&&stage!=="review"){
 check(Array.isArray(r.done)&&r.done.length&&r.done.length<=12,"Нужен массив done")
 const accepted=[]
 const group=workGroup(f)
 if(f.plan.length>3&&group.remaining)check(r.done.every(row=>group.current.includes(row.id)),"Подтверди только текущие пункты "+group.current.join(", ")+". Остальные будут открыты после этой группы.")
 for(const row of r.done){
 const p=f.plan[row.id-1]
 check(p&&typeof row.note==="string"&&row.note.trim().length>=5&&row.note.length<=2000,"Проверь id и note")
 const refs=await refsFor(row,f.ranges,paths)
 check(!accepted.some(a=>a.p===p),"Повтор id в done");accepted.push({p,refs,note:row.note})
 }
 for(const {p,refs,note} of accepted){Object.assign(p,{refs,note});log("Проверены ссылки · "+p.title)}
 return {group:workGroup(f),next:phase(f)==="draft"?"Подготовь полный черновик writes и summary.":"Продолжай исследование."}
 }
 if(stage==="draft"&&typeof r.section==="string"&&r.section.trim()){
 f.sections.push(r.section);return {received:f.sections.length}
 }
 if(stage==="review"&&r.review){
 const v=r.review
 check(typeof v.note==="string"&&v.note.trim().length>=8,"Обоснуй review в note")
 if(v.accept===false){
 f.checks.push({note:v.note,accepted:false})
 for(const id of v.reopen||[]){const p=f.plan[id-1];if(p){delete p.note;delete p.refs}}
 f.candidate=null;f.sections=[];f.reviewed=[]
 log("Черновик возвращён · "+v.note)
 return {revise:v.note,next:"Исправь пробелы, верни обновлённый черновик."}
 }
 check(v.accept===true&&Array.isArray(v.checked)&&f.plan.every((_,i)=>v.checked.includes(i+1)),"Проверяющий обязан сверить все id плана")
 const refs=await refsFor(v,f.reviewed,paths);const findings=await checkFindings(f,v,paths)
 for(const p of f.plan)for(const ref of p.refs){
 try{await validateRef(ref,[ref],paths)}catch(e){delete p.note;delete p.refs;f.candidate=null;f.sections=[];f.reviewed=[];throw e}
 }
 f.checks.push({note:v.note,accepted:true,refs,findings});log("Повторная проверка · "+v.note)
 const candidate=f.candidate
 f.candidate=null;f.reviewed=[];f.sections=[]
 candidate.summary+="\n\n### Повторная проверка\n"+v.note+"\n\n### Проверенные ссылки\n"+f.plan.map(p=>"- "+p.title+" — "+p.refs.map(x=>x.path+":"+x.line).join(", ")).join("\n")
 for(const finding of findings)candidate.summary+="\n\n"+finding.id+" · "+finding.category+" · "+finding.counter+" ("+finding.refs.map(x=>x.path+":"+x.line).join(", ")+")"
 return {approved:candidate}
 }
 if(Object.hasOwn(r,"writes")){
 check(stage==="draft",stage==="review"?"Сначала review с повторным read":"Не закрыты пункты плана. Нужен done с цитатами.")
 if(Array.isArray(r.summary)&&r.summary.every(x=>typeof x==="string"))r.summary=r.summary.join("\n")
 check(typeof r.summary==="string"&&r.summary.trim(),"Необходим summary")
 const changes=normalizeWrites(r.writes)
 check(!readOnly||!changes.length,"Только чтение")
 if(changes.length)await inspectChanges(await makeRows(changes,paths))
 const summary=[...f.sections,r.summary].join("\n\n");checkCoverage(f,summary);f.candidate={writes:changes,summary}
 f.reviewed=[]
 log("Черновик · ожидает повторной проверки")
 return {next:"Теперь проверяющий. Выполни новый read для поиска опровержений. Проверь все требования, затем review."}
 }
 check(!r.plan&&!r.review&&!r.done&&!r.section,"Действие не соответствует этапу")
 return null
}
function coverage(task,paths){
 const sections=[...new Set([...task.matchAll(/^\s*(?:#+\s*)?раздел\s+(\d+)\b/gimu)].map(m=>Number(m[1])))]
 const audit=/аудит|\baudit\b/i.test(task),all=[...paths]
 const sources=[]
 if(audit){
 if(paths.has("AGENTS.md"))sources.push("AGENTS.md")
 if(all.some(p=>/^docs\/.*\.md$/i.test(p)))sources.push("docs")
 if(all.some(p=>/^src\/.*\.cs$/i.test(p)))sources.push("src")
 if(all.some(p=>/^tests\/.*\.cs$/i.test(p)))sources.push("tests")
 }
 const symbols=[],reads=[]
 for(const raw of task.split(/\r?\n/)){
 const line=raw.trim()
 if(line.startsWith("@symbol ")){
 const name=line.slice(8).trim()
 check(/^[\p{L}_][\p{L}\d_]*$/u.test(name)&&all.some(p=>/\.cs$/i.test(p)),"Для @symbol нужны имя и выбранные файлы C#")
 symbols.push(name)
 }
 if(line.startsWith("@read ")){
 const m=line.match(/^@read (.+):(\d+)(?:-(\d+))?$/)
 check(m&&paths.has(m[1])&&+m[2]>0&&+(m[3]||m[2])>=+m[2]&&Number.isSafeInteger(+(m[3]||m[2])),"Неверный или недоступный диапазон "+line)
 reads.push({path:m[1],start:+m[2],end:+(m[3]||m[2])})
 }
 }
 return {sections,sources,symbols,reads}
}
function missingActions(f){
 const missing=[]
 for(const name of f.required.symbols||[])if(!f.symbols?.includes(name))missing.push({symbol:name})
 for(const {path,start,end} of f.required.reads||[]){
 let next=start
 for(const range of f.ranges.filter(r=>r.path===path).sort((a,b)=>a.start-b.start)){
 if(range.start>next)break
 next=Math.max(next,range.end+1)
 }
 if(next<=end)missing.push({read:[{path,start:next,lines:Math.min(800,end-next+1)}]})
 }
 return missing
}
function checkCoverage(f,summary){
 const {sources,sections}=f.required
 const pending=missingActions(f);check(!pending.length,"Сначала выполни действие "+JSON.stringify(pending[0]))
 for(const s of sources)check(f.ranges.some(r=>s==="AGENTS.md"?r.path===s:r.path.toLowerCase().startsWith(s+"/")),"Нужен read из "+s)
 for(const n of sections)check(new RegExp("(?:^|\\n)\\s*(?:#{1,6}\\s*)?(?:\\*\\*)?(?:Раздел\\s+)?"+n+"(?:[.):\\s]|$)","iu").test(summary),"Отсутствует раздел "+n+". Используй заголовки ## Раздел N")
}
async function checkFindings(f,review,paths){
 const ids=[...new Set(f.candidate.summary.match(/\bBUG-\d+\b/gi)||[])]
 const audited=[]
 for(const id of ids){
 const item=review.findings?.find(v=>v.id===id)
 check(item&&["defect","risk","proposal"].includes(item.category)&&item.counter?.length>=8,"Для "+id+" нужен review.findings с category и counter")
 const refs=await refsFor(item,f.ranges,paths)
 check(refs.some(r=>!r.path.endsWith(".md")),"Для "+id+" нужен источник в коде")
 if(item.category==="defect"&&f.required.sources.includes("docs"))check(refs.some(r=>/^docs\//i.test(r.path)),"Для "+id+" проверь требование в docs или понизь до риска через новый черновик")
 audited.push({id,category:item.category,counter:item.counter,refs})
 }
 return audited
}

