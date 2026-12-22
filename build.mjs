import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import * as R from 'resedit'
const require=createRequire(import.meta.url)
const exe=require('electron'),folder=path.dirname(exe),dest='release-1.0-rc8',app=dest+'/resources/app'
fs.mkdirSync(app,{recursive:true})
for(const file of fs.readdirSync(folder)){
 if(file!=='electron.exe')fs.cpSync(path.join(folder,file),path.join(dest,file),{recursive:true})
}
for(const name of ['node_modules/ignore','node_modules/nspell','node_modules/is-buffer','node_modules/dictionary-ru','updates.cjs','unpack.ps1','studio.cjs','spell.cjs','app.ico','roslyn','symbols.cjs','package.json','ui','preload.cjs','main.cjs','files.cjs','commands.cjs','bridge/pipe.cjs'])fs.cpSync(name,path.join(app,name),{recursive:true,filter:f=>!f.endsWith('.pdb')&&!['ui/manifest.json','ui/worker.js'].includes(f.replaceAll('\\','/'))})
const binary=R.NtExecutable.from(fs.readFileSync(exe),{ignoreCert:true})
const resources=R.NtExecutableResource.from(binary)
const icon=R.Data.IconFile.from(fs.readFileSync('app.ico'))
for(const group of R.Resource.IconGroupEntry.fromEntries(resources.entries)){
 R.Resource.IconGroupEntry.replaceIconsForResource(resources.entries,group.id,group.lang,icon.icons.map(item=>item.data))
}
const v=R.Resource.VersionInfo.fromEntries(resources.entries)[0]
v.setFileVersion(1,0,0,8,1033);v.setProductVersion(1,0,0,8,1033)
v.setStringValues({lang:1033,codepage:1200},{FileDescription:'Gemini Local Desktop',ProductName:'Gemini Local Desktop',OriginalFilename:'Gemini Local Desktop.exe',InternalName:'Gemini Local Desktop',CompanyName:'Local build'})
v.outputToResourceEntries(resources.entries)
resources.outputResource(binary)
fs.writeFileSync(dest+'/Gemini Local Desktop.exe',Buffer.from(binary.generate()))



const math=path.join(app,"ui/math")
fs.mkdirSync(math,{recursive:true})
for(const f of ["katex.min.js","katex.min.css","contrib/auto-render.min.js","fonts"])fs.cpSync("node_modules/katex/dist/"+f,path.join(math,f),{recursive:true})
fs.copyFileSync("node_modules/katex/LICENSE",path.join(math,"LICENSE"))
fs.cpSync(math,"ui/math",{recursive:true})
