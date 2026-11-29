'use strict';
const advertised = [
  {id:'harbor',name:'Harbor Bank', accounts:[{id:'checking',name:'Everyday checking',type:'checking'},{id:'savings',name:'Reserve savings',type:'savings'}]},
  {id:'orbit',name:'Orbit Credit', accounts:[{id:'card',name:'Personal credit card',type:'credit-card'}]},
  {id:'nova',name:'Nova Credit Union', accounts:[{id:'checking',name:'Everyday checking',type:'checking'}]}
];
const periods = [{key:'prior',from:'2026-10-01',to:'2026-10-20'},{key:'current',from:'2026-11-01',to:'2026-11-20'}];
const row=(id,accountId,date,category,cents,status='posted',transferRef=null)=>({id,accountId,date,category,cents,status,transferRef});
const fixtures = {
  harbor:[
    row('h1','checking','2026-10-10','Income',100000),row('h2','checking','2026-10-12','Software',-5000),
    row('h3','checking','2026-11-10','Income',112000),row('h4','checking','2026-11-12','Software',-9200),
    row('h5','checking','2026-11-13','Transfer',-25000,'posted','reserve'),row('h6','savings','2026-11-13','Transfer',25000,'posted','reserve'),
    row('h7','checking','2026-11-16','Transfer',-12000,'posted','card-payment')
  ],
  orbit:[
    row('o1','card','2026-10-09','Travel',-15000),row('o2','card','2026-11-09','Travel',-23500),
    row('o3','card','2026-11-11','Refunds',2900),row('o4','card','2026-11-16','Transfer',12000,'posted','card-payment')
  ],
  nova:[row('n1','checking','2026-11-07','Income',50000)]
};
function sync(institution, previousRevision) {
  const meta=advertised.find(x=>x.id===institution);
  if(!meta) throw new Error('Unknown fixture institution.');
  const revision=Math.min(previousRevision+1,2);
  const rows=structuredClone(fixtures[institution]);
  if(institution==='orbit'){
    if(revision===1) rows.push(row('pending-1','card','2026-11-20','Food',-500,'pending'));
    else rows.push(row('posted-1','card','2026-11-20','Food',-650));
  }
  return {revision,status:institution==='nova'?'stale':'current',sourceThrough:institution==='nova'?'2026-11-11':'2026-11-20',accounts:structuredClone(meta.accounts),transactions:rows};
}

function summarize(connections) {
  const currency='USD';
  if(!connections.length) return {status:'unavailable',reason:'no_connections',currency,periods};
  if(connections.some(c=>c.snapshot?.status!=='current')) return {status:'unavailable',reason:'stale_or_unsynced_connection',currency,periods};
  const rows=connections.flatMap(c=>c.snapshot.transactions.map(t=>({...t,connectionId:c.id, institutionId:c.institutionId})));
  const contributed=rows.filter(t=>t.status==='posted' && periods.some(p=>t.date>=p.from&&t.date<=p.to));
  const refs=new Map();
  for(const t of contributed) if(t.transferRef) refs.set(t.transferRef,[...(refs.get(t.transferRef)||[]),t]);
  const matches=[...refs.values()];
  let unmatched=0;
  for(const pair of matches) {
    if(pair.length!==2 || pair[0].cents===0 || pair[0].cents!==-pair[1].cents ||
       (pair[0].connectionId===pair[1].connectionId&&pair[0].accountId===pair[1].accountId)) unmatched+=pair.length;
  }
  if(unmatched) return {status:'unavailable',reason:'unreconciled_transfer',unmatchedTransactionCount:unmatched,currency,periods};
  const sums={prior:0,current:0}; const byCategory=new Map();
  for(const t of contributed) {
    if(t.transferRef) continue;
    const period=periods.find(p=>t.date>=p.from&&t.date<=p.to).key;
    sums[period]+=t.cents;
    const group=byCategory.get(t.category)||{category:t.category,priorCents:0,currentCents:0,evidence:[]};
    group[period+'Cents']+=t.cents;
    group.evidence.push({connectionId:t.connectionId,transactionId:t.id,date:t.date,cents:t.cents,period});
    byCategory.set(t.category,group);
  }
  const drivers=[...byCategory.values()].map(x=>({...x,changeCents:x.currentCents-x.priorCents})).sort((a,b)=>Math.abs(b.changeCents)-Math.abs(a.changeCents)||a.category.localeCompare(b.category));
  return {status:'ready',scope:'linked fictional institutions only',currency,periods,priorCents:sums.prior,currentCents:sums.current,
    changeCents:sums.current-sums.prior,pendingCount:rows.filter(t=>t.status==='pending').length,matchedTransferPairCount:matches.length,drivers};
}

module.exports={advertised, sync, summarize};
