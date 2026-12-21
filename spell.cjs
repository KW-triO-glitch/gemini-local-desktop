const fs=require("fs"),path=require("path"),{parentPort}=require("worker_threads")
const dict=require("nspell")(...["aff","dic"].map(ext=>fs.readFileSync(path.join(__dirname,"node_modules/dictionary-ru/index."+ext))))
parentPort.on("message",({id,words})=>{
 const results=[]
 for(const word of words){
 if(!dict.correct(word)&&!dict.correct(word.toLowerCase())){
 const list=dict.suggest(word).slice(0,8)
 if(list.length)results.push({word,list})
 if(results.length>=5)break
 }
 }
 parentPort.postMessage({id,results})
})
