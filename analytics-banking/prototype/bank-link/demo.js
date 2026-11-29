'use strict';
const institutions = Object.freeze({
  harbor: {name:'Harbor Bank (fictional)', accounts:['Everyday checking','Reserve savings'], date:'Nov 20', changes:[['Software',-4200],['Client income',12000]]},
  orbit: {name:'Orbit Credit (fictional)', accounts:['Personal credit card'], date:'Nov 20', changes:[['Travel',-8500],['Refunds',2900]]},
  nova: {name:'Nova Credit Union (fictional)', accounts:['Everyday checking'], date:'Nov 11', stale:true, changes:[]}
});
function comparison(keys) {
  if (!keys.length || keys.some(key => institutions[key].stale)) return null;
  return keys.flatMap(key => institutions[key].changes.map(([name,cents]) => ({name,cents,source:institutions[key].name}))).sort((a,b)=>Math.abs(b.cents)-Math.abs(a.cents));
}
if (typeof module !== 'undefined') module.exports = {comparison};
if (typeof document !== 'undefined') {
  const byId = id => document.getElementById(id), connected = new Set();
  const controls = byId('connect'), choice = byId('institution'), consent = byId('consent');
  const dollars = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',signDisplay:'exceptZero'});
  const el = (tag, value) => {const x = document.createElement(tag); x.textContent = value; return x;};
  function render(message) {
    const list = byId('connections'); list.replaceChildren();
    for (const key of connected) {
      const bank = institutions[key], row = el('li', '');
      row.append(el('strong',bank.name), el('p',bank.accounts.join(' · ') + ' | ' + (bank.stale ? 'Stale since ' : 'Sample updated ') + bank.date));
      const remove = el('button','Disconnect'); remove.type='button'; remove.setAttribute('aria-label','Disconnect ' + bank.name);
      remove.addEventListener('click', () => {connected.delete(key); render(bank.name + ' disconnected. Its demo data is no longer used.'); choice.focus();});
      row.append(remove); list.append(row);
    }
    if (!connected.size) list.append(el('li','No fictional institutions linked.'));
    const drivers = byId('drivers'), change = comparison([...connected]); drivers.replaceChildren();
    if (!change) byId('total').textContent = connected.size ? 'Comparison unavailable: a connection is stale.' : 'Connect a fictional institution to start.';
    else {
      byId('total').textContent = dollars.format(change.reduce((sum,item) => sum + item.cents, 0)/100) + ' net cash-flow change';
      for (const item of change) drivers.append(el('li', item.name + ': ' + dollars.format(item.cents/100) + ' · ' + item.source));
    }
    byId('status').textContent = message || '';
  }
  controls.addEventListener('submit', event => {
    event.preventDefault();
    if (!Object.hasOwn(institutions,choice.value) || !consent.checked) return;
    if (connected.has(choice.value)) {render('That fictional institution is already linked.'); return;}
    connected.add(choice.value); consent.checked = false;
    render(institutions[choice.value].name + ' linked in preview only.');
  });
  render();
}
