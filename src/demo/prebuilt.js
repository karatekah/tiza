'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {sha256,hash}=require('../motor/replay/serializer');
const root=path.resolve(__dirname,'../..');
const output=path.join(root,'build','templates');
function revision(){
  const dir=path.join(root,'src/motor');
  const inputs=fs.readdirSync(dir,{recursive:true}).filter(f=>/\.(js|html|json)$/.test(f)).map(f=>'src/motor/'+f.replaceAll('\\','/'));
  inputs.push('src/herramientas/empaquetar.js','node_modules/planck/dist/planck.min.js','src/demo/prebuilt.js');
  return hash(inputs.sort().map(f=>[f,sha256(fs.readFileSync(path.join(root,f)))]));
}
function key(spec,version){return hash([version,JSON.stringify(spec)]).slice(7);}
function prebuilt(spec){
  try{
    if(!fs.existsSync(output))return null;
    const file=path.join(output,key(spec,revision())+'.json');
    const {html,checksum}=JSON.parse(fs.readFileSync(file,'utf8'));
    if(sha256(html)===checksum)return html;
  }catch{ /* Los builds incompletos se regeneran en memoria. */ }
  return null;
}
module.exports={revision,key,prebuilt,output};
