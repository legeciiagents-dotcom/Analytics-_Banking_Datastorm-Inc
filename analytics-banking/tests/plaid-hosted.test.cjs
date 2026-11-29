'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {client}=require('../backend/hosted/client.cjs');
const linkToken='link-sandbox-sample', publicToken='public-sandbox-sample', accessToken='access-sandbox-sample';
function fake(handler){
  return client({clientId:'fixture-id',secret:'fixture-secret',fetchFn:async(url,opts)=>{
    assert.equal(new URL(url).origin,'https://sandbox.plaid.com');
    assert.equal(opts.redirect,'error');
    const [ok,body]=handler(new URL(url).pathname,JSON.parse(opts.body));
    return {ok,json:async()=>body};
  }});
}
test('creation only requests transactions; update uses same access token without payment scopes',async()=>{
  const seen=[];
  const api=fake((path,input)=>{assert.equal(path,'/link/token/create'); seen.push(input);return[true,{link_token:linkToken,hosted_link_url:'https://secure.plaid.com/hl/test',expiration:'2090-01-01T01:01Z'}]});
  assert.equal((await api.start({owner:'owner-id'})).linkToken,linkToken);
  await api.start({owner:'owner-id',existingToken:accessToken});
  assert.deepEqual(seen[0].products,['transactions']);assert.equal(seen[1].access_token,accessToken);
  assert.equal('products' in seen[1],false);assert.ok(seen.every(x=>!x.webhook&&!x.redirect_uri));
});
test('incomplete response does not create an item; completed response requires one sandbox token',async()=>{
  const result={institution:{institution_id:'ins_test'},public_token:publicToken};
  let sessions=[{finished_at:'2026-01-01',results:{item_add_results:[]}}];
  const api=fake((path,input)=>{assert.equal(path,'/link/token/get');assert.equal(input.link_token,linkToken);return[true,{link_token:linkToken,link_sessions:sessions}]});
  assert.deepEqual(await api.inspect({linkToken}),{status:'not_confirmed'});
  sessions=[{finished_at:'2026-01-01',results:{item_add_results:[result]}}];
  assert.deepEqual(await api.inspect({linkToken}),{status:'ready_for_exchange',institutionId:'ins_test',publicToken});
  sessions[0].results.item_add_results.push(result);
  await assert.rejects(()=>api.inspect({linkToken}),/EXPECTED_SINGLE_ITEM/);
});
test('batch restarts from original cursor after mutation and returns ordered final pages',async()=>{
  const requests=[];
  const api=fake((path,{cursor})=>{
    assert.equal(path,'/transactions/sync');
    requests.push(cursor);
    if(requests.length===2)return[false,{error_code:'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION'}];
    const c=requests.length===1?'abandoned':requests.length===3?'kept':'final';
    return [true,{added:[{transaction_id:c}],modified:[],removed:requests.length===4?[{transaction_id:'removed'}]:[],next_cursor:c,has_more:requests.length<4}];
  });
  const r=await api.readBatch({accessToken,startCursor:'start'});
  assert.deepEqual(requests,['start','abandoned','start','kept']);assert.equal(r.nextCursor,'final');
  assert.deepEqual(r.pages.map(p=>p.added[0].transaction_id),['kept','final']);
  assert.equal(r.pages[1].removed[0].transaction_id,'removed');
});
test('rejects alternate environment tokens and non-provider Hosted Link domains',async()=>{
  const api=fake(()=>[true,{link_token:linkToken,hosted_link_url:'https://plaid.example/hl/test',expiration:'2090-01-01T01:01Z'}]);
  await assert.rejects(()=>api.exchange('public-production-x'),/Sandbox-only/);
  await assert.rejects(()=>api.start({owner:'owner-id'}),/UNEXPECTED_HOSTED_URL/);
});
test('empty cursor is accepted only as an empty unpaginated initial response',async()=>{
  const empty={added:[],modified:[],removed:[],has_more:false,next_cursor:''};
  let state=empty;
  const api=fake(()=>[true,state]);
  assert.deepEqual(await api.readBatch({accessToken}),{historyPending:true});
  await assert.rejects(()=>api.readBatch({accessToken,startCursor:'existing'}),/INVALID_SYNC_PAGE/);
  state={...empty,added:[{transaction_id:'x'}]};
  await assert.rejects(()=>api.readBatch({accessToken}),/INVALID_SYNC_PAGE/);
  state={...empty,has_more:true};
  await assert.rejects(()=>api.readBatch({accessToken}),/INVALID_SYNC_PAGE/);
  let calls=0;
  const paginated=fake(()=>[true,++calls===1?{...empty,next_cursor:'next',has_more:true}:empty]);
  await assert.rejects(()=>paginated.readBatch({accessToken}),/INVALID_SYNC_PAGE/);
});
