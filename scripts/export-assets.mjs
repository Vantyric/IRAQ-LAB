// Regenerate the editable Blender sources and their browser deliverables together.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
for(const script of ['manufacture.py','wet_room.py','glove.py','science-stations.py','analytical-bench.py','semiconductors.py']){
  const path=fileURLToPath(new URL('./blender/'+script,import.meta.url));
  execFileSync(process.env.BLENDER_BIN||'blender',['-b','--python-exit-code','1','--python',path],{stdio:'inherit'});
}
