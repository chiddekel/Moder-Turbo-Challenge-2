// Local static server for the built game (dist/), for browser checks.
import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {resolve,sep,extname} from 'node:path'
import {pathToFileURL} from 'node:url'

const types={'.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'text/javascript;charset=utf-8',
  '.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg','.svg':'image/svg+xml'}
export async function previewStatic({port=0,root='dist'}={}){
  const files=resolve(root)+sep
  const server=createServer((req,res)=>{
    try{
      const url=new URL(req.url,origin)
      if(url.origin!==origin)throw Error('Host')
      const target=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1))
      const file=resolve(root,target)
      if(!file.startsWith(files)||!/^([a-z0-9_\-.]+\/)*[a-z0-9_\-.]+$/i.test(target)||!statSync(file).isFile())throw Error('Path')
      res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
      createReadStream(file).pipe(res)
    }catch{res.writeHead(404);res.end()}
  })
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)})
  const origin='http://127.0.0.1:'+server.address().port
  return {origin,close(){server.close();server.closeAllConnections()}}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {origin}=await previewStatic({port:5194})
  console.log(origin+'/')
}
