const allowed=require("./host.json").allowed_origins
if(!Array.isArray(allowed)||allowed.length!==1||!/^chrome-extension:\/\/[a-p]{32}\/$/.test(allowed[0])||process.argv[2]!==allowed[0])process.exit(1)
const socket=require("node:net").connect(require("./pipe.cjs"))
function post(s){
 const body=Buffer.from(s),size=Buffer.alloc(4)
 size.writeUInt32LE(body.length)
 process.stdout.write(Buffer.concat([size,body]))
}
let line="",buf=Buffer.alloc(0)
socket.setEncoding("utf8").on("connect",()=>post('{"ready":true}')).on("error",()=>process.exit(1)).on("close",()=>process.exit()).on("data",s=>{
 line+=s
 while(line.includes("\n")){
 const i=line.indexOf("\n");post(line.slice(0,i));line=line.slice(i+1)
 }
})
process.stdin.on("end",()=>process.exit()).on("data",chunk=>{
 buf=Buffer.concat([buf,chunk])
 while(buf.length>=4){
 const n=buf.readUInt32LE()
 if(n>2000000)process.exit(1)
 if(buf.length<n+4)return
 socket.write(JSON.stringify(JSON.parse(buf.subarray(4,n+4)))+"\n");buf=buf.subarray(n+4)
 }
})
