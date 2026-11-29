'use strict';
const {backendConfig}=require('../config/runtime.cjs');
const {createServer}=require('node:http');
const {randomUUID}=require('node:crypto');
const {openStore}=require('./store.cjs');
const {createVault}=require('./hosted/vault.cjs');
const {createFlow,notice:hostedNotice}=require('./hosted/flow.cjs');
const {client:hostedClient}=require('./hosted/client.cjs');
const {advertised,sync,summarize}=require('./fixture.cjs');
const NOTICE='fixture-read-only-v1';
const FIELDS=['account names and types','transaction dates, categories and amounts'];
const institutionIds=new Set(advertised.map(bank=>bank.id));
class HttpError extends Error{
  constructor(status,code){super(code);this.status=status;}
}
const fail=(status,code)=>{throw new HttpError(status,code);};
const found=(value,code='not_found')=>value??fail(404,code);
const time=()=>Date.now();
const stamp=()=>new Date().toISOString();
function event(data,type,meta={}){
  data.events.push({type,at:stamp(),...meta});
  if(data.events.length>100) data.events.shift();
}
async function body(req){
  if(req.headers['content-type']?.split(';')[0]!=='application/json') fail(415,'json_required');
  let size=0; const chunks=[];
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;
    if(size>2048){req.resume();fail(413,'body_too_large');}
    chunks.push(chunk);
  }
  let data;
  try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'invalid_json');}
  if(!data||typeof data!=='object'||Array.isArray(data)) fail(400,'invalid_body');
  return data;
}
function expectKeys(input,keys){if(Object.keys(input).length!==keys.length || keys.some(k=>!Object.hasOwn(input,k))) fail(400,'unexpected_fields');}
const publicConnection=c=>({id:c.id,institutionId:c.institutionId,state:c.snapshot?.status??'not_synced',through:c.snapshot?.sourceThrough??null,
  syncedAt:c.syncedAt??null,revision:c.snapshot?.revision??0});
