'use strict';
const fs=require('node:fs');
const {crearJuego}=require('../src/agentes/bucle');
async function main(){
  if(!process.argv[2])throw Error('Uso: npm run crear:spec -- configuracion.json');
  const spec=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const r=await crearJuego(spec.titulo,{spec,soloArchivo:true});
  console.log(JSON.stringify({id:r.id,estado:r.estado,archivo:r.archivo_local,nota:r.nota}));
  if(r.estado!=='listo')process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
