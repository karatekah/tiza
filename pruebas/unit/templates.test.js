'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plantilla,temaDemo}=require('../../src/demo/catalogo');
const {generarHtml}=require('../../src/herramientas/empaquetar');
const juego=require('../../api/juego');
test('Vercel sólo sirve plantillas autorizadas y entrega los mismos bytes que el empaquetador',()=>{
  assert.equal(temaDemo('gravedad y frijol'),null);
  assert.equal(temaDemo('historia de la Tierra'),null);
  assert.equal(temaDemo('caída libre'),'gravedad');
  for(const tema of ['gravedad','frijol']){
    const grado='3.º de primaria';
    const spec=plantilla(tema,grado);
    const expected=generarHtml(spec,{build:true});
    let received;
    juego({query:{tema,grado,descargar:'1'}},{setHeader(){},end(html){received=html;}});
    assert.ok(received===expected);
    assert.ok(!received.includes('API_KEY'));
    assert.ok(generarHtml({...spec,titulo:'Cambio'})!==expected);
  }
});
test('el adaptador serverless bloquea proveedores accidentales antes de generar',async t=>{
  const pedidos=require('../../api/pedidos');
  const before=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='sentinel-test';
  t.after(()=>{if(before)process.env.GEMINI_API_KEY=before;else delete process.env.GEMINI_API_KEY;});
  let status;
  await pedidos({method:'POST',headers:{'content-type':'application/json'},body:{pedido:'frijol'}},
    {setHeader(){},status(code){status=code;return this;},json(data){assert.ok(!JSON.stringify(data).includes('sentinel-test'));}});
  assert.equal(status,503);
});
