'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {hash,sha256}=require('../motor/replay/serializer');
const root=path.resolve(__dirname,'../..');
function fingerprint() {
  const files=[];
  for (const folder of ['src/motor','src/agentes','src/herramientas','src/orquestador','datos','specs']) {
    const dir=path.join(root,folder);
    for(const name of fs.readdirSync(dir,{recursive:true}).sort()) {
      if (!/\.(js|json|html)$/.test(name))continue;
      files.push([folder+'/'+name.replaceAll('\\','/'),sha256(fs.readFileSync(path.join(dir,name)))]);
    }
  }
  return hash([files,sha256(fs.readFileSync(path.join(root,'package-lock.json'))),process.platform,process.arch,process.version]);
}
function atomic(file,value) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(value));
  fs.renameSync(tmp,file);
}
function store(dir) {
  const file=key=>path.join(dir,key.slice(7)+'.json');
  return {
    get(key) {
      try {
        const entry=JSON.parse(fs.readFileSync(file(key),'utf8'));
        if(entry.key===key && entry.checksum===hash(entry.data)) return entry.data;
      } catch { /* Un archivo inexistente o incompleto se recalcula. */ }
      return null;
    },
    put(key,data) {
      const clean=JSON.parse(JSON.stringify(data));
      atomic(file(key),{key,checksum:hash(clean),data:clean});
    }
  };
}
module.exports={fingerprint,store,atomic};
