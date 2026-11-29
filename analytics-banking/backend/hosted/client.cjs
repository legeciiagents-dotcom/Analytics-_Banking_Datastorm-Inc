'use strict';
const tokenOf=(value,prefix)=>{
  if(typeof value!=='string'||!value.startsWith(prefix+'-sandbox-')||value.length>512) throw Error('Expected a Sandbox-only token.');
  return value;
};
const fail=code=>Object.assign(Error(code),{code,status:502,exposeHosted:true});
const SANDBOX='https://sandbox.plaid.com';
function client({clientId,secret,fetchFn=fetch}){
  if(!clientId||!secret)throw Error('Sandbox credentials are missing.');
  // Private helper; caller cannot select an upload target or arbitrary endpoint.
  async function post(path,input){
    const res=await fetchFn(SANDBOX+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),
      headers:{'Content-Type':'application/json','PLAID-CLIENT-ID':clientId,'PLAID-SECRET':secret,'Plaid-Version':'2020-09-14'},body:JSON.stringify(input)})
      .catch(()=>{throw fail('PROVIDER_UNREACHABLE');});
    let output;
    try{output=await res.json();}catch{throw fail('PROVIDER_INVALID_RESPONSE');}
    if(!res.ok)throw fail(output.error_code==='TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION'?'SYNC_RESTART_REQUIRED':'PROVIDER_REFUSED');
    return output;
  }
  return {
    async start({owner,existingToken=null}){
      if(typeof owner!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(owner))throw Error('Expected an internal owner ID.');
      const r=await post('/link/token/create',{client_name:'Analytics Connection Sandbox',language:'en',country_codes:['US'],
        user:{client_user_id:owner},hosted_link:{url_lifetime_seconds:900},
        ...(existingToken?{access_token:tokenOf(existingToken,'access')}:{products:['transactions']})});
      const hosted=new URL(r.hosted_link_url);
      if(hosted.origin!=='https://secure.plaid.com'||hosted.username||hosted.password||!hosted.pathname.startsWith('/hl/'))throw fail('UNEXPECTED_HOSTED_URL');
      if(!Number.isFinite(Date.parse(r.expiration)))throw fail('MISSING_EXPIRATION');
      return {url:hosted.href,linkToken:tokenOf(r.link_token,'link'),expiresAt:r.expiration};
    },
    async inspect({linkToken,reconnect=false}){
      const expected=tokenOf(linkToken,'link');
      const r=await post('/link/token/get',{link_token:expected});
      if(r.link_token!==expected || !Array.isArray(r.link_sessions))throw fail('UNEXPECTED_LINK_SESSION');
      if(reconnect){
        const completed=r.link_sessions.filter(s=>s.finished_at&&(s.on_success||s.events?.some(e=>e.event_name==='HANDOFF')));
        if(completed.length>1)throw fail('UNEXPECTED_LINK_SESSION');
        return {status:completed.length?'reconnect_finished':'not_confirmed'};
      }
      const completed=r.link_sessions.filter(s=>s.finished_at&&s.results?.item_add_results?.length);
      if(!completed.length)return {status:'not_confirmed'};
      if(completed.length!==1||completed[0].results.item_add_results.length!==1)throw fail('EXPECTED_SINGLE_ITEM');
      const result=completed[0].results.item_add_results[0];
      if(!result?.institution?.institution_id)throw fail('MISSING_INSTITUTION');
      return {status:'ready_for_exchange',publicToken:tokenOf(result.public_token,'public'),institutionId:result.institution.institution_id};
    },
    async exchange(publicToken){
      const r=await post('/item/public_token/exchange',{public_token:tokenOf(publicToken,'public')});
      if(typeof r.item_id!=='string'||!r.item_id)throw fail('MISSING_ITEM_ID');
      return {itemId:r.item_id,accessToken:tokenOf(r.access_token,'access')};
    },
    async item(accessToken){
      const r=await post('/item/get',{access_token:tokenOf(accessToken,'access')});
      if(!r.item?.item_id||!Object.hasOwn(r.item,'error'))throw fail('INVALID_ITEM');
      return {itemId:r.item.item_id,healthy:r.item.error===null,through:r.status?.transactions?.last_successful_update??null};
    },
    async accounts(accessToken){
      const r=await post('/accounts/get',{access_token:tokenOf(accessToken,'access')});
      if(!Array.isArray(r.accounts)||r.accounts.length>100)throw fail('INVALID_ACCOUNTS');
      return r.accounts;
    },
    async removal(accessToken){
      const r=await post('/item/remove',{access_token:tokenOf(accessToken,'access')});
      if(typeof r.request_id!=='string'||!r.request_id)throw fail('REMOVAL_UNCONFIRMED');
      return {requestId:r.request_id};
    },
    async readBatch({accessToken,startCursor=null}){
      // No downstream state mutation until the caller commits the final cursor and entire batch.
      if(startCursor!==null&&typeof startCursor!=='string')throw fail('INVALID_CURSOR');
      for(let attempt=0;attempt<2;attempt++){
        const pages=[],seen=new Set(startCursor?[startCursor]:[]);
        let cursor=startCursor;
        try{
          for(let i=0;i<20;i++){
            const r=await post('/transactions/sync',{access_token:tokenOf(accessToken,'access'),count:100,...(cursor?{cursor}:{})});
            if(![r.added,r.modified,r.removed].every(Array.isArray)||typeof r.has_more!=='boolean'||typeof r.next_cursor!=='string')throw fail('INVALID_SYNC_PAGE');
            if(!r.next_cursor){
              if(i===0&&attempt===0&&startCursor===null&&!r.has_more&&[r.added,r.modified,r.removed].every(xs=>xs.length===0))
                return {historyPending:true};
              throw fail('INVALID_SYNC_PAGE');
            }
            pages.push({added:r.added,modified:r.modified,removed:r.removed});
            cursor=r.next_cursor;
            if(!r.has_more)return {pages,nextCursor:cursor};
            if(seen.has(cursor))throw fail('CURSOR_NOT_ADVANCING');seen.add(cursor);
          }
          throw fail('SYNC_PAGE_LIMIT');
        }catch(err){if(err.code!=='SYNC_RESTART_REQUIRED'||attempt===1)throw err;}
      }
    }
  };
}
module.exports={client};
