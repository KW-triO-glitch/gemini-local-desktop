const {_electron}=require("playwright-core"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict")
;(async()=>{
 const data=fs.mkdtempSync(path.join(require("os").tmpdir(),"GLStress-"))
 const app=await _electron.launch({executablePath:path.resolve("release-1.0-rc9/Gemini Local Desktop.exe"),args:["--isolated-ui-test","--user-data-dir="+data]})
 try{
 const w=await app.firstWindow()
 await w.waitForSelector('body[data-ready="yes"]')
 await w.evaluate(()=>{
 const src=document.createElement("canvas").toDataURL()
 thread.messages=Array.from({length:1000},(_,i)=>({role:i%2?"model":"user",text:i%2?"~~~js\n"+"let a=1;\n".repeat(75)+"~~~":"Тест "+i,images:i>=980&&i%2===0?[src]:[]}))
 paintMessages()
 })
 assert.equal(await w.locator('.message img').count(),10)
 for(let scale of [100,125,150]){
 await w.setViewportSize({width:1920,height:1080})
 const metrics=await w.evaluate(scale=>{optionsGL.theme="light";applyThemeGL();optionsGL.zoom=scale;syncGL();return [document.body.scrollWidth,innerWidth,$("run").getBoundingClientRect().bottom,innerHeight]},scale)
 console.log(scale,metrics);assert(metrics[0]<=metrics[1]&&metrics[2]<=metrics[3])
 }
 }finally{await app.close()}
})()
