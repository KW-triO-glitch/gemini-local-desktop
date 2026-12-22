const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
function safe(root,rel,missing=false){
 if(!root||!rel||rel.length>320)throw Error('Недопустимый путь')
 let file=root
 for(const n of rel.split('/')){
 if(!n||/[\\:\x00-\x1f<>|?*"]/.test(n)||/[. ]$/.test(n)||n.startsWith('.')||/^(con|nul|prn|aux|com\d|lpt\d)(\.|$)/i.test(n))throw Error('Запрещённый путь '+rel)
 file=path.join(file,n)
 const st=fs.lstatSync(file,{throwIfNoEntry:false})
 if(!st&&missing&&file===path.join(root,rel))return file
 if(!st)throw Error('Нет файла '+rel)
 if(st.isSymbolicLink()||st.isFile()&&st.nlink>1||path.relative(root,fs.realpathSync.native(file)).startsWith('..'))throw Error('Ссылка запрещена')
 }
 return file
}
function exclusions(root,dir){
 const rules=[]
 for(let base=dir;;base=path.dirname(base)){
 for(const file of [".gitignore",".geminilocalignore"]){
 const name=path.join(base,file),st=fs.lstatSync(name,{throwIfNoEntry:false})
 if(!st?.isFile()||st.nlink!==1)continue
 if(st.size>1048576)throw Error("Слишком большой файл исключений")
 rules.push([base,require("ignore")().add(fs.readFileSync(name,"utf8"))])
 }
 if(base===root)break
 if(path.dirname(base)===base)throw Error("Вне проекта")
 }
 return (p,folder)=>rules.some(([base,ig])=>ig.ignores(path.relative(base,p).split(path.sep).join("/")+(folder?"/":"")))
}
function files(root,op,rel,value){
 if(!root||fs.realpathSync.native(root)!==root)throw Error('Откройте проект заново')
 const p=rel?safe(root,rel,true):root
 if(op==='list'){
 const excluded=exclusions(root,p)
 return fs.readdirSync(p,{withFileTypes:true}).filter(x=>!x.name.startsWith('.')&&!x.isSymbolicLink()&&(x.isFile()||x.isDirectory())).filter(x=>!excluded(path.join(p,x.name),x.isDirectory())).map(x=>[x.name,x.isFile()?'file':'directory'])
 }
 if(rel&&exclusions(root,path.dirname(p))(p,op==='mkdir'||op==='rmdir'))throw Error('Путь исключён правилами проекта')
 if(!rel)throw Error('Требуется имя')
 if(op==='kind')return !fs.existsSync(p)?null:fs.statSync(p).isDirectory()?'directory':'file'
 if(op==='mkdir')return fs.mkdirSync(p)
 if(op==='rmdir')return fs.rmdirSync(p)
 if(!/\.(txt|md|cs|csproj|fsproj|slnx?|props|targets|gd|tscn|tres|godot|py|jsx?|tsx?|json|html|css|java|cpp|h|rs|go|xml|ya?ml|toml|sql|kt|vue|csv)$/i.test(p))throw Error('Недопустимый тип файла')
 const read=()=>{if(fs.statSync(p).size>8388608)throw Error('Больше 8 МБ');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(p))}
 if(op==='read')return read()
 if(op!=='write')throw Error('Нет операции')
 const {old,text}=value
 if((fs.existsSync(p)?read():null)!==old)throw Error('Конфликт версий '+rel)
 if(text===null)return fs.unlinkSync(p)
 if(Buffer.byteLength(text)>8388608)throw Error('Больше 8 МБ')
 if(old===null)return fs.writeFileSync(p,text,{flag:'wx'})
 const tmp=p+'.'+crypto.randomUUID()+'.tmp'
 fs.writeFileSync(tmp,text,{flag:'wx'})
 try{if(read()!==old)throw Error('Файл изменился');fs.renameSync(tmp,p)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
}
module.exports=files
