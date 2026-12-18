'use strict';
// Configuración sintética para el contrato de plugins. Ningún recurso se obtiene por red.
const ids=['dos','cuatro','seis'];
module.exports={
  mecanica:'cuida_y_ordena',tema:'numeros_pares',titulo:'Saltos de dos en dos',grado:'2.º de primaria',
  objetivo:'Completa la serie de números pares.',instrucciones:'Elige el número siguiente y ordena las tarjetas.',
  mensajes:{victoria:'Completaste la serie.',derrota:'Vuelve a contar de dos en dos.'},
  arte:{paleta:{fondo:'#ffffff',primario:'#238860',acento:'#eecc67',texto:'#223344'}},
  fuentes:[{dato:'Serie de prueba',valor:'2, 4, 6',fuente:'Datos sintéticos de pruebas',url:'https://example.org/test'}],
  escenario:'liso',max_errores:3,semilla_azar:827,
  etapas:ids.map((id,i)=>({
    id,nombre:'Salto '+(i+1),descripcion:'Estás en el '+2*i+'.',sprite:id,
    pregunta:'¿Cuánto es '+2*i+' más dos?',pista_orden:'Es el salto número '+(i+1)+'.',
    opciones:[{id:'siguiente',texto:String(2*i+2),correcta:true,retro:'Sumaste dos.'},
      {id:'impar',texto:String(2*i+1),correcta:false,retro:'Solo sumaste uno.'}]
  })),
  orden_correcto:ids,textos:{titulo_cuidar:'Sumar',titulo_ordenar:'Ordenar',instruccion_ordenar:'Ordena los saltos.'}
};
