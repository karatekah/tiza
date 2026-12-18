'use strict';
const {generarHtml}=require('../src/herramientas/empaquetar');
const {plantilla}=require('../src/demo/catalogo');
module.exports=function juego(req,res){
  const {tema,grado,descargar}=req.query;
  if(grado!==undefined && (typeof grado!=='string'||!/^\d\.º de (primaria|secundaria)$/.test(grado)))return res.status(400).end();
  const spec=plantilla(tema,grado);
  if(!spec)return res.status(404).end();
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(descargar==='1')res.setHeader('Content-Disposition','attachment; filename="tiza-'+tema+'.html"');
  res.end(generarHtml(spec));
};
