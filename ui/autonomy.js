const limits8={minutes:120,chars:2000000,retries:3}
function audit8(text){
 return /только чтение|без (?:изменений|правок)|ничего не меняй|read.only/i.test(text)||
 /^(проверь|оцени|изучи|проанализируй|объясни|посмотри|найди|review|audit|check|explain)/i.test(text)&&!/(исправь|реализуй|добавь|перепиши|измени |почини|\bfix\b)/i.test(text)
}
function budget8(){
 const d=sheetGL("Границы задачи")
 const inputs={}
 const base=elem("input"),line=elem("label");base.type="checkbox";base.checked=!!limits8.baseline;line.append(base,"Сравнить с исходной сборкой и тестами при включённых проверках");d.append(line)
 for(const [key,name,min,max] of [["minutes","Время в минутах",1,480],["chars","Символов в запросах агента",1000,10000000],["retries","Повторных исправлений",0,6]]){
 const input=elem("input");input.type="number";input.min=min;input.max=max;input.required=true;input.value=limits8[key];inputs[key]=input
 const label=elem("label","",name);label.append(input);d.append(label)
 }
 d.append(elem("p","","Лимиты этой сессии проверяются между операциями. Запущенная команда может завершиться позже. Изображения в объём текста не входят."),button("Сохранить",()=>{
 for(const input of Object.values(inputs))if(!input.reportValidity())return
 limits8.baseline=base.checked
 for(const key in inputs)limits8[key]=Number(inputs[key].value)
 d.close()
 }))
}
async function suggestScope8(){
 if(busy||running||!space)return
 const d=sheetGL("Контекст задачи"),query=$("task").value,owner=thread
 const info=elem("p","","Ищу связанные файлы локально…");d.append(info)
 const words=expand9(query),paths=[...files.keys()],rank=[]
 let next=0
 async function worker(){
 while(next<paths.length&&d.open&&owner===thread){
 const path=paths[next++],name=path.toLowerCase()
 if(/(?:^|\/)(?:private|secrets?|credentials?|\.env)(?:[./]|$)/i.test(name))continue
 let score=historyScore9(path,words)+words.filter(k=>name.includes(k)).length*12
 if(/readme|agents\.md|\.slnx?$|\.csproj$|project\.godot|package\.json/.test(name))score+=3
 if(/test|spec/.test(name))score+=1
 let keys=[],matches=0
 if(words.length)try{
 const source=(await read(files.get(path))).slice(0,100000),body=source.toLowerCase()
 keys=[...new Set(source.match(/\b[A-Z][a-zA-Z0-9_]{5,}\b/g)||[])].slice(0,140)
 matches=words.filter(k=>name.includes(k)||body.includes(k)).length
 score+=words.filter(k=>body.includes(k)).length*2
 }catch{continue}
 rank.push({path,score,keys,matches})
 }
 }
 await Promise.all(Array.from({length:4},worker))
 if(!d.open||owner!==thread)return
 relatedScores9(rank)
 rank.sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path))
 const list=elem("div","scopeList8"),picked=new Set(chosen)
 const count=()=>info.textContent="Доступно "+paths.length+" · выбрано "+picked.size+". Выбор заменит текущий список. Отправка только после нажатия Enter в чате."
 for(const {path,score,related} of rank.slice(0,60)){
 if(!chosen.size&&picked.size<12&&(score||paths.length<=12))picked.add(path)
 const label=elem("label"),c=elem("input");c.type="checkbox";c.checked=picked.has(path)
 c.onchange=()=>{if(c.checked)picked.add(path);else picked.delete(path);count()}
 label.append(c,document.createTextNode(path+(related?" · связь по "+related:"")));list.append(label)
 }
 count();d.append(list,button("Применить выбор",()=>{
 if(!picked.size||thread!==owner)return
 chosen.clear();for(const p of picked)chosen.add(p)
 render();showScopeRC();d.close();$("task").focus()
 }),button("Все файлы проекта",()=>{d.close();openPane("filePane")}))
}
const pick8=button("Подобрать",suggestScope8),budgetButton8=button("Лимиты",budget8)
pick8.id="pick8";budgetButton8.id="budget8"
$("scope").after(pick8,budgetButton8)
function parts8(row){
 const diff=row.old===null?null:Diff.diffLines(row.old,row.value,{timeout:200,maxEditLength:5000})
 if(!diff)return [{before:row.old??"",after:row.value,change:true}]
 const out=[]
 for(const x of diff){
 if(!x.removed&&!x.added){out.push({before:x.value,after:x.value});continue}
 if(!out.at(-1)?.change)out.push({before:"",after:"",change:true})
 out.at(-1)[x.added?"after":"before"]+=x.value
 }
 return out
}
let patches8=[]
function selectPatch8(rows){
 $("patch8")?.remove()
 const box=elem("details","scopeList8");box.id="patch8";box.append(elem("summary","","Выбрать файлы и фрагменты"))
 patches8=rows.map(row=>{
 const bits=parts8(row),all=elem("input"),head=elem("label")
 all.type="checkbox";all.checked=true;head.append(all,row.path);box.append(head)
 for(const bit of bits.filter(x=>x.change)){
 const c=elem("input"),l=elem("label");c.type="checkbox";c.checked=true;bit.c=c
 l.append(c,elem("code","","− "+bit.before.slice(0,180)+"  →  + "+bit.after.slice(0,180)));box.append(l)
 c.onchange=()=>{all.checked=bits.every(b=>!b.c||b.c.checked);all.indeterminate=!all.checked&&bits.some(b=>b.c?.checked)}
 }
 all.onchange=()=>{for(const b of bits)if(b.c)b.c.checked=all.checked}
 return {row,bits}
 })
 $("batch").after(box)
}
function applyPatch8(rows){
 const selected=[]
 let partial=false
 for(const {row,bits} of patches8){
 const value=bits.map(b=>b.c&&!b.c.checked?b.before:b.after).join("")
 if(value!==row.value)partial=true
 if(value===(row.old??""))continue
 check(value.trim()&&new Blob([value]).size<=8388608,"Недопустимый результат выбора")
 selected.push({...row,value})
 }
 check(selected.length,"Выберите хотя бы одно изменение")
 if(partial&&activeRun)activeRun.partial=true
 rows.splice(0,rows.length,...selected)
}
async function undoFile8(id,path){
 if(busy||running||$("readOnly").checked)return msg("Для отката выберите режим правок и дождитесь завершения задачи.")
 busy=true
 try{
 const b=await historyOp(s=>s.get(id))
 check(b&&await root.isSameEntry(b.root),"Пакет недоступен")
 for(const key of await historyOp(s=>s.getAllKeys()))if(key>id){
 const newer=await historyOp(s=>s.get(key))
 check(!await root.isSameEntry(newer.root)||!newer.rows.some(r=>r.path===path),"Сначала откатите более позднюю правку файла")
 }
 const row=b.rows.find(r=>r.path===path)
 check(row,"Файл уже восстановлен")
 if(!confirm((row.old===null?"Удалить созданный файл ":"Вернуть предыдущую версию ")+path+"? Результаты проверок устареют."))return
 check(await root.requestPermission({mode:"readwrite"})==="granted","Нет доступа к записи")
 await write(row,true);b.rows=b.rows.filter(r=>r!==row)
 await historyOp(s=>b.rows.length?s.put(b,id):s.delete(id))
 await refresh();await latest();paintMessages();msg("Файл восстановлен. Повторите проверки.")
 }catch(e){msg(e.message)}finally{busy=false}
}
async function undoTask8(m){
 if(busy||running||$("readOnly").checked)return msg("Для отката выберите режим правок и дождитесь завершения задачи.")
 busy=true
 try{
 const combined=new Map(),ids=[]
 for(const key of await historyOp(s=>s.getAllKeys())){
 if(key<m.packets[0])continue
 const b=await historyOp(s=>s.get(key))
 if(!await root.isSameEntry(b.root))continue
 check(m.packets.includes(key),"Сначала откатите более поздние изменения проекта")
 ids.push(key)
 for(const r of b.rows){
 const prior=combined.get(r.path)
 check(!prior||prior.value===r.old,"Между правками файл изменён вручную. Используйте откат по файлам.")
 combined.set(r.path,{...r,old:prior?prior.old:r.old})
 }
 }
 check(ids.length===m.packets.length,"Часть пакетов уже восстановлена")
 for(const row of combined.values()){
 const {file}=await locate(row.path)
 check(file&&await read(file)===row.value,"Конфликт версий · "+row.path)
 }
 if(!confirm("Вернуть файлы до начала задачи? Новые файлы будут удалены.\n"+[...combined.keys()].join("\n")))return
 check(await root.requestPermission({mode:"readwrite"})==="granted","Нет доступа к записи")
 for(const row of combined.values())await write(row,true)
 for(const key of ids)await historyOp(s=>s.delete(key))
 m.status="Задача отменена · проверки устарели";m.proof=[];m.packets=[]
 await persist();await refresh();await latest();paintMessages();msg("Файлы задачи восстановлены.")
 }catch(e){msg(e.message+" Проверьте состояние файлов перед продолжением.")}finally{busy=false}
}
const follow8=button("Следом",async()=>{
 if(!activeRun||!thread||!$("task").value.trim())return
 if(additions.size)return msg("Для новой задачи добавьте файлы после завершения текущей.")
 thread.nextTask=[thread.nextTask,$("task").value.trim()].filter(Boolean).join("\n")
 $("task").value="";resizeRC();await persist();msg("Сохранено в черновик следующей задачи. Отправьте после проверки.")
})
follow8.id="follow8";follow8.hidden=true;$("stop").before(follow8)
