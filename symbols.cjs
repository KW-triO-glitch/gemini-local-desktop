const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{once}=require('node:events')
const files=require('./files.cjs')
let cache,seq=0,proc
function clear(){seq++;cache=null;proc?.kill()}
async function build(root,paths){
 const old=cache?.root===root?cache.byFile:null, byFile=new Map(),hashes=new Map()
 let reused=0
 clear()
 const id=seq,rows=[],skipped=[]
 const child=proc=spawn(path.join(__dirname,'roslyn','Index.exe'),[],{windowsHide:true,cwd:__dirname,stdio:['pipe','pipe','pipe']})
 const done=once(child,'close');done.catch(()=>{})
 let errors=''
 child.stderr.setEncoding('utf8').on('data',s=>errors=(errors+s).slice(-600))
 child.stdin.on('error',()=>{})
 const output=require('node:readline').createInterface({input:child.stdout})
 let count=0,failed=false
 output.on('line',line=>{
 try{
 const item=JSON.parse(line)
 byFile.set(item.path,{hash:hashes.get(item.path),rows:item.rows})
 for(const r of item.rows){if(rows.length>=650000)throw Error('Сократите выбор для индексации');rows.push({...r,path:item.path})}
 count++
 }catch(e){failed=true;errors=e.message;child.kill()}
 })
 const timer=setTimeout(()=>child.kill(),120000)
 try{
 for(const p of paths){
 if(!/\.cs$/i.test(p))continue
 if(seq!==id||child.stdin.destroyed)throw Error('Индексация прервана')
 let source
 try{source=files(root,'read',p)}catch{skipped.push(p);continue}
 const hash=require("crypto").createHash("sha256").update(source).digest("hex")
 hashes.set(p,hash)
 const prior=old?.get(p)
 if(prior?.hash===hash){
 if(rows.length+prior.rows.length>650000)throw Error("Сократите выбор для индексации")
 byFile.set(p,prior)
 for(const r of prior.rows)rows.push({...r,path:p})
 reused++;count++;continue
 }
 await new Promise((ok,fail)=>child.stdin.write(JSON.stringify({path:p,source})+'\n',e=>e?fail(e):ok()))
 }
 child.stdin.end()
 const [code]=await done
 if(code!==0||failed||seq!==id)throw Error(errors||'Roslyn остановлен')
 cache={rows,root,byFile}
 return {count,reused,skipped,entries:rows.length}
 }finally{clearTimeout(timer);child.kill();if(proc===child)proc=null}
}
function query(root,q,paths,skip=0){
 if(!cache||cache.root!==root)throw Error('Обновите индекс C#')
 const allowed=new Set(paths),key=q.trim().toLowerCase(),out=[]
 for(const r of cache.rows){
 if(!allowed.has(r.path))continue
 const n=r.name.toLowerCase()
 if(n.includes(key)||((r.owner||'')+'.'+r.name).toLowerCase().includes(key))
 out.push([Number(n!==key)*2+Number(r.kind==='call'),r])
 }
 out.sort((a,b)=>a[0]-b[0])
 return {total:out.length,matches:out.slice(skip,skip+35).map(x=>x[1])}
}
module.exports={build,query,clear}
