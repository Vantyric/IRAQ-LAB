import {build as bundle} from 'esbuild';
import {cp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,relative} from 'node:path';
import {icon} from './icons.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=join(root,process.env.IRAQ_LAB_IMMERSIVE_PREVIEW==='1'?'dist-immersive':'dist');
await rm(dist,{recursive:true,force:true});
await mkdir(dist);
await cp(join(root,'public'),dist,{recursive:true});
await cp(join(root,'app'),join(dist,'app'),{recursive:true});
await bundle({entryPoints:[join(root,'app/immersive/three-renderer.mjs')],bundle:true,format:'esm',outfile:join(dist,'app/immersive/three-renderer.mjs')});
for(const size of [192,512]) await writeFile(join(dist,'icon-'+size+'.png'),icon(size));
const paths=(await readdir(dist,{recursive:true,withFileTypes:true})).filter(x=>x.isFile())
  .map(x=>relative(dist,join(x.parentPath,x.name)).split('\\').join('/')).sort();
const build=createHash('sha256');
for(const path of paths){
  if(path.endsWith('.mjs'))execFileSync(process.execPath,['--check',join(dist,path)],{stdio:'inherit'});
  build.update(path+'\0').update(await readFile(join(dist,path)));
}
const release=build.digest('hex');
const files=paths.filter(path=>path!=='app/school.mjs');
const immersiveCore=new Set(['app/immersive/chemistry.mjs','app/immersive/breadboard.mjs','app/immersive/bench-instruments.mjs','app/immersive/signals.mjs']);
const eager=files.filter(path=>(!path.startsWith('app/immersive/')||immersiveCore.has(path))&&(!path.startsWith('app/omega/')||['app/omega/network.mjs','app/omega/schematic.mjs',
  'app/omega/science-graph.mjs','app/omega/mechanics.mjs','app/omega/procedures.mjs'].includes(path)));
const worker=`const PREFIX='iraq-lab-';
const CACHE=PREFIX+'${release.slice(0,24)}';
const ASSETS=${JSON.stringify(files.map(path=>'./'+path))};
const SHELL=${JSON.stringify(eager.map(path=>'./'+path))};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const req=event.request;const url=new URL(req.url);const scope=new URL(self.registration.scope);
  if(req.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)||url.pathname.includes('/api/')||url.pathname.endsWith('/school.mjs'))return;
  const key=url.pathname.slice(scope.pathname.length);
  if(req.mode==='navigate'){
    event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));
    return;
  }
  if(ASSETS.includes('./'+key)&&!url.search)event.respondWith(caches.open(CACHE).then(async cache=>{
    const saved=await cache.match(req);
    if(saved)return saved;
    const next=await fetch(req);
    if(next.ok)await cache.put(req,next.clone());
    return next;
  }));
});
`;
await writeFile(join(dist,'sw.js'),worker);
await writeFile(join(dist,'build.json'),JSON.stringify({sha256:release,assets:paths.length})+'\n');
console.log('Built '+paths.length+' assets · '+release);
