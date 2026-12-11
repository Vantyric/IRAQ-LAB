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
const notices=['LICENSE','docs/licenses/Three-MIT.txt','docs/licenses/esbuild-MIT.md'];
const licenseText=await Promise.all(notices.map(path=>readFile(join(root,path),'utf8')));
await writeFile(join(dist,'licenses.txt'),licenseText.join('\n\n'));
await bundle({entryPoints:[join(root,'app/immersive/three-renderer.mjs')],bundle:true,format:'esm',outfile:join(dist,'app/immersive/three-renderer.mjs')});
for(const size of [192,512]) await writeFile(join(dist,'icon-'+size+'.png'),icon(size));
const paths=(await readdir(dist,{recursive:true,withFileTypes:true})).filter(x=>x.isFile())
  .map(x=>relative(dist,join(x.parentPath,x.name)).split('\\').join('/')).sort();
const build=createHash('sha256');
const integrity={};
for(const path of paths){
  if(path.endsWith('.mjs'))execFileSync(process.execPath,['--check',join(dist,path)],{stdio:'inherit'});
  const bytes=await readFile(join(dist,path));
  build.update(path+'\0').update(bytes);
  integrity[path]=createHash('sha256').update(bytes).digest('hex');
}
const release=build.digest('hex');
const files=paths.filter(path=>path!=='app/school.mjs');
// All local simulation modules and models are available after installation,
// including a station the learner has yet to enter.
const eager=files;
const worker=`const PREFIX='iraq-lab-'+self.registration.scope+'-';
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
await writeFile(join(dist,'asset-integrity.json'),JSON.stringify(integrity,null,2)+'\n');
await writeFile(join(dist,'build.json'),JSON.stringify({sha256:release,assets:paths.length})+'\n');
console.log('Built '+paths.length+' assets · '+release);
