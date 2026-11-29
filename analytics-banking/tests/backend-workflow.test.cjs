'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once}=require('node:events');
const {mkdtempSync,rmSync,readFileSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {createBackend}=require('../backend/server.cjs');
async function start(filename){
  const server=createBackend({filename});
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const base=`http://127.0.0.1:${server.address().port}`;
  async function send(method,path,{token,input,headers={}}={}){
    const response=await fetch(base+path,{method,headers:{...headers,...(token?{Authorization:'Bearer '+token}:{}),...(input!==undefined?{'Content-Type':'application/json'}:{})},...(input!==undefined?{body:JSON.stringify(input)}:{})});
    assert.equal(response.headers.get('cache-control'),'no-store');
    return {status:response.status,data:await response.json()};
  }
  const close=()=>new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));
  return {send,close};
}
async function newUser(send){
  const result=await send('POST','/v1/sessions',{input:{}});assert.equal(result.status,201);return result.data.token;
}
async function createConsent(send,token,institutionId){
  const result=await send('POST','/v1/consents',{token,input:{institutionId,noticeVersion:'fixture-read-only-v1',accepted:true}});
  assert.equal(result.status,201);return result.data;
}
async function link(send,token,institutionId){
  const consent=await createConsent(send,token,institutionId);
  const options={token,input:{consentId:consent.id}};
  const result=await send('POST','/v1/connections',options); assert.equal(result.status,201);
  const replay=await send('POST','/v1/connections',options); assert.equal(replay.status,200);assert.equal(replay.data.id,result.data.id);
  assert.equal((await send('GET',`/v1/connections/${result.data.id}/accounts`,{token})).status,409);
  assert.equal((await send('POST',`/v1/connections/${result.data.id}/sync`,{token,input:{}})).status,200);
  return {...result.data,consentId:consent.id};
}
test('full read-only workflow, with equal month ranges, transaction evidence, stale withholding and privacy',async()=>{
  const {send,close}=await start();try{
    const token=await newUser(send);
    const other=await newUser(send);
    const get=(path)=>send('GET',path,{token});
    const change=(method,path,input)=>send(method,path,{token,input});
    assert.equal((await get('/v1/consent-notice')).data.moneyMovement,false);
    assert.equal((await change('POST','/v1/consents',{institutionId:'harbor',noticeVersion:'fixture-read-only-v1',accepted:false})).status,400);
    assert.equal((await change('POST','/v1/connections',{consentId:'none'})).status,404);
    const one=await link(send,token,'harbor');
    assert.equal((await get('/v1/cash-flow')).data.reason,'unreconciled_transfer');
    const two=await link(send,token,'orbit');
    assert.equal((await get(`/v1/connections/${one.id}/accounts`)).data.accounts.length,2);
    const first=(await get('/v1/cash-flow')).data;
    assert.equal(first.changeCents,2200);assert.equal(first.matchedTransferPairCount,2);assert.equal(first.pendingCount,1);
    assert.equal(first.drivers.reduce((sum,x)=>sum+x.changeCents,0),first.changeCents);
    assert.ok(first.drivers.every(x=>x.evidence.length));
    assert.equal((await change('POST',`/v1/connections/${two.id}/sync`,{})).data.revision,2);
    assert.equal((await change('POST',`/v1/connections/${two.id}/sync`,{})).data.revision,2);
    const second=(await get('/v1/cash-flow')).data; assert.equal(second.changeCents,1550);assert.equal(second.pendingCount,0);
    const rows=(await get(`/v1/connections/${two.id}/transactions`)).data.transactions;
    assert.equal(rows.filter(x=>x.id==='posted-1').length,1);assert.ok(rows.every(x=>!('transferRef'in x)));
    assert.equal((await send('GET',`/v1/connections/${two.id}/transactions`,{token:other})).status,404);
    assert.equal((await send('DELETE',`/v1/connections/${two.id}`,{token:other})).status,404);
    assert.equal((await send('POST','/v1/connections',{token:other,input:{consentId:one.consentId}})).status,404);
    const stale=await link(send,token,'nova');
    assert.equal((await get('/v1/cash-flow')).data.reason,'stale_or_unsynced_connection');
    assert.equal((await change('DELETE',`/v1/connections/${stale.id}`)).data.financialRowsRemoved,true);
    assert.equal((await get('/v1/cash-flow')).data.changeCents,1550);
    assert.equal((await change('DELETE',`/v1/consents/${two.consentId}`)).status,200);
    assert.equal((await change('POST',`/v1/connections/${two.id}/sync`,{})).status,404);
    assert.equal((await change('POST','/v1/connections',{consentId:two.consentId})).status,409);
    assert.deepEqual((await get('/v1/privacy/export')).data.connections.map(x=>x.id),[one.id]);
    assert.equal((await change('DELETE','/v1/privacy/data')).data.deleted,true);
    assert.equal((await get('/v1/privacy/export')).status,401);
    assert.equal((await send('GET','/v1/privacy/export',{token:other})).status,200);
  }finally{await close();}
});
test('state survives restart without persisting the raw bearer; deletion survives restart',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'ab-fixture-')), filename=join(dir,'fixture.sqlite');
  let server;
  try{
    server=await start(filename);
    const token=await newUser(server.send);
    await link(server.send,token,'harbor');
    await server.close();server=null;
    assert.equal(readFileSync(filename).includes(token),false);
    server=await start(filename);
    assert.equal((await server.send('GET','/v1/connections',{token})).data.connections.length,1);
    await server.send('DELETE','/v1/privacy/data',{token});
    await server.close();server=null;
    server=await start(filename);
    assert.equal((await server.send('GET','/v1/connections',{token})).status,401);
  }finally{if(server)await server.close();rmSync(dir,{recursive:true,force:true});}
});
test('missing session, browser/cross-origin use and money movement are refused',async()=>{
  const {send,close}=await start();try{
    assert.equal((await send('GET','/v1/connections')).status,401);
    assert.equal((await send('GET','/health',{headers:{Origin:'https://example.invalid'}})).status,403);
    const token=await newUser(send);
    for(const path of ['/v1/transfers','/v1/payment','/v1/payees','/v1/deposits']) assert.equal((await send('POST',path,{token,input:{}})).status,404);
    assert.equal((await send('POST','/v1/consents',{token,input:{institutionId:'harbor',noticeVersion:'fixture-read-only-v1',accepted:true,password:'not-allowed'}})).status,400);
    assert.equal((await send('POST','/v1/sessions',{input:{extra:'x'.repeat(2048)}})).status,413);
    assert.equal((await send('GET','/health')).data.mode,'fixture-only');
  }finally{await close();}
});
