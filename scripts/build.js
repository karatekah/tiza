'use strict';
const {temas,plantilla}=require('../src/demo/catalogo');
const {revision,key,output}=require('../src/demo/prebuilt');
const {generarHtml}=require('../src/herramientas/empaquetar');
const {sha256}=require('../src/motor/replay/serializer');
const {atomic}=require('../src/orquestador/checkpoint-store');
const path=require('node:path');
const version=revision();
const grades=[null,...['primaria','secundaria'].flatMap(level=>Array.from({length:level==='primaria'?6:5},(_,i)=>(i+1)+'.º de '+level))];
for(const tema of temas){
  for(const grade of grades){
    const spec=plantilla(tema,grade);
    const html=generarHtml(spec,{build:true});
    const checksum=sha256(html);
    atomic(path.join(output,key(spec,version)+'.json'),{checksum,html});
    if(generarHtml(spec)!==html)throw Error('Plantilla incompatible '+tema);
    if(!grade)console.log(tema,Buffer.byteLength(html),'bytes',checksum);
  }
}
