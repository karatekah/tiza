'use strict';
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const path=require('node:path');
const {sha256}=require('../motor/replay/serializer');
class JobStore{
  constructor(root){
    fs.mkdirSync(root,{recursive:true});
    this.root=root;
    this.db=new DatabaseSync(path.join(root,'tiza.sqlite'));
    if(this.db.prepare('PRAGMA user_version').get().user_version>1)throw Error('Esquema SQLite incompatible');
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
    this.db.exec([
      'BEGIN IMMEDIATE',
      'CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, idem TEXT UNIQUE, pedido TEXT NOT NULL, estado TEXT NOT NULL, etapa TEXT, creado INTEGER, resultado TEXT)',
      'CREATE TABLE IF NOT EXISTS job_events(seq INTEGER PRIMARY KEY, job TEXT REFERENCES jobs(id), body TEXT NOT NULL)',
      'CREATE INDEX IF NOT EXISTS events_idx ON job_events(job,seq)',
      'CREATE TABLE IF NOT EXISTS tool_executions(seq INTEGER PRIMARY KEY, job TEXT REFERENCES jobs(id), body TEXT NOT NULL)',
      'CREATE INDEX IF NOT EXISTS metrics_idx ON tool_executions(job,seq)',
      ...['game_versions','replay_traces','repair_attempts'].map(table=>
        'CREATE TABLE IF NOT EXISTS '+table+'(job TEXT REFERENCES jobs(id), version TEXT, digest TEXT, PRIMARY KEY(job,version,digest))'),
      'CREATE TABLE IF NOT EXISTS cache_entries(key TEXT PRIMARY KEY, stage TEXT, accessed INTEGER)',
      'PRAGMA user_version=1','COMMIT'
    ].join(';'));
  }
  blob(bytes){
    const digest=sha256(bytes).slice(7);
    const file=path.join(this.root,'objects',digest);
    if(!fs.existsSync(file)||sha256(fs.readFileSync(file)).slice(7)!==digest){
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file+'.tmp',bytes);
      fs.renameSync(file+'.tmp',file);
    }
    return digest;
  }
  read(digest){
    const bytes=fs.readFileSync(path.join(this.root,'objects',digest));
    if(sha256(bytes).slice(7)!==digest)throw Error('Objeto dañado');
    return JSON.parse(bytes);
  }
  save(p,key){
    const result=p.resultado?this.blob(JSON.stringify(p.resultado)):null;
    this.db.prepare('INSERT INTO jobs VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET estado=excluded.estado,etapa=excluded.etapa,resultado=excluded.resultado')
      .run(p.id,key?sha256(key):null,p.pedido,p.estado,p.etapa,p.creado,result);
  }
  find(key){return this.db.prepare('SELECT id FROM jobs WHERE idem=?').get(sha256(key))?.id;}
  all(){
    return this.db.prepare('SELECT id,pedido,estado,etapa,creado,resultado FROM jobs ORDER BY creado').all().map(p=>{
      if(p.resultado){
        try{p.resultado=this.read(p.resultado);}catch{p.estado=p.etapa='error';p.resultado=null;}
      }
      p.eventos=this.db.prepare('SELECT body FROM job_events WHERE job=? ORDER BY seq').all(p.id).map(e=>JSON.parse(e.body));
      return p;
    });
  }
  event(id,e){this.db.prepare('INSERT INTO job_events(job,body) VALUES (?,?)').run(id,JSON.stringify(e));}
  metric(id,m){
    this.db.prepare('INSERT INTO tool_executions(job,body) VALUES (?,?)').run(id,JSON.stringify(m));
    if(m.cacheable && m.status==='passed')this.db.prepare('INSERT OR REPLACE INTO cache_entries VALUES (?,?,?)').run(m.key,m.etapa,Date.now());
  }
  finalizeMetrics(id,metrics){
    // Una regresión se conoce sólo al evaluar la candidata completa.
    const rows=this.db.prepare('SELECT seq FROM tool_executions WHERE job=? ORDER BY seq DESC LIMIT ?').all(id,metrics.length).reverse();
    const update=this.db.prepare('UPDATE tool_executions SET body=? WHERE seq=?');
    metrics.forEach((m,i)=>{if(m.regresion||m.etapa==='reparar')update.run(JSON.stringify(m),rows[i].seq);});
  }
  metrics(id){return this.db.prepare('SELECT body FROM tool_executions WHERE job=? ORDER BY seq').all(id).map(r=>JSON.parse(r.body));}
  collect(id,dir){
    if(!fs.existsSync(dir))return;
    for(const file of fs.readdirSync(dir)){
      const match=/^(spec|patch|replay)(?:-(\d+|respaldo))?\.json$/.exec(file);
      if(!match)continue;
      const table={spec:'game_versions',patch:'repair_attempts',replay:'replay_traces'}[match[1]];
      const digest=this.blob(fs.readFileSync(path.join(dir,file)));
      this.db.prepare('INSERT OR IGNORE INTO '+table+' VALUES(?,?,?)').run(id,match[2]||'final',digest);
    }
  }
  versions(id){
    return this.db.prepare('SELECT version,digest FROM game_versions WHERE job=? ORDER BY rowid').all(id)
      .map(r=>({...r,spec:this.read(r.digest)}));
  }
  replay(id){
    const r=this.db.prepare("SELECT digest FROM replay_traces WHERE job=? ORDER BY (version='final') DESC,rowid DESC LIMIT 1").get(id);
    return r?this.read(r.digest):null;
  }
  close(){this.db.close();}
}
module.exports={JobStore};
