'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const html=readFileSync(join(__dirname,'../demo/payday/index.html'),'utf8');
function script(id){return html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'))[1];}
const ctx=vm.createContext({module:{}});
vm.runInContext(script('payday-engine'),ctx);
const {evaluate,parsePurchase}=ctx.module.exports;
test('checking-first, card delta, and hypothetical purchase use exact cents',()=>{
  assert.equal(evaluate().total,38000);
  assert.equal(evaluate().state,'partial');
  assert.equal(evaluate({card:true}).total,29000);
  assert.equal(evaluate({card:true,purchase:10000}).total,19000);
  assert.equal(evaluate({purchase:1}).total,37999);
});
test('stale and missing balances, invalid purchase and unresolved overlap withhold the estimate',()=>{
  for (const input of [{fixture:'stale'},{fixture:'missing'},{fixture:'overlap',card:true},{purchase:null},{purchase:-1},{purchase:Infinity}]) {
    const answer=evaluate(input);
    assert.equal(answer.state,'unavailable');
    assert.equal(answer.total,undefined);
  }
  assert.equal(evaluate({fixture:'overlap'}).state,'partial');
});
test('positive combined cash cannot hide a checking shortfall',()=>{
  const answer=evaluate({fixture:'shortfall',card:true});
  assert.equal(answer.total,29000);
  assert.equal(answer.firstShortfall.label,'Internet bill');
  assert.equal(answer.firstShortfall.date,'2027-01-06');
});
test('valid zero, invalid cents, and no exponent, negative or overflow',()=>{
  for(const [input,value] of [['',0],['0',0],['100.09',10009],['999999.99',99999999],['1.001',null],['-7',null],['1e2',null],['1000000',null]])assert.equal(parsePurchase(input),value);
  assert.equal(evaluate({purchase:38000}).total,0);
  assert.equal(evaluate({purchase:38100}).total,-100);
});
test('script interaction: show value, simulate checking, add card, switch to stale, recover and reset',()=>{
  const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,{hidden:false,value:'',textContent:'',handlers:{},attrs:{},
    setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,cb){this.handlers[k]=cb;},focus(){this.focused=true;}}]));
  const get=id=>nodes.get(id);
  get('fixture').value='normal';get('purchase').value='100';
  const page=vm.createContext({document:{getElementById:get}});
  vm.runInContext(script('payday-engine'),page);
  vm.runInContext(script('payday-ui'),page);
  const click=id=>get(id).handlers.click();
  const headline=()=>get('headline').textContent;
  assert.equal(headline(),'$380');
  assert.equal(get('card').hidden,true);
  click('checking');
  assert.equal(get('card').focused,true);
  click('card');
  assert.equal(headline(),'$290');
  assert.match(get('reason').textContent,/\$90.*\$190/);
  get('fixture').value='stale';get('fixture').handlers.change();
  assert.equal(headline(),'—');
  get('fixture').value='normal';get('fixture').handlers.change();
  get('purchase').value='1.234';get('purchase').handlers.input();
  assert.equal(headline(),'—');
  assert.equal(get('purchase').attrs['aria-invalid'],'true');
  click('reset');
  assert.equal(headline(),'$380');
  assert.equal(get('purchase').attrs['aria-invalid'],'false');
  assert.equal(get('card').hidden,true);
});
test('offline CSP blocks network and forms; no external scripts or assets',()=>{
  assert.match(html,/default-src 'none'/);assert.match(html,/form-action 'none'/);
  assert.doesNotMatch(html,/\b(?:src|href)=["']https?:|\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage)\b/);
});
