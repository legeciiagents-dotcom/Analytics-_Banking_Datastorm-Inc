'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {mkdtempSync,readFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {createBackend}=require('../backend/server.cjs');
const {client}=require('../backend/hosted/client.cjs');
const noticeVersion='plaid-sandbox-transactions-v1';
const P='/v1/sandbox';
async function harness(t){
  const dir=mkdtempSync(join(tmpdir(),'ab-hosted-'));
  const key=Buffer.alloc(32,69), vaultFile=join(dir,'vault.sqlite');
  const seen=[], gate={finished:false,remove:false,readWait:null,itemHealthy:true,update:false,changes:0,historyPending:false};
  const tx=(id,acct='a',pending=false)=>({transaction_id:id,account_id:acct,iso_currency_code:'USD',amount:22.23,date:'2026-11-25',pending,merchant_name:'never persist',personal_finance_category:{primary:'FOOD'}});
  const api=client({clientId:'mock-id',secret:'mock-secret',fetchFn:async(url,opt)=>{
    const path=new URL(url).pathname, body=JSON.parse(opt.body);seen.push([path,body]);
    assert.equal(new URL(url).origin,'https://sandbox.plaid.com');
    const ok=json=>({ok:true,json:async()=>json});
    const bad=()=>({ok:false,json:async()=>({error_code:'FAKE'})});
    if(path==='/link/token/create'){
      gate.update=!!body.access_token;
      return ok({link_token:'link-sandbox-secret',hosted_link_url:'https://secure.plaid.com/hl/mock',expiration:'2090-01-01T01:01Z'});
    }
    if(path==='/link/token/get')return ok({link_token:body.link_token,link_sessions:!gate.finished?[]:[{finished_at:'2026-11-27T10:30Z',
      ...(gate.update?{events:[{event_name:'HANDOFF'}]}:{results:{item_add_results:[{institution:{institution_id:'ins_test'},public_token:'public-sandbox-secret'}]}})}]});
    if(path==='/item/public_token/exchange')return ok({item_id:'provider-item',access_token:'access-sandbox-secret'});
    if(path==='/item/get')return ok({item:{item_id:'provider-item',error:gate.itemHealthy?null:{error_code:'ITEM_LOGIN_REQUIRED'}},status:{transactions:{last_successful_update:new Date().toISOString()}}});
    if(path==='/accounts/get')return ok({accounts:[
      {account_id:'a',name:'Sample',type:'depository',subtype:'checking',balances:{iso_currency_code:'USD',current:321},mask:'1234'},
      {account_id:'b',name:'Unsupported',type:'investment',subtype:'brokerage',balances:{iso_currency_code:'USD'}}
    ]});
    if(path==='/transactions/sync'){
      if(gate.readWait)await gate.readWait();
      if(gate.historyPending)return ok({added:[],modified:[],removed:[],has_more:false,next_cursor:''});
      return gate.changes?ok({added:[{...tx('posted'),pending_transaction_id:'pending'}],modified:[{...tx('existing'),amount:15.25}],
        removed:[{transaction_id:'removed'}],has_more:false,next_cursor:'next'})
        :ok({added:[tx('pending','a',true),tx('existing'),tx('removed'),tx('ignored','b')],modified:[],removed:[],has_more:false,next_cursor:'first'});
    }
    if(path==='/item/remove')return gate.remove?ok({request_id:'removal-evidence'}):bad();
    assert.fail(path);
  }});
  let server;
  async function start(){server=createBackend({filename:join(dir,'fixture.sqlite'),sandbox:{api,key,filename:vaultFile}});server.listen(0,'127.0.0.1');await once(server,'listening');}
  async function stop(){await new Promise(resolve=>server.close(resolve));server=null;}
  await start();
  t.after(async()=>{if(server)await stop();rmSync(dir,{force:true,recursive:true});});
  async function req(method,path,token,input){
    const headers={};if(token)headers.Authorization='Bearer '+token;if(input!==undefined)headers['Content-Type']='application/json';
    const res=await fetch('http://127.0.0.1:'+server.address().port+path,{method,headers,body:input===undefined?undefined:JSON.stringify(input)});
    const result=await res.json(); assert.equal(res.headers.get('cache-control'),'no-store');return {status:res.status,result};
  }
  const owner=async()=>(await req('POST','/v1/sessions',null,{})).result.token;
  const begin=async(token,connectionId)=>req('POST',P+'/attempts',token,{accepted:true,noticeVersion,...(connectionId?{connectionId}:{})});
  const finish=async(token,id)=>req('POST',P+'/attempts/'+id+'/finish',token,{});
  return {gate,seen,req,owner,begin,finish,vaultFile,restart:async()=>{await stop();await start();}};
}
test('Hosted Link HTTP workflow: same owner only, same item reconnect, safe export and durable provider cleanup',async t=>{
  const h=await harness(t), user=await h.owner(), stranger=await h.owner();
  assert.equal((await h.req('GET',P+'/notice',user)).result.moneyMovement,false);
  assert.equal((await h.req('POST',P+'/attempts',user,{accepted:false,noticeVersion})).status,400);
  const a=(await h.begin(user)).result;
  assert.equal((await h.finish(stranger,a.attemptId)).status,404);
  assert.equal((await h.finish(user,a.attemptId)).result.status,'not_confirmed');
  h.gate.finished=true;
  const c=(await h.finish(user,a.attemptId)).result;
  assert.equal((await h.finish(user,a.attemptId)).result.id,c.id);
  assert.equal(h.seen.filter(x=>x[0]==='/item/public_token/exchange').length,1);
  const route=P+'/connections/'+c.id;
  assert.equal((await h.req('POST',route+'/sync',stranger,{})).status,404);
  assert.equal((await h.req('POST',route+'/sync',user,{})).result.transactionCount,3);
  h.gate.changes++;
  assert.equal((await h.req('POST',route+'/sync',user,{})).result.transactionCount,2);
  const rows=(await h.req('GET',route,user)).result;
  assert.deepEqual(rows.transactions.map(r=>r.id).sort(),['existing','posted']);
  assert.equal(rows.transactions.find(r=>r.id==='existing').cents,-1525);
  for(const text of ['never persist','1234','access-sandbox','provider-item','321'])assert.equal(JSON.stringify(rows).includes(text),false);
  const reconnect=(await h.begin(user,c.id)).result;
  assert.equal((await h.req('GET',route,user)).status,409);
  h.gate.itemHealthy=false;
  assert.equal((await h.finish(user,reconnect.attemptId)).status,409);
  h.gate.itemHealthy=true;
  assert.equal((await h.finish(user,reconnect.attemptId)).result.id,c.id);
  assert.equal(h.seen.filter(x=>x[0]==='/item/public_token/exchange').length,1);
  assert.equal((await h.req('DELETE','/v1/privacy/data',user)).status,409);
  assert.equal((await h.req('DELETE',route,user)).status,202);
  assert.equal((await h.req('GET',route,user)).status,404);
  assert.equal((await h.req('GET','/v1/privacy/export',user)).result.sandbox.length,0);
  assert.equal(readFileSync(h.vaultFile).includes('access-sandbox-secret'),false);
  await h.restart();
  assert.equal((await h.req('GET',P+'/connections',user)).result.connections[0].providerRemoval,'pending');
  h.gate.remove=true;
  assert.equal((await h.req('DELETE',route,user)).result.providerRemoval,'confirmed');
  assert.equal((await h.req('DELETE','/v1/privacy/data',user)).status,200);
  assert.equal((await h.req('GET',P+'/connections',user)).status,401);
});
test('disconnect denies a late provider sync write and abandonment never exchanges a token',async t=>{
  const h=await harness(t), user=await h.owner();
  const a=(await h.begin(user)).result;
  assert.equal((await h.req('DELETE',P+'/attempts/'+a.attemptId,user)).result.canceled,true);
  assert.equal((await h.finish(user,a.attemptId)).status,409);
  assert.ok(h.seen.every(x=>x[0]!=='/item/public_token/exchange'));
  h.gate.finished=true;
  const b=(await h.begin(user)).result;
  const c=(await h.finish(user,b.attemptId)).result;
  let entered,release;
  const started=new Promise(x=>{entered=x;});
  h.gate.readWait=()=>{entered();return new Promise(x=>{release=x;});};
  const route=P+'/connections/'+c.id;
  const syncing=h.req('POST',route+'/sync',user,{});
  await started;
  h.gate.remove=true;
  assert.equal((await h.req('DELETE',route,user)).result.providerRemoval,'confirmed');
  release();
  assert.equal((await syncing).status,404);
  assert.equal((await h.req('GET',route,user)).status,404);
});

test('initial missing history stays pending without freshness or cursor, then syncs on retry',async t=>{
  const h=await harness(t), user=await h.owner();
  const a=(await h.begin(user)).result;
  h.gate.finished=true; h.gate.historyPending=true;
  const c=(await h.finish(user,a.attemptId)).result, route=P+'/connections/'+c.id;
  const pending=await h.req('POST',route+'/sync',user,{});
  assert.equal(pending.status,200);assert.equal(pending.result.dataStatus,'history_pending');
  assert.equal(pending.result.sourceUpdatedAt,null);assert.equal(pending.result.transactionCount,0);
  await h.restart();
  assert.equal((await h.req('GET',route,user)).result.dataStatus,'history_pending');
  h.gate.historyPending=false;
  assert.equal((await h.req('POST',route+'/sync',user,{})).result.transactionCount,3);
  assert.deepEqual(h.seen.filter(x=>x[0]==='/transactions/sync').map(x=>x[1].cursor),[undefined,undefined]);
  assert.equal((await h.req('GET',route,user)).result.dataStatus,'recent');
  h.gate.historyPending=true;
  assert.equal((await h.req('POST',route+'/sync',user,{})).status,502);
  assert.equal((await h.req('GET',route,user)).result.transactionCount,3);
});
