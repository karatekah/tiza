'use strict';
const fs=require('node:fs');
const path=require('node:path');
// Ensamblar en un único cierre para no exponer los módulos de DOM a Node.
function runtime(){
  const read=file=>fs.readFileSync(path.join(__dirname,file+'.js'),'utf8');
  return read('core/runtime').replace(/\/\*include:([a-z/]+)\*\//g,(_,name)=>read(name));
}
module.exports={runtime};