function createBackend({filename=':memory:',sandbox=null}={}){
  const store=openStore(filename);
  const vault=sandbox&&createVault(sandbox.filename,sandbox.key);
  const hosted=vault&&createFlow(vault,sandbox.api);

  async function handle(req){
    const {method,headers}=req;
    if (!/^127\.0\.0\.1(?::\d{1,5})?$/.test(headers.host??'') || headers.origin) fail(403,'loopback_cli_only');
    if(!req.url?.startsWith('/')||req.url.startsWith('//')) fail(400,'invalid_path');
    const url=new URL(req.url,'http://127.0.0.1');
    if(url.search) fail(400,'query_not_supported');
    const path=url.pathname;
    if(method==='GET'&&path==='/health') return [200,{status:'ok',mode:'fixture-only',moneyMovement:false}];
    if(method==='POST'&&path==='/v1/sessions'){
      expectKeys(await body(req),[]);
      return [201,store.issue(time())];
    }
    const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(headers.authorization??'')?.[1];
    const requireOwner=()=>token&&store.authenticate(token,time())||fail(401,'session_required');
    const owner=requireOwner();
    if(path.startsWith('/v1/sandbox/')){
      if(!hosted)fail(404,'not_found');
      const sandboxPath=path.slice('/v1/sandbox'.length);
      if(method==='GET'&&sandboxPath==='/notice')return [200,{version:hostedNotice,mode:'plaid-sandbox-only',purpose:'Connect a fictional bank through Plaid Sandbox. Read USD checking, savings and credit-card accounts and transactions only.',moneyMovement:false}];
      if(method==='POST'&&sandboxPath==='/attempts'){
        const input=await body(req);
        expectKeys(input,Object.hasOwn(input,'connectionId')?['accepted','noticeVersion','connectionId']:['accepted','noticeVersion']);
        if(Object.hasOwn(input,'connectionId')&&(typeof input.connectionId!=='string'||!/^[-0-9a-f]{36}$/.test(input.connectionId)))fail(400,'invalid_connection_id');
        return [201,await hosted.begin(requireOwner(),input)];
      }
      if(method==='GET'&&sandboxPath==='/attempts')return [200,{attempts:hosted.attempts(owner)}];
      const a=/^\/attempts\/([0-9a-f-]{36})(?:\/(finish))?$/.exec(sandboxPath);
      if(a&&a[2]&&method==='POST'){
        expectKeys(await body(req),[]);
        return [200,await hosted.finish(requireOwner(),a[1])];
      }
      if(a&&!a[2]&&method==='DELETE')return [200,hosted.cancel(owner,a[1])];
      if(method==='GET'&&sandboxPath==='/connections')return [200,{connections:hosted.list(owner)}];
      const c=/^\/connections\/([0-9a-f-]{36})(?:\/(sync))?$/.exec(sandboxPath);
      if(c){
        if(method==='POST'&&c[2]){
          expectKeys(await body(req),[]);
          return [200,await hosted.sync(requireOwner(),c[1])];
        }
        if(method==='GET'&&!c[2])return [200,hosted.rows(owner,c[1])];
        if(method==='DELETE'&&!c[2]){
          const result=await hosted.disconnect(owner,c[1]);
          return [result.providerRemoval==='confirmed'?200:202,result];
        }
      }
      fail(404,'not_found');
    }
    if(method==='GET'&&path==='/v1/institutions') return [200,{mode:'fixture-only',institutions:advertised.map(({id,name})=>({id,name,fictional:true}))}];
    if(method==='GET'&&path==='/v1/consent-notice') return [200,{version:NOTICE,fields:FIELDS,purpose:'Show a fictional read-only account and transaction overview.',moneyMovement:false}];
    if(method==='POST'&&path==='/v1/consents'){
      const input=await body(req); expectKeys(input,['institutionId','noticeVersion','accepted']);
      if(!institutionIds.has(input.institutionId)||input.noticeVersion!==NOTICE||input.accepted!==true) fail(400,'explicit_current_consent_required');
      const result=store.change(requireOwner(),data=>{
        const existing=data.consents.find(x=>x.institutionId===input.institutionId&&x.revokedAt===null);
        if(existing) return [200,existing];
        if(data.consents.length>=60) fail(409,'fixture_limit_reached');
        const receipt={id:randomUUID(),institutionId:input.institutionId,noticeVersion:NOTICE,fields:FIELDS,acceptedAt:stamp(),revokedAt:null};
        data.consents.push(receipt);event(data,'consent_accepted',{consentId:receipt.id});
        return [201,receipt];
      });
      return result;
    }
    if(method==='GET'&&path==='/v1/consents') return [200,{receipts:store.read(owner).consents}];
    if(method==='POST'&&path==='/v1/connections'){
      const input=await body(req); expectKeys(input,['consentId']);
      return store.change(requireOwner(),data=>{
        const consent=found(data.consents.find(x=>x.id===input.consentId));
        if(consent.revokedAt!==null) fail(409,'consent_revoked');
        const existing=data.connections.find(x=>x.consentId===consent.id);
        if(existing) return [200,publicConnection(existing)];
        const c={id:randomUUID(),institutionId:consent.institutionId,consentId:consent.id,snapshot:null};
        data.connections.push(c);event(data,'connection_created',{connectionId:c.id});
        return [201,publicConnection(c)];
      });
    }
    if(method==='GET'&&path==='/v1/connections') return [200,{connections:store.read(owner).connections.map(publicConnection)}];
    const match=/^\/v1\/connections\/([0-9a-f-]{36})(?:\/(sync|accounts|transactions))?$/.exec(path);
    if(match){
      const [,id,part]=match;
      if(method==='POST'&&part==='sync'){
        expectKeys(await body(req),[]);
        return store.change(requireOwner(),data=>{
          const c=found(data.connections.find(x=>x.id===id));
          const consent=found(data.consents.find(x=>x.id===c.consentId&&x.revokedAt===null));
          c.snapshot=sync(consent.institutionId,c.snapshot?.revision??0);c.syncedAt=stamp();
          event(data,'connection_synced',{connectionId:id,revision:c.snapshot.revision});
          return [200,publicConnection(c)];
        });
      }
      if(method==='GET'&&(part==='accounts'||part==='transactions')){
        const c=found(store.read(owner).connections.find(x=>x.id===id));
        if(!c.snapshot) fail(409,'first_sync_required');
        return [200,{...publicConnection(c),[part]:c.snapshot[part].map(({transferRef,...row})=>row)}];
      }
      if(method==='DELETE'&&!part){
        return store.change(owner,data=>{
          const c=found(data.connections.find(x=>x.id===id));
          found(data.consents.find(x=>x.id===c.consentId)).revokedAt=stamp();
          data.connections=data.connections.filter(x=>x.id!==id);
          event(data,'connection_disconnected',{connectionId:id,consentId:c.consentId});
          return [200,{connectionId:id,disconnected:true,financialRowsRemoved:true}];
        });
      }
    }
    const revoke=/^\/v1\/consents\/([0-9a-f-]{36})$/.exec(path);
    if(method==='DELETE'&&revoke){
      return store.change(owner,data=>{
        const receipt=found(data.consents.find(x=>x.id===revoke[1]));
        if(!receipt.revokedAt){
          receipt.revokedAt=stamp();
          data.connections=data.connections.filter(x=>x.consentId!==receipt.id);
          event(data,'consent_revoked',{consentId:receipt.id});
        }
        return [200,receipt];
      });
    }
    if(method==='GET'&&path==='/v1/cash-flow') return [200,summarize(store.read(owner).connections)];
    if(method==='GET'&&path==='/v1/privacy/export'){
      const data=store.read(owner);
      return [200,{mode:'fixture-only',...(hosted?{sandbox:hosted.export(owner)}:{}),receipts:data.consents,events:data.events,
        connections:data.connections.map(c=>({...publicConnection(c),accounts:c.snapshot?.accounts??[],
          transactions:c.snapshot?.transactions.map(({transferRef,...row})=>row)??[]}))}];
    }
    if(method==='DELETE'&&path==='/v1/privacy/data'){
      if(hosted){hosted.assertErasable(owner);hosted.erase(owner);}
      store.remove(owner);
      return [200,{deleted:true,scope:'this fixture profile and session'}];
    }
    fail(404,'not_found');
  }
  const server=createServer({requestTimeout:5000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
    let status,data;
    try{[status,data]=await handle(req);}
    catch(error){status=error instanceof HttpError||error.exposeHosted===true?error.status:500;data={error: status===500?'internal_error':error.message};}
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'});
    res.end(JSON.stringify(data));
  });
  server.maxConnections=30;
  server.once('close',()=>{store.close();vault?.close();});
  return server;
}
if(require.main===module){
  process.umask(0o077);
  const {port,filename,sandbox:config}=backendConfig(process.env);
  const sandbox=config&&{filename:config.filename,key:config.key,api:hostedClient(config.credentials)};
  const server=createBackend({filename,sandbox});
  server.listen(port,'127.0.0.1',()=>console.log(`Local development API listening on http://127.0.0.1:${port}`));
}
module.exports={createBackend};
