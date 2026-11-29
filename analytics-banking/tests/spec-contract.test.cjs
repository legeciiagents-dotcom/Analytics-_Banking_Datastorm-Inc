'use strict';
const {readFileSync}=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const read=p=>readFileSync(path.resolve(__dirname,'..',p),'utf8');
const api=JSON.parse(read('spec/openapi.dev.json'));
const events=JSON.parse(read('spec/asyncapi.target.json'));
function resolve(doc,ref){
  assert.ok(ref.startsWith('#/'));
  return ref.slice(2).split('/').reduce((p,k)=>p?.[k.replace(/~1/g,'/').replace(/~0/g,'~')],doc);
}
function eachRef(doc,node=doc){
  if(!node || typeof node!=='object') return;
  if(node.$ref) assert.ok(resolve(doc,node.$ref),node.$ref);
  for(const child of Object.values(node)) eachRef(doc,child);
}
test('local HTTP contract covers all 25 handlers without undocumented auth or request bodies',()=>{
  const operations=Object.values(api.paths).flatMap(Object.entries);
  const ids=operations.map(([,o])=>o.operationId);
  assert.equal(ids.length,25);
  assert.equal(new Set(ids).size,25);
  assert.equal(operations.filter(([,o])=>!o.security.length).length,2);
  for(const [verb,o] of operations){
    assert.equal(!!o.requestBody,verb==='post');
    assert.ok(Object.keys(o.responses).some(s=>/^2/.test(s)));
    for(const response of Object.values(o.responses)){
      const r=response.$ref?resolve(api,response.$ref):response;
      assert.ok(r.content['application/json'].schema);
    }
  }
  assert.ok(api.paths['/v1/sandbox/connections/{id}'].delete.responses['202']);
  assert.equal(api.components.securitySchemes.localBearer.bearerFormat,undefined);
  eachRef(api);
});
test('AsyncAPI operations resolve to documented lifecycle and restricted DLQ channels',()=>{
  assert.equal(events.asyncapi,'3.0.0');
  assert.equal(Object.keys(events.channels).length,2);
  assert.equal(Object.keys(events.operations).length,4);
  eachRef(events);
  const fail=events.components.messages.DeadLetter.payload;
  assert.ok(fail.required.includes('originalEventId'));
  assert.equal(fail.additionalProperties,false);
});
