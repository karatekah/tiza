'use strict';
const {hash}=require('../../motor/replay/serializer');
const immutable=new Set(['fuentes','arte','mecanica','tema','grado','id','url','__proto__','prototype','constructor']);
function allowed(spec) {
  const paths = new Map();
  function visit(obj,schema,path) {
    if (!schema || obj==null) return;
    if (Array.isArray(obj)) obj.forEach((v,i)=>visit(v,schema.items,path+'/'+i));
    else if (typeof obj==='object') {
      for(const [key,child] of Object.entries(schema.properties || {})) {
        if (!immutable.has(key) && Object.hasOwn(obj,key)) visit(obj[key],child,path+'/'+key);
      }
    } else if (['number','integer','boolean','string'].includes(schema.type)) paths.set(path,{schema,value:obj});
  }
  visit(spec,require('../../motor/mecanicas')[spec.mecanica].esquema,'');
  return paths;
}
function proposal(base,target) {
  const values=allowed(target);
  const operations=[];
  for(const [path,{value}] of allowed(base)){
    const next=values.get(path);
    if(next && next.value!==value) operations.push({op:'replace',path,value:next.value});
  }
  return {baseHash:hash(base),reason:'Restaurar campos de la plantilla',operations};
}
function applyPatch(base,patch) {
  if(patch?.baseHash!==hash(base) || typeof patch.reason!=='string' || !patch.reason.trim() ||
    !Array.isArray(patch.operations) || !patch.operations.length || patch.operations.length>16) throw Error('Parche o versión base inválidos');
  const copy=structuredClone(base), paths=allowed(base);
  for(const {op,path,value} of patch.operations) {
    const entry=paths.get(path);
    if(op!=='replace'||!entry) throw Error('Operación o ruta no permitida');
    paths.delete(path);
    const s=entry.schema;
    if((s.type==='integer'?!Number.isInteger(value):typeof value!==s.type) ||
       (typeof value==='number' && (!Number.isFinite(value)||value<s.minimum||value>s.maximum)) ||
       (typeof value==='string' && (!value.trim()||value.length>2000)) ||
       (s.enum&&!s.enum.includes(value))) throw Error('Valor inválido en '+path);
    const keys=path.slice(1).split('/'),last=keys.pop();
    keys.reduce((p,k)=>p[k],copy)[last]=value;
  }
  if(hash(copy)===patch.baseHash) throw Error('El parche repite la versión base');
  return copy;
}
function request(repair) {
  const base=repair.specAnterior;
  const paths=Object.fromEntries([...allowed(base)].map(([p,e])=>[p,e.value]));
  const schema={type:'object',required:['baseHash','reason','operations'],properties:{
    baseHash:{type:'string',enum:[hash(base)]},reason:{type:'string'},
    operations:{type:'array',minItems:1,maxItems:16,items:{type:'object',required:['op','path','value'],
      properties:{op:{type:'string',enum:['replace']},path:{type:'string',enum:Object.keys(paths)},
        value:{type:'string',description:'Valor escalar codificado con JSON.stringify, incluidas las comillas de las cadenas.'}}}}
  }};
  return {schema,prompt:JSON.stringify({baseHash:hash(base),paths,fallos:repair.pruebasFallidas,replay:repair.evidencia})};
}
module.exports={applyPatch,proposal,request};
