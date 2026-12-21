const {contextBridge,ipcRenderer}=require("electron")
contextBridge.exposeInMainWorld("desktop",{onConsole:fn=>{ipcRenderer.on("consoleData",(_,s)=>fn(s))},...Object.fromEntries(["access","preferences","notice","tool","cancelTool","spell","syntax","index","lookup","export","choose","recent","files","command","stop","chat","connected","edge"].map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)]))})
