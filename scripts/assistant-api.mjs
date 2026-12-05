import {retrieve,scienceEvidence} from '../app/omega/retrieval.mjs';
const endpoint='http://127.0.0.1:11434/api/chat';
const maxBytes=50000;
async function readLimited(stream,limit){
  let size=0;
  const parts=[];
  for await(const chunk of stream){
    size+=chunk.byteLength;
    if(size>limit)throw new Error('size');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
export function createAssistant({model,fetchProvider=fetch}={}){
  if(typeof model!=='string'||!/^[a-zA-Z0-9._:/-]{1,80}$/.test(model))throw new Error('Invalid local model');
  let busy=false;
  return async function assistant(req,res,path,origin){
    const send=(status,value)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(value));
    if(req.method==='GET'&&path==='/api/assistant/status'){send(200,{available:true,model});return;}
    if(req.method!=='POST'||path!=='/api/assistant/ask'){send(405,{error:'method'});return;}
    if(req.headers.origin!==origin||req.headers['content-type']?.split(';')[0]!=='application/json'){
      send(403,{error:'origin'});return;
    }
    if(busy){send(429,{error:'busy'});return;}
    busy=true;
    try{
      const payload=await readLimited(req,1800);
      if(!payload||typeof payload.question!=='string'||payload.question.trim().length<3||payload.question.length>400){
        send(400,{error:'question'});return;
      }
      const sources=retrieve(payload.question,3).map(item=>scienceEvidence(item));
      if(!sources.length){send(422,{error:'no_sources'});return;}
      const response=await fetchProvider(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(14000),
        headers:{'Content-Type':'application/json'},body:JSON.stringify({model,stream:false,format:'json',
          options:{num_ctx:3072,num_predict:360,temperature:0},
          messages:[
            {role:'system',content:'Answer as a scientific tutor, in the language of the question. Use only the supplied evidence. Return JSON with explanation as a short string and ids as an array of source ids. If evidence is insufficient say so. Values in the supplied evidence are authoritative; do not invent measurements, citations, or parameters.'},
            {role:'user',content:JSON.stringify({question:payload.question,evidence:sources})}
          ]})});
      if(!response.ok||!response.body)throw new Error('provider');
      const upstream=await readLimited(response.body,maxBytes);
      if(typeof upstream?.message?.content!=='string'||upstream.message.content.length>12000)throw new Error('provider shape');
      const reply=JSON.parse(upstream.message.content);
      if(typeof reply?.explanation!=='string'||reply.explanation.length>3000||!Array.isArray(reply.ids)||
         !reply.ids.length||reply.ids.some(id=>!sources.some(source=>source.id===id)))throw new Error('no source verification');
      send(200,{explanation:reply.explanation,ids:[...new Set(reply.ids)],model});
    }catch{send(502,{error:'provider_unavailable'});}
    finally{busy=false;}
  };
}
