const privateAddress=value=>{
  if(!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value))return false;
  const [a,b,c,d]=value.split('.').map(Number);
  return [a,b,c,d].every(n=>n<=255)&&d!==0&&d!==255&&(a===10||a===172&&b>=16&&b<=31||a===192&&b===168);
};
export function serverConfig(env){
  const lan=env.IRAQ_LAB_LAN==='1',address=lan?env.IRAQ_LAB_LAN_ADDRESS:'127.0.0.1';
  const port=Number(env.IRAQ_LAB_PORT??4173);
  if(!Number.isInteger(port)||port<0||port>65535)throw new Error('Invalid server port.');
  if(!lan)return {lan,address,port,acceptHost:host=>/^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(host)};
  const hostname=env.IRAQ_LAB_LAN_NAME??address;
  if(!privateAddress(address??'')||port===0||!(/^[a-z0-9][a-z0-9.-]*\.local$/i.test(hostname)||hostname===address)||
    !env.IRAQ_LAB_TLS_CERT||!env.IRAQ_LAB_TLS_KEY||env.IRAQ_LAB_SCHOOL!=='1'||!env.IRAQ_LAB_DB_DIR)throw new Error('LAN mode requires a private IPv4 address, exact host, TLS files, school mode and a dedicated database directory.');
  const allowed=port===443?new Set([hostname,hostname+':443']):new Set([hostname+':'+port]);
  return {lan,address,port,acceptHost:host=>allowed.has(host),key:env.IRAQ_LAB_TLS_KEY,cert:env.IRAQ_LAB_TLS_CERT};
}
