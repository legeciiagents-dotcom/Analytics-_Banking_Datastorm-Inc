'use strict';
// Local operator tool for an expired demo session. Stop the API first.
const {plaidCredentials,vaultConfig}=require('../../config/runtime.cjs');
const {existsSync}=require('node:fs');
const {createVault}=require('./vault.cjs');
const {createFlow}=require('./flow.cjs');
const {client}=require('./client.cjs');
async function run(){
  if(process.env.NODE_ENV==='production'||process.env.AB_BACKEND_MODE!=='plaid-sandbox')throw Error('Sandbox mode required.');
  const [command,id,...extra]=process.argv.slice(2);
  if(extra.length||!((command==='list'&&!id)||(command==='disconnect'&&/^[0-9a-f-]{36}$/.test(id??''))))throw Error('Run with list, or disconnect <local connection ID>.');
  const {filename,key}=vaultConfig(process.env);
  if(!existsSync(filename))throw Error('Existing Sandbox vault required.');
  const api=command==='disconnect'?client(plaidCredentials(process.env)):null;
  process.umask(0o077);
  const vault=createVault(filename,key);
  try{
    const flow=createFlow(vault,api);
    if(command==='list'){
      console.log(JSON.stringify(vault.owners().flatMap(owner=>flow.list(owner).map(({id,providerRemoval,connected})=>({id,providerRemoval,connected}))),null,2));return;
    }
    const owner=vault.owners().find(x=>flow.list(x).some(c=>c.id===id));
    if(!owner)throw Error('Local Sandbox connection not found.');
    const result=await flow.disconnect(owner,id);
    console.log(JSON.stringify({id,providerRemoval:result.providerRemoval}));
    if(result.providerRemoval!=='confirmed')process.exitCode=1;
  }finally{vault.close();}
}
run().catch(()=>{console.error('Sandbox recovery failed. Check the local vault, command, and securely configured Sandbox credentials.');process.exitCode=1;});
