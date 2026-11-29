'use strict';
const {DatabaseSync} = require('node:sqlite');
const {randomUUID,randomBytes,createHash} = require('node:crypto');
const digest=token=>createHash('sha256').update(token).digest('hex');
function openStore(filename){
  const db=new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode=DELETE;
    PRAGMA secure_delete=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS owners (
      id TEXT PRIMARY KEY, session_hash TEXT NOT NULL UNIQUE,
      expires INTEGER NOT NULL, data TEXT NOT NULL
    );
  `);
  const create=db.prepare('INSERT INTO owners VALUES (?, ?, ?, ?)');
  const authenticate=db.prepare('SELECT id FROM owners WHERE session_hash=? AND expires>?');
  const get=db.prepare('SELECT data FROM owners WHERE id=?');
  const update=db.prepare('UPDATE owners SET data=? WHERE id=?');
  const remove=db.prepare('DELETE FROM owners WHERE id=?');
  const prune=db.prepare('DELETE FROM owners WHERE expires<=?');
  return {
    issue(now){
      prune.run(now);
      const token=randomBytes(32).toString('base64url'), id=randomUUID();
      const expires=now+8*3600*1000;
      create.run(id,digest(token),expires,JSON.stringify({consents:[],connections:[],events:[]}));
      return {token,expiresAt:new Date(expires).toISOString()};
    },
    authenticate(token,now){return authenticate.get(digest(token),now)?.id;},
    read(id){const result=get.get(id);return result?JSON.parse(result.data):null;},
    change(id,fn){
      db.exec('BEGIN IMMEDIATE');
      try {
        const data=this.read(id);
        if(!data) throw new Error('Missing owner.');
        const result=fn(data);
        update.run(JSON.stringify(data),id);
        db.exec('COMMIT');
        return result;
      }catch(error){db.exec('ROLLBACK');throw error;}
    },
    remove(id){remove.run(id);},
    close(){db.close();}
  };
}
module.exports={openStore};
