'use strict';
const {randomUUID}=require('node:crypto');
const notice='plaid-sandbox-transactions-v1';
const failure=(status,code)=>Object.assign(Error(code),{status,exposeHosted:true});
const find=(items,id)=>items.find(x=>x.id===id)??(()=>{throw failure(404,'not_found');})();
const record=(items,id)=>items.find(x=>x.id===id);
const live=c=>!c.disabled;
const open=a=>['starting','open','finishing','exchange_unconfirmed'].includes(a.state);
const expires=(now,remote)=>new Date(Math.min(now+900000,Date.parse(remote))).toISOString();
const visible=c=>({id:c.id,institutionId:c.institutionId,connected:!c.disabled,providerRemoval:c.removal??null,
  accountCount:c.accounts?.length??0,transactionCount:c.rows?.length??0,sourceUpdatedAt:c.sourceUpdatedAt??null,
  dataStatus:c.disabled?'disconnected':c.reconnecting?'reconnect_required':c.historyPending?'history_pending':c.sourceUpdatedAt&&Date.now()-Date.parse(c.sourceUpdatedAt)<48*3600000?'recent':'not_verified_recent'});
function normalizeAccounts(raw){
  return raw.filter(x=>x.balances?.iso_currency_code==='USD'&&
    ((x.type==='depository'&&['checking','savings'].includes(x.subtype))||(x.type==='credit'&&x.subtype==='credit card')))
    .map(x=>({id:x.account_id,name:String(x.name??'').slice(0,100),type:x.subtype}));
}
function normalizeRows(previous,pages,accounts){
  const selected=new Set(accounts.map(x=>x.id)), rows=new Map(previous.filter(x=>selected.has(x.accountId)).map(x=>[x.id,x]));
  for(const page of pages){
    for(const t of [...page.added,...page.modified]){
      if(typeof t.transaction_id!=='string'||!t.transaction_id)throw failure(502,'invalid_provider_row');
      rows.delete(t.transaction_id);
      if(!selected.has(t.account_id)||t.iso_currency_code!=='USD')continue;
      if(typeof t.amount!=='number'||!Number.isSafeInteger(Math.round(t.amount*100))||
        Math.abs(t.amount*100-Math.round(t.amount*100))>0.0001||!/^\d{4}-\d\d-\d\d$/.test(t.date)||typeof t.pending!=='boolean')throw failure(502,'invalid_provider_row');
      if(!t.pending&&t.pending_transaction_id)rows.delete(t.pending_transaction_id);
      rows.set(t.transaction_id,{id:t.transaction_id,accountId:t.account_id,date:t.date,cents:-Math.round(t.amount*100),
        pending:t.pending,category:String(t.personal_finance_category?.primary??'UNCLASSIFIED').slice(0,70)});
    }
    for(const t of page.removed)rows.delete(t.transaction_id);
  }
  if(rows.size>10000)throw failure(409,'sandbox_row_limit');
  return [...rows.values()];
}
function createFlow(vault,api,{now=Date.now}={}){
  const busy=new Set();
  const key=(owner,id)=>owner+':'+id;
  const protect=async(owner,id,fn)=>{
    const k=key(owner,id);
    if(busy.has(k))throw failure(409,'sandbox_operation_in_progress');
    busy.add(k);try{return await fn();}finally{busy.delete(k);}
  };
  const get=(owner,id)=>find(vault.read(owner).connections,id);
  const assertLive=c=>{if(!live(c))throw failure(404,'not_found');return c;};
  async function begin(owner,{accepted,noticeVersion,connectionId}){
    if(accepted!==true||noticeVersion!==notice)throw failure(400,'explicit_sandbox_consent_required');
    const id=randomUUID(), startedAt=new Date(now()).toISOString();
    const existing=vault.edit(owner,state=>{
      state.attempts=state.attempts.filter(x=>open(x)||now()-Date.parse(x.startedAt)<8*3600000);
      if(state.attempts.length>=40||state.connections.length>=12&&!connectionId)throw failure(409,'sandbox_record_limit');
      for(const x of state.attempts)if(x.state==='open'&&now()>=Date.parse(x.expiresAt)){x.state='expired';delete x.linkToken;}
      if(state.attempts.some(x=>open(x)&&(x.connectionId??null)===(connectionId??null)))throw failure(409,'sandbox_attempt_already_open');
      const c=connectionId?assertLive(find(state.connections,connectionId)):null;
      if(c){c.reconnecting=true;c.accounts=[];c.rows=[];c.cursor=null;c.sourceUpdatedAt=null;c.version++;}
      state.attempts.push({id,startedAt,state:'starting',connectionId:connectionId??null,noticeVersion});
      return c?.accessToken??null;
    });
    try{
      const session=await api.start({owner,existingToken:existing});
      vault.edit(owner,state=>{
        const a=find(state.attempts,id);
        if(a.state!=='starting')throw failure(409,'sandbox_attempt_closed');
        a.state='open';a.linkToken=session.linkToken;a.expiresAt=expires(now(),session.expiresAt);
      });
      return {attemptId:id,url:session.url,expiresAt:expires(now(),session.expiresAt)};
    }catch(err){
      vault.edit(owner,state=>{const a=find(state.attempts,id);if(a.state==='starting')a.state='failed';});
      throw err;
    }
  }
  async function finish(owner,id){
    return protect(owner,id,async()=>{
      const a=find(vault.read(owner).attempts,id);
      if(a.state==='complete')return visible(assertLive(get(owner,a.resultId)));
      if(a.state!=='open')throw failure(409,a.state==='exchange_unconfirmed'||a.state==='finishing'?'sandbox_exchange_unconfirmed':'sandbox_attempt_closed');
      if(now()>=Date.parse(a.expiresAt)){
        vault.edit(owner,s=>{const e=find(s.attempts,id);e.state='expired';delete e.linkToken;});
        throw failure(410,'sandbox_attempt_expired');
      }
      const reconnect=!!a.connectionId;
      const result=await api.inspect({linkToken:a.linkToken,reconnect});
      if(result.status==='not_confirmed')return {status:'not_confirmed'};
      if(reconnect){
        if(result.status!=='reconnect_finished')throw failure(502,'sandbox_reconnect_unconfirmed');
        const c=assertLive(get(owner,a.connectionId));
        const item=await api.item(c.accessToken);
        if(item.itemId!==c.itemId||!item.healthy)throw failure(409,'sandbox_reconnect_unconfirmed');
        return vault.edit(owner,s=>{
          const e=find(s.attempts,id), current=assertLive(find(s.connections,c.id));
          if(e.state!=='open'||current.version!==c.version)throw failure(409,'sandbox_attempt_changed');
          current.reconnecting=false;current.version++;e.state='complete';e.resultId=c.id;delete e.linkToken;
          return visible(current);
        });
      }
      if(result.status!=='ready_for_exchange')throw failure(502,'sandbox_link_unconfirmed');
      vault.edit(owner,s=>{
        const e=find(s.attempts,id);
        if(e.state!=='open')throw failure(409,'sandbox_attempt_closed');
        e.state='finishing';
      });
      try{
        const item=await api.exchange(result.publicToken);
        return vault.edit(owner,s=>{
          const e=find(s.attempts,id);
          const c={id:randomUUID(),version:0,itemId:item.itemId,accessToken:item.accessToken,institutionId:result.institutionId,
            receipt:{version:e.noticeVersion,acceptedAt:e.startedAt},accounts:[],rows:[],cursor:null,sourceUpdatedAt:null,disabled:false};
          s.connections.push(c);e.state='complete';e.resultId=c.id;delete e.linkToken;return visible(c);
        });
      }catch(err){vault.edit(owner,s=>{find(s.attempts,id).state='exchange_unconfirmed';});throw err;}
    });
  }
  async function sync(owner,id){
    return protect(owner,id,async()=>{
      const c=assertLive(get(owner,id));
      if(c.reconnecting)throw failure(409,'sandbox_reconnect_required');
      const item=await api.item(c.accessToken);
      if(item.itemId!==c.itemId||!item.healthy){
        vault.edit(owner,s=>{
          const current=assertLive(find(s.connections,id));
          if(current.version===c.version)Object.assign(current,{reconnecting:true,rows:[],accounts:[],cursor:null,sourceUpdatedAt:null,version:c.version+1});
        });
        throw failure(409,'sandbox_reconnect_required');
      }
      const accounts=normalizeAccounts(await api.accounts(c.accessToken));
      const batch=await api.readBatch({accessToken:c.accessToken,startCursor:c.cursor});
      const rows=batch.historyPending?null:normalizeRows(c.rows,batch.pages,accounts);
      return vault.edit(owner,s=>{
        const current=assertLive(find(s.connections,id));
        if(current.version!==c.version)throw failure(409,'sandbox_connection_changed');
        if(batch.historyPending){
          Object.assign(current,{historyPending:true,sourceUpdatedAt:null,version:c.version+1});
        } else {
          Object.assign(current,{accounts,rows,cursor:batch.nextCursor,historyPending:false,sourceUpdatedAt:Number.isFinite(Date.parse(item.through))?item.through:null,version:c.version+1});
        }
        return visible(current);
      });
    });
  }
  async function disconnect(owner,id){
    const current=vault.edit(owner,s=>{
      const c=find(s.connections,id);
      if(!c.disabled){Object.assign(c,{disabled:true,removal:'pending',rows:[],accounts:[],cursor:null,sourceUpdatedAt:null,version:c.version+1});
        for(const e of s.attempts)if(e.connectionId===id&&open(e)){e.state='canceled';delete e.linkToken;}}
      return c;
    });
    if(current.removal==='confirmed')return visible(current);
    return protect(owner,'remove-'+id,async()=>{
      try{
        const proof=await api.removal(current.accessToken);
        return vault.edit(owner,s=>{
          const c=find(s.connections,id);
          c.removal='confirmed';c.removalRequestId=proof.requestId;delete c.accessToken;return visible(c);
        });
      }catch{
        return {...visible(current),providerRemoval:'pending'};
      }
    });
  }
  return {begin,finish,sync,disconnect,list:owner=>vault.read(owner).connections.map(visible),
    cancel(owner,id){return vault.edit(owner,s=>{
      const a=find(s.attempts,id);
      if(a.state!=='open'&&a.state!=='starting')throw failure(409,'sandbox_attempt_not_cancelable');
      a.state='canceled';delete a.linkToken;return {canceled:true};
    });},
    rows(owner,id){const c=assertLive(get(owner,id));if(c.reconnecting)throw failure(409,'sandbox_reconnect_required');
      return {...visible(c),accounts:c.accounts,transactions:c.rows};},
    assertErasable(owner){const s=vault.read(owner);
      if(s.attempts.some(open)||s.connections.some(c=>c.removal!=='confirmed'))throw failure(409,'sandbox_disconnect_first');},
    attempts:owner=>vault.read(owner).attempts.map(({id,state,startedAt,expiresAt,connectionId})=>({id,state,startedAt,expiresAt,connectionId})),
    export:owner=>vault.read(owner).connections.filter(live).map(c=>({...visible(c),receipt:c.receipt,accounts:c.accounts,transactions:c.rows})),
    erase(owner){vault.remove(owner);}
  };
}
module.exports={createFlow,notice,normalizeRows};
