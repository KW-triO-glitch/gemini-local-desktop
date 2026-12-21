const fs=require('fs')
module.exports=async(win,app)=>{
try{const data=await win.webContents.executeJavaScript(`(async()=>{
const start=performance.now()
await selectProject()
return {count:files.size,elapsed:performance.now()-start,solution:$("solution").value,suites:[...$("suite").options].map(x=>x.value).filter(x=>x.includes("Tests")),cs:[...files.keys()].filter(x=>x.endsWith(".cs")).length}
})()`)
fs.writeFileSync(process.env.GL_METRICS,JSON.stringify(data))
}finally{app.quit()}
}
