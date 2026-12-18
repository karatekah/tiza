'use strict';
// Sólo estas plantillas son públicas. El motor no depende de esta lista.
const entradas=[
  {tema:'gravedad',spec:require('../../specs/ejemplo-gravedad.json'),match:/\b(gravedad|gravitacion|caida libre|caida de (los )?cuerpos)\b/},
  {tema:'frijol',spec:require('../../specs/ejemplo-frijol.json'),match:/\b(frijol(es)?|frejol(es)?)\b/}
];
function temaDemo(pedido){
  const texto=pedido.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const matches=entradas.filter(item=>item.match.test(texto));
  return matches.length===1?matches[0].tema:null;
}
function plantilla(tema,grado){
  const item=entradas.find(v=>v.tema===tema);
  if(!item)return null;
  return grado?{...item.spec,grado}:structuredClone(item.spec);
}
module.exports={temaDemo,plantilla,temas:entradas.map(t=>t.tema)};
