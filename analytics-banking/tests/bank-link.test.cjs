'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createAdapter} = require('../prototype/bank-link/adapter.cjs');
const {comparison} = require('../prototype/bank-link/demo.js');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
function stub({badToken=false, fail=null, retry=false}={}) {
  const calls = [];
  let sync=0;
  const adapter = createAdapter({clientId:'mock-id',secret:'mock-secret',fetchFn:async (url,opts)=>{
    const u=new URL(url), path=u.pathname; calls.push(path);
    assert.equal(u.origin,'https://sandbox.plaid.com');
    assert.equal(opts.redirect,'error');
    const body=JSON.parse(opts.body);
    if (fail===path) return {ok:false};
    switch(path){
      case '/sandbox/public_token/create': assert.deepEqual(body.initial_products,['transactions']); return {ok:true,json:async()=>({public_token:badToken?'public-production-example':'public-sandbox-example'})};
      case '/item/public_token/exchange': return {ok:true,json:async()=>({access_token:'access-sandbox-example'})};
      case '/accounts/get': return {ok:true,json:async()=>({accounts:[{account_id:'not-in-output'}]})};
      case '/transactions/sync':
        ++sync;
        if (retry && sync===1) return {ok:true,json:async()=>({added:[],has_more:false,next_cursor:'initial'})};
        return {ok:true,json:async()=>({added:[{transaction_id:'not-in-output'}],has_more:false,next_cursor:'final'})};
      case '/item/remove': return {ok:true,json:async()=>({removed:true})};
      default: assert.fail('unexpected endpoint');
    }
  }});
  return {adapter,calls};
}
test('sandbox connector returns only counts and removes its temporary item', async()=>{
  const {adapter,calls}=stub();
  assert.deepEqual(await adapter.checkConnection(),{accountCount:1,addedTransactionCount:1,disconnected:true});
  assert.deepEqual(calls,['/sandbox/public_token/create','/item/public_token/exchange','/accounts/get','/transactions/sync','/item/remove']);
});
test('non-sandbox token is refused before exchange', async()=>{
  const {adapter,calls}=stub({badToken:true});
  await assert.rejects(adapter.checkConnection(),/sandbox public token/);
  assert.equal(calls.length,1);
});
test('failed reads still trigger cleanup', async()=>{
  const {adapter,calls}=stub({fail:'/accounts/get'});
  await assert.rejects(adapter.checkConnection(),/accounts\/get/);
  assert.equal(calls.at(-1),'/item/remove');
});
test('failed cleanup never reports successful disconnect', async()=>{
  const {adapter}=stub({fail:'/item/remove'});
  await assert.rejects(adapter.checkConnection(),/cleanup not confirmed/);
});
test('initial empty results retry while synthetic history is prepared', async()=>{
  const {adapter,calls}=stub({retry:true});
  await adapter.checkConnection({wait:async()=>{}});
  assert.equal(calls.filter(p=>p==='/transactions/sync').length,2);
});
test('comparison reconciles both institutions and suppresses stale totals', ()=>{
  assert.equal(comparison(['harbor','orbit']).reduce((sum,x)=>sum+x.cents,0),2200);
  assert.equal(comparison(['harbor','nova']),null);
  assert.equal(comparison([]),null);
});
test('local UI requires consent, supports two connections, suppresses stale data and disconnects', ()=>{
  const element=()=>({children:[], handlers:{}, textContent:'', addEventListener(k,v){this.handlers[k]=v;}, append(...x){this.children.push(...x);},replaceChildren(){this.children=[];},focus(){},setAttribute(){}});
  const ids=Object.fromEntries(['connect','institution','consent','connections','drivers','total','status'].map(x=>[x,element()]));
  vm.runInNewContext(readFileSync('prototype/bank-link/demo.js','utf8'),{document:{getElementById:k=>ids[k],createElement:element},Intl});
  const submit=(bank,consent)=>{ids.institution.value=bank;ids.consent.checked=consent;ids.connect.handlers.submit({preventDefault(){}});};
  submit('harbor',false);assert.match(ids.total.textContent,/Connect a fictional/);
  submit('harbor',true);submit('orbit',true);assert.match(ids.total.textContent,/\+\$22\.00/);
  submit('orbit',true);assert.equal(ids.connections.children.length,2);
  submit('nova',true);assert.match(ids.total.textContent,/stale/);
  ids.connections.children.at(-1).children.at(-1).handlers.click();
  assert.match(ids.total.textContent,/\+\$22\.00/);
  ids.connections.children.at(-1).children.at(-1).handlers.click();
  assert.match(ids.total.textContent,/\+\$78\.00/);
});
