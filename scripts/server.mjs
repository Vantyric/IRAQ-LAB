import {createServer} from 'node:http';
import {createServer as createTlsServer} from 'node:https';
import {serverConfig} from './server-config.mjs';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL(process.env.IRAQ_LAB_IMMERSIVE_PREVIEW==='1'?'../dist-immersive/':'../dist/',import.meta.url));
const types={'.glb':'model/gltf-binary','.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8',
  '.txt':'text/plain;charset=utf-8','.css':'text/css;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json','.json':'application/json'};
const policy="default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'";
const config=serverConfig(process.env);
const assistant=process.env.IRAQ_LAB_LOCAL_MODEL&&!config.lan?
  (await import('./assistant-api.mjs')).createAssistant({model:process.env.IRAQ_LAB_LOCAL_MODEL}):null;
const school=process.env.IRAQ_LAB_SCHOOL==='1'?(await import('./school-api.mjs')).createSchool():null;
const handler=async(req,res)=>{
  res.setHeader('Content-Security-Policy',policy);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Cache-Control','no-store');
  const host=req.headers.host??'';
  if(!config.acceptHost(host)){res.writeHead(421).end('Local host required');return;}
  const path=(req.url??'/').split('?')[0];
  if(path.startsWith('/api/assistant/')){
    if(assistant){await assistant(req,res,path,'http://'+host);return;}
    res.writeHead(404,{'Content-Type':'application/json'}).end('{"error":"disabled"}');return;
  }
  if(path.startsWith('/api/')){
    if(school) {await school(req,res,path);return;}
    res.writeHead(404,{'Content-Type':'application/json'}).end('{"error":"disabled"}');return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  const name=path==='/'?'index.html':path.slice(1);
  const extension=name.slice(name.lastIndexOf('.'));
  if(!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[a-z]+$/.test(name)||!Object.hasOwn(types,extension)){
    res.writeHead(404).end('Not found');return;
  }
  try{
    const file=join(root,name);
    const buffer=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extension],'Content-Length':buffer.length});
    res.end(req.method==='HEAD'?undefined:buffer);
  }catch{res.writeHead(404).end('Not found');}
};
export const server=config.lan?createTlsServer({key:await readFile(config.key),cert:await readFile(config.cert),minVersion:'TLSv1.2'},handler):
  createServer(handler);

if(process.argv[1]===fileURLToPath(import.meta.url)){
  try{await stat(join(root,'index.html'));}
  catch{console.error('Run npm run build first.');process.exit(1);}
  server.listen(config.port,config.address,()=>console.log('IRAQ LAB · '+(config.lan?'https://':'http://')+config.address+':'+server.address().port));
}
