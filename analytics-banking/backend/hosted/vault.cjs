'use strict';
const {DatabaseSync}=require('node:sqlite');
const {createCipheriv,createDecipheriv,randomBytes}=require('node:crypto');
function createVault(filename,key){
  if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Hosted Sandbox vault key must be 32 bytes.');
  const db=new DatabaseSync(filename);
  db.exec('PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS hosted (owner TEXT PRIMARY KEY, envelope BLOB NOT NULL)');
  const get=db.prepare('SELECT envelope FROM hosted WHERE owner=?');
  const save=db.prepare('INSERT INTO hosted VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET envelope=excluded.envelope');
  const remove=db.prepare('DELETE FROM hosted WHERE owner=?');
  const owners=db.prepare('SELECT owner FROM hosted');
  function seal(owner,value){
    const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(Buffer.from(owner));
    const data=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);
    return Buffer.concat([iv,cipher.getAuthTag(),data]);
  }
  function read(owner){
    const row=get.get(owner);
    if(!row)return {attempts:[],connections:[]};
    const b=Buffer.from(row.envelope), dec=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
    dec.setAAD(Buffer.from(owner));dec.setAuthTag(b.subarray(12,28));
    return JSON.parse(Buffer.concat([dec.update(b.subarray(28)),dec.final()]).toString());
  }
  return {read, owners:()=>owners.all().map(x=>x.owner),edit(owner,fn){
    db.exec('BEGIN IMMEDIATE');
    try{
      const data=read(owner), result=fn(data);
      save.run(owner,seal(owner,data));db.exec('COMMIT');return result;
    }catch(error){db.exec('ROLLBACK');throw error;}
  },remove(owner){remove.run(owner);},close(){db.close();}};
}
module.exports={createVault};
