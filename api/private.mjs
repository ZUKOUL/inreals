import {createHmac,createHash, createCipheriv,createDecipheriv,randomBytes,createPrivateKey, sign, verify} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {zipSync,unzipSync} from 'fflate';
import {get,put} from '@vercel/blob';
import {createAPI} from '../creator/api.mjs';
import {ownerKey,seedProfiles} from '../creator/owner.mjs';

const origin='https://www.shopway.ai';
const hash=data=>createHash('sha256').update(data).digest();
const cookie='__Host-shopway';
const store='shopway/creator-v2.bin';
const limit=2900000;
class RequestError extends Error{
  constructor(status,code,message){super(message);this.status=status;this.code=code;}
}
function check(condition,status,message){
  if(!condition)throw new RequestError(status,'PRIVATE',message);
}
function seal(bytes,key){
  const iv=randomBytes(12);
  const c=createCipheriv('aes-256-gcm',key,iv);
  const data=Buffer.concat([c.update(bytes),c.final()]);
  return Buffer.concat([iv,c.getAuthTag(),data]);
}
function unseal(bytes,key){
  check(bytes.length>28,422,"Sauvegarde invalide.");
  const c=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  c.setAuthTag(bytes.subarray(12,28));
  try{return Buffer.concat([c.update(bytes.subarray(28)),c.final()]);}
  catch{throw new RequestError(422,'VAULT','Sauvegarde illisible ou accès différent.');}
}
function restore(dir,archive){
  mkdirSync(join(dir,'media'));
  if(!archive)return;
  const files=unzipSync(archive);
  check(files['creator.db'],422,'Base absente de la sauvegarde.');
  for(const [name,bytes] of Object.entries(files)){
    check(/^(creator\.db|media\/[a-f0-9-]{36})$/.test(name),422,'Archive invalide.');
    writeFileSync(join(dir,name),bytes,{mode:0o600});
  }
}
function snapshot(dir){
  const files={'creator.db':readFileSync(join(dir,'creator.db'))};
  for(const key of readdirSync(join(dir,'media')))files['media/'+key]=readFileSync(join(dir,'media',key));
  return Buffer.from(zipSync(files,{level:3}));
}
async function run(input,key,cloud){
  const {path,method,body,upload}=input;
  check(typeof path==='string' && ['GET','PATCH','DELETE','POST'].includes(method),400,'Requête incorrecte.');
  const token=process.env.SHOPWAY_BLOB_READ_WRITE_TOKEN;
  const saved=cloud?await get(store,{token,access:'private',useCache:false}):null;
  const bytes=saved?Buffer.from(await new Response(saved.stream).arrayBuffer()):!cloud&&input.vault?Buffer.from(input.vault,'base64'):null;
  const before=bytes?unseal(bytes,key):null;
  const dir=mkdtempSync(join(tmpdir(),'shopway-'));
  let service;
  try{
    restore(dir,before);
    const req={method,headers:{}};
    if(upload){
      const form=new FormData();
      for(const [k,v] of Object.entries(upload.fields))form.set(k,v);
      form.set('file',new Blob([Buffer.from(upload.data,'base64')],{type:upload.type}),upload.name);
      const encoded=new Response(form);
      req.headers['content-type']=encoded.headers.get('content-type');
      req.bytes=Buffer.from(await encoded.arrayBuffer());
    }
    const result={};
    const res={writeHead(){},end(data){result.file=Buffer.from(data).toString('base64')}};
    service=createAPI(dir,{readJson:()=>body,readBuffer:r=>r.bytes,sendJson:(_,status,data)=>{result.data=data},HttpError:RequestError},{env:{STUDIO_LIVE:'false'}});
    if(!before)service.loadProfiles(JSON.parse(unseal(Buffer.from(seedProfiles,"base64"),key)));
    await service.handle(req,res,path);
    await service.settle();
    await service.close();
    service=null;
    const after=snapshot(dir);
    if(!before||!after.equals(before)){
      const encrypted=seal(after,key);
      if(cloud){
        try{
          await put(store,encrypted,{token,access:'private',addRandomSuffix:false,allowOverwrite:!!saved,...(saved?{ifMatch:saved.blob.etag}:{})});
        }catch{throw new RequestError(409,'STORE','Écriture non confirmée. Recharge avant de réessayer.');}
      }else{
        check(encrypted.length<=limit,413,'Sauvegarde trop volumineuse. Réduis le fichier ou utilise une transcription.');
        result.vault=encrypted.toString('base64');
      }
    }
    return result;
  }finally{if(service)await service.close();rmSync(dir,{recursive:true,force:true});}
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const send=(status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
  try{
    check(req.method==='POST' && req.headers.host==='www.shopway.ai' && req.headers.origin===origin && req.headers['x-shopway']==='private' && req.headers['content-type']?.startsWith('application/json'),403,'Origine refusée.');
    const input=typeof req.body==='string'?JSON.parse(req.body):req.body;
    const flags='; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=';
    if(input?.op==='logout'){
      res.setHeader('Set-Cookie',cookie+'='+flags+'0');
      return send(200,{ok:true});
    }
    const login=input?.op==='login';
    let ticket=req.headers.cookie?.split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
    if(login){
      check(typeof input.code==='string' && /^[\w-]{43}$/.test(input.code),401,'Code incorrect.');
      const seed=Buffer.from(input.code,'base64url');
      const signer=createPrivateKey({format:'der',type:'pkcs8',key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),seed])});
      const payload=(Date.now()+43200000)+'.'+hash(Buffer.concat([Buffer.from('shopway-vault-v1/'),seed])).toString('base64url');
      ticket=payload+'.'+sign(null,Buffer.from(payload),signer).toString('base64url')+'.'+sign(null,Buffer.from('studio-mac/'+payload.split('.')[0]),signer).toString('base64url');
    }
    const [expires,key,signature,mac]=String(ticket||'').split('.');
    check(Number(expires)>Date.now() && signature && verify(null,Buffer.from(expires+'.'+key),ownerKey,Buffer.from(signature,'base64url')),401,'Code incorrect ou session expirée.');
    const cloud=!!process.env.SHOPWAY_BLOB_READ_WRITE_TOKEN;
    if(login)res.setHeader('Set-Cookie',cookie+'='+ticket+flags+'43200');
    if(login||input.op==='session'){
      // Existing sessions predate the optional fourth cookie field. Authenticate first.
      const scoped=createHmac('sha256',Buffer.from(key,'base64url')).update('shopway/local-session/v1').digest();
      const proof=createHmac('sha256',scoped).update('studio-mac/'+expires).digest('base64url');
      return send(200,{ok:true,cloud,studio:expires+'.'+(mac||proof)});
    }
    check(!!input.cloud===cloud,409,'Le stockage a changé. Recharge la page.');
    const result=await run(input,Buffer.from(key,'base64url'),cloud);
    check(JSON.stringify(result).length<4300000,413,'Export trop volumineux. Télécharge les fichiers séparément.');
    send(200,result);
  }catch(e){
    send(e instanceof RequestError?e.status:500,{message:e instanceof RequestError?e.message:'Espace privé indisponible. Tes données restent inchangées.'});
  }
}
