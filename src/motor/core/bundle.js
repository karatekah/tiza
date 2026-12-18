'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {plugins}=require('./registry');
// Sólo módulos locales del plugin registrado. Ninguna ruta procede de la spec.
function bundle(manifest) {
  const dir=path.join(plugins,manifest.id);
  const modules=['shared','schema','validator','simulation','bot','renderer','index'];
  if (manifest.dependencies.includes('planck')) modules.unshift('../../physics/planck-adapter');
  const code=modules.map(name=>{
    const key=name.startsWith('.')?name:'./'+name;
    const body=fs.readFileSync(path.join(dir,name+'.js'),'utf8');
    return 'modules['+JSON.stringify(key)+']=(function(module,require){\n'+body+'\nreturn module.exports;\n})({exports:{}},load);';
  });
  return [
    '(function(){const modules=Object.create(null);',
    'function load(key){if(!(key in modules))throw Error("Módulo no disponible: "+key);return modules[key]}',
    'modules["./manifest.json"]='+JSON.stringify(manifest)+';',
    ...code,
    'const M=load("./index");globalThis.JUEGO_MECANICAS={[M.nombre]:M};})();'
  ].join('\n');
}
module.exports={bundle};
