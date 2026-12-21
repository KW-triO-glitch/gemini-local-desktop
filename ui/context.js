function keywords(text){
 return [...new Set(text.toLowerCase().split(/[^\p{L}\d]+/u).filter(t=>t.length>=4))].slice(0,100)
}
async function projectMap(paths,task){
 const terms=keywords(task),rank=[],groups={},skipped=[]
 for(const path of paths){
 guard()
 const group=path.split("/").slice(0,-1).slice(0,2).join("/")||"."
 groups[group]=(groups[group]||0)+1
 const name=path.toLowerCase()
 let score=path==="AGENTS.md"?10000:0
 for(const t of terms)if(name.includes(t))score+=10
 if(paths.size>30&&terms.length){
 try{
 const body=(await read(files.get(path))).slice(0,180000).toLowerCase()
 for(const t of terms)if(body.includes(t))score++
 }catch{skipped.push(path)}
 }
 rank.push({path,score,group})
 }
 rank.sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path))
 const lead=new Set(),top=[]
 for(const r of rank)if(!lead.has(r.group)&&top.length<30){lead.add(r.group);top.push(r.path)}
 const ranked=[...new Set([...rank.slice(0,60).map(r=>r.path),...top,...rank.map(r=>r.path)])]
 return {ranked,groups:Object.entries(groups).sort((a,b)=>b[1]-a[1]).slice(0,45),skipped:skipped.length}
}
function compactState(f,i){
 const state=roadmap(f)
 state.missing=missingActions(f).slice(0,8)
 state.recent=f.ranges.slice(-5).map(r=>[r.path,r.start,r.end])
 if(phase(f)==="research")state.group=workGroup(f)
 state.pending=f.plan.flatMap((p,j)=>p.note?[]:[j+1])
 if(i%5===0||phase(f)==="draft"){
 state.evidence=f.plan.filter(p=>p.note).map(p=>[p.note.slice(0,240),p.refs.slice(0,2).map(r=>r.path+":"+r.line)])
 state.required=f.required
 }
 return state
}
function readStats(f){
 const seen=new Set(f.ranges.map(r=>r.path))
 return "Прочитано файлов · "+seen.size+" из "+(f.total||"?")+" · диапазонов "+f.ranges.length+" · отправлено символов "+(f.sent||0)
}
function sourceLedger(f){
 const rows=new Map()
 for(const r of f.ranges){
 if(!rows.has(r.path))rows.set(r.path,new Set())
 rows.get(r.path).add(r.start+"–"+r.end)
 }
 return "\n\n### Журнал чтения Desktop\n"+readStats(f)+"\n\nПоиск символов · "+(f.symbols?.join(", ")||"не выполнялся")+"\n\n"+[...rows].map(([p,v])=>"- "+p+" · "+[...v].join(", ")).join("\n")
}
