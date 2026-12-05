import {cp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,relative} from 'node:path';
import {icon} from './icons.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=join(root,'dist');
await rm(dist,{recursive:true,force:true});
await mkdir(dist);
await cp(join(root,'public'),dist,{recursive:true});
await cp(join(root,'app'),join(dist,'app'),{recursive:true});
for(const size of [192,512]) await writeFile(join(dist,'icon-'+size+'.png'),icon(size));
const paths=(await readdir(dist,{recursive:true,withFileTypes:true})).filter(x=>x.isFile())
  .map(x=>relative(dist,join(x.parentPath,x.name)).split('\\').join('/')).sort();
const build=createHash('sha256');
for(const path of paths)build.update(path+'\0').update(await readFile(join(dist,path)));
const release=build.digest('hex');
const files=paths.filter(path=>path!=='app/school.mjs');
const worker=`const PREFIX='iraq-lab-';
const CACHE=PREFIX+'${release.slice(0,24)}';
const SHELL=${JSON.stringify(files.map(path=>'./'+path))};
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
  if(SHELL.includes('./'+key)&&!url.search)event.respondWith(caches.match(req).then(saved=>saved||fetch(req)));
});
`;
await writeFile(join(dist,'sw.js'),worker);
await writeFile(join(dist,'build.json'),JSON.stringify({sha256:release,assets:paths.length})+'\n');
console.log('Built '+paths.length+' assets · '+release);
