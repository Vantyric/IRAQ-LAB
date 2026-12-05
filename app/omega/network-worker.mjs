import {sweepNetwork,traceNetwork} from './network.mjs';
self.addEventListener('message',({data})=>{
  try{
    const {mode,parts,options}=data;
    if(!['transient','sweep'].includes(mode))throw new Error('mode');
    self.postMessage({series:(mode==='transient'?traceNetwork:sweepNetwork)(parts,options)});
  }catch(error){self.postMessage({error:error.message});}
});
