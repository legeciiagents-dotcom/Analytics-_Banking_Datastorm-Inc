'use strict';
const {once}=require('node:events');
const {createBackend}=require('./server.cjs');
async function run(){
  const server=createBackend();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  let token;
  async function request(method,path,input){
    const headers={};
    if(token)headers.Authorization='Bearer '+token;
    if(input!==undefined)headers['Content-Type']='application/json';
    const response=await fetch(base+path,{method,headers,body:input===undefined?undefined:JSON.stringify(input)});
    const out=await response.json();
    if(!response.ok)throw Error('Workflow step failed: '+path+' ('+response.status+')');
    return out;
  }
  try{
    token=(await request('POST','/v1/sessions',{})).token;
    const notice=await request('GET','/v1/consent-notice');
    const summary=[];
    for(const institution of ['harbor','orbit']){
      const receipt=await request('POST','/v1/consents',{institutionId:institution,noticeVersion:notice.version,accepted:true});
      const c=await request('POST','/v1/connections',{consentId:receipt.id});
      const current=await request('POST','/v1/connections/'+c.id+'/sync',{});
      const accounts=await request('GET','/v1/connections/'+c.id+'/accounts');
      summary.push({id:c.id,institution,accountCount:accounts.accounts.length,sourceThrough:current.through});
    }
    const flow=await request('GET','/v1/cash-flow');
    if(flow.status!=='ready')throw Error('Fixture comparison not ready.');
    const deletedConnection=await request('DELETE','/v1/connections/'+summary[1].id);
    const exported=await request('GET','/v1/privacy/export');
    const deletion=await request('DELETE','/v1/privacy/data');
    console.log(JSON.stringify({mode:'fixture-only',institutions:summary.map(({id,...safe})=>safe),comparisonChangeCents:flow.changeCents,
      matchedTransferPairs:flow.matchedTransferPairCount,comparisonDrivers:flow.drivers.length,disconnectConfirmed:deletedConnection.disconnected,
      remainingConnectionsAtExport:exported.connections.length,profileDeleted:deletion.deleted},null,2));
  }finally{await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
}
run().catch(err=>{console.error(err.message);process.exitCode=1;});
