'use strict';
const path=require('node:path');
const fs=require('node:fs');
const plugins=path.resolve(__dirname,'../plugins');
function registry(root=plugins) {
  const result=Object.create(null);
  for (const item of fs.readdirSync(root,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
    if (!item.isDirectory() || !/^[a-z][a-z0-9_]*$/.test(item.name)) continue;
    const dir=path.join(root,item.name);
    const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
    if (manifest.id!==item.name || manifest.engineVersion!=='1.x' || !/^\d+\.\d+\.\d+$/.test(manifest.version) ||
        !Array.isArray(manifest.capabilities) || !['simulation','canvas2d','replay'].every(c=>manifest.capabilities.includes(c)) ||
        !Array.isArray(manifest.dependencies) || manifest.dependencies.some(d=>d!=='planck')) throw Error('Manifiesto incompatible: '+item.name);
    const mod=require(dir);
    if(mod.nombre!==item.name || !mod.esquema || ['crear','validar','bot','verificar','entrada','dibujar'].some(k=>typeof mod[k]!=='function')) throw Error('Plugin incompleto: '+item.name);
    result[item.name]={...mod,manifest};
  }
  return result;
}
module.exports={registry,plugins};
