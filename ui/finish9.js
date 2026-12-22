// Concept expansion and project-local evidence. No external embedding service.
const concepts9=[
 "еда пищ голод питан food hunger nutrition eat meal feed starvation",
 "вода жажд пить водоснаб water thirst drink hydrate",
 "рожд ребён детск дети семь брак child birth family parent reproduction marriage",
 "смерт смертност выжив death survival health mortality",
 "сохран загруз сериализа save load persistence serialization snapshot",
 "движ путь маршрут навигац pathfinding path movement route navigation",
 "школ образован знани обучен school education learning knowledge teach",
 "экон торгов рынок цен деньг economy trade market price money wealth",
 "ошиб исключен сбой error failure exception crash",
 "время год календарь clock time year calendar",
 "рендер отображ интерфейс render display view widget panel",
 "генерац рельеф высот terrain generator height noise worldgen",
 "провер тест test assert spec validation regression",
 "индекс поиск index search lookup query",
 "производительн быстродейств оптимиз performance benchmark profile optimization"
].map(s=>s.split(" "))
function expand9(task){
 const words=task.toLowerCase().split(/[^\p{L}\d]+/u)
 const specific=words.filter(w=>!/^провер|^проверь|^check$/.test(w))
 const extra=concepts9.filter(c=>specific.some(w=>c.some(k=>w===k||k.length>=4&&w.startsWith(k)))).flat()
 return [...new Set([...keywords(task),...extra])].slice(0,120)
}
// Shared rare identifiers connect implementation and test files even without a literal query match.
function relatedScores9(rows){
 const df=new Map()
 for(const r of rows)for(const k of r.keys||[])df.set(k,1+(df.get(k)||0))
 const links=new Map()
 const seeds=rows.filter(r=>r.matches).sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path)).slice(0,5)
 for(const r of seeds)for(const k of r.keys){
 const n=df.get(k)
 if(n>1&&n<=Math.max(3,rows.length/8))links.set(k,Math.log(1+rows.length/n))
 }
 for(const r of rows){
 if(seeds.includes(r))continue
 const shared=(r.keys||[]).filter(k=>links.has(k)).sort((a,b)=>links.get(b)-links.get(a)).slice(0,4)
 if(shared.length){r.score+=Math.min(10,shared.reduce((sum,k)=>sum+links.get(k),0));r.related=shared[0]}
 }
}
function historyScore9(p,terms){
 return (project?.facts||[]).filter(f=>!f.muted&&f.refs?.some(r=>r.path===p)&&terms.some(t=>(f.title+" "+f.note).toLowerCase().includes(t))).length*4
}
function editMemory9(f){
 if(busy)return
 const d=sheetGL("Память проекта"),area=elem("textarea")
 area.value=f.note
 d.append(elem("p","",f.title),area,elem("p","","После редактирования запись помечается как пользовательская. Ссылки проверяются перед передачей."),button("Сохранить",async()=>{
 if(!area.value.trim()||area.value.length>4000)return alert("Введите от 1 до 4000 символов")
 f.note=area.value.trim();f.edited=new Date().toISOString();await remember();showFacts();d.close()
 }))
}
function compare9(item){
 const d=sheetGL(item.path)
 d.classList.add("wide9")
 const grid=elem("div");grid.id="compare9"
 const changes=Diff.diffLines(item.old??"",item.value,{maxEditLength:8000,timeout:300})
 if(!changes)return d.append(elem("p","","Файл слишком большой для построчного сравнения. Используйте исходный просмотр."))
 let a=1,b=1
 const lines=s=>s?s.replace(/\n$/,"").split("\n"):[]
 const frag=document.createDocumentFragment(),markers=[]
 for(let i=0;i<changes.length;i++){
 const c=changes[i],left=c.added?[]:lines(c.value),right=c.removed?(changes[i+1]?.added?lines(changes[++i].value):[]):lines(c.value)
 const changed=c.added||c.removed
 for(let j=0;j<Math.max(left.length,right.length);j++){
 if(a+b>30000){d.append(elem("p","","Показана первая часть файла. Для полного текста используйте исходный просмотр."));i=changes.length;break}
 const l=elem("div",changed?"old9":"",j<left.length?(a++)+"   "+left[j]:"")
 const r=elem("div",changed?"new9":"",j<right.length?(b++)+"   "+right[j]:"")
 if(changed&&!j)markers.push(l)
 frag.append(l,r)
 }
 }
 let at=-1
 function move(n){if(markers.length){at=(at+n+markers.length)%markers.length;markers[at].scrollIntoView({block:"center"})}}
 grid.append(frag)
 d.append(elem("p","","Слева — до правки. Справа — после. Групп изменений · "+markers.length),button("← Назад",()=>move(-1)),button("Дальше →",()=>move(1)),grid)
 move(1)
}
async function checkpoint9(phase,written){
 if(!activeRun)return
 const post=written?await Promise.all([...written.values()].map(async r=>({path:r.path,hash:await digest(r.value)}))):[]
 activeRun.checkpoint={phase,time:Date.now(),selected:[...chosen],step:activeRun.budget?.step,post,targets:[$("solution").value,$("suite").value,$("filterTests").value]}
 await remember()
}
async function restore9(r){
 if(busy||running||!root)return
 if(r.branch&&await desktop.branchMarker(root.dir)!==r.branch)return msg("Ветка Git изменилась. Выберите исходную ветку.")
 const paths=r.flow?.selected||r.checkpoint.selected
 if(paths.some(p=>!files.has(p)))return msg("Часть файлов недоступна. Проверьте проект и правила исключений.")
 if(r.checkpoint.phase==="Запись пакета"||r.checkpoint.post?.length){
 if(!confirm("Запись могла завершиться до прерывания. Сверьте изменения и запустите проверки отдельно. Восстановить черновик без автозаписи?"))return false
 }
 if(r.flow)prepareResume(r)
 else{
 setMode(r.mode.readOnly?"read":"edit")
 chosen.clear();for(const p of paths)chosen.add(p)
 $("task").value=r.task;render();openPane("work")
 }
 msg("Восстановлен черновик. Последний этап · "+r.checkpoint.phase+". Проверьте изменения до продолжения.")
 return true
}
async function recheck9(r){
 if(busy||running||!root)return
 if($("readOnly").checked)return msg("Для запуска проверок выберите режим правок с просмотром.")
 const {targets,post}=r.checkpoint,dir=root.dir
 const verifyFiles=async()=>{
 check(root.dir===dir&&(!r.branch||r.branch===await desktop.branchMarker(dir)),"Ветка или проект изменились")
 for(const f of post)check(files.has(f.path)&&await digest(await read(files.get(f.path)))===f.hash,"Файл изменился · "+f.path)
 }
 busy=true
 try{
 await verifyFiles()
 if(!confirm("Запустить код проекта с вашими правами? Правки повторно не применяются.\n"+targets.join("\n")))return
 openPane("tools")
 for(const [op,target] of [["build",targets[0]],["test",targets[1]]]){
 await verifyFiles()
 check(!$("readOnly").checked,"Только чтение")
 const result=await rpc({op,target,filter:targets[2]})
 $("terminal").textContent=result.output||result.error||""
 check(!result.error&&result.code===0,"Проверка не пройдена · "+op)
 if(op==="test")check(result.stats?.total>0&&result.stats.passed===result.stats.total,"Нет подтверждения прохождения всех тестов")
 }
 await verifyFiles()
 r.events.push("Повторная сборка и тесты подтверждены · "+new Date().toLocaleString())
 r.state="Проверки повторены · исходная задача прервана"
 await remember();showRuns();msg(r.state)
 }catch(e){msg(e.message)}finally{busy=false}
}
async function citations9(result,seen){
 check(Array.isArray(result.refs)&&result.refs.length>0&&result.refs.length<=12,"Для итогового ответа нужны refs: [{path,line,quote}] с дословной цитатой из read.")
 const checked=[]
 for(const ref of result.refs){
 const {path,line,quote}=ref
 check(typeof quote==="string"&&quote.trim().length>=6&&!/[\r\n]/.test(quote)&&seen.has(path),"Цитата должна быть из одной прочитанной строки, длиной от 6 символов.")
 const source=(await read(files.get(path))).split("\n"),matches=[]
 for(const [n,s] of seen.get(path))if(s.includes(quote.trim())&&source[n-1]===s)matches.push(n)
 const found=matches.includes(line)?line:matches.length===1?matches[0]:0
 check(found,"Не удалось проверить цитату. Перечитай файл и уточни строку.")
 checked.push({path,line:found,quote:quote.trim()})
 }
 check(!/(?:строк[аеуи]?|line|стр\.)\s*[:№#]?\s*\d+|:\d+\b/i.test(result.summary),"Убери номера строк из summary. Приложение добавит проверенные номера из refs.")
 return checked
}
