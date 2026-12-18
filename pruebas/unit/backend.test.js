'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {JobStore}=require('../../src/backend/store');
const {Simulations,Limit}=require('../../src/backend/pool');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
test('SQLite conserva idempotencia, evento y trabajo pendiente tras reinicio',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-db-'));
  const a=new JobStore(dir);
  a.save({id:'abc',pedido:'frijol',estado:'en_curso',etapa:'validar_spec',creado:123},'k');
  a.event('abc',{etapa:'validar_spec'});
  a.close();
  const b=new JobStore(dir);
  t.after(()=>{b.close();fs.rmSync(dir,{recursive:true});});
  assert.equal(b.find('k'),'abc');
  assert.equal(b.all()[0].eventos[0].etapa,'validar_spec');
  assert.equal(b.all()[0].estado,'en_curso');
});
test('diez simulaciones con dos workers y cancelación en espera',async t=>{
  const pool=new Simulations(2);
  t.after(()=>pool.close());
  const result=await Promise.all(Array.from({length:10},(_,i)=>pool.run(require('../../specs/ejemplo-'+(i%2?'frijol':'gravedad')+'.json'),{grabar:true},new AbortController().signal)));
  assert.equal(pool.peak,2);
  result.forEach((r,i)=>{assert.ok(r.pasa);assert.equal(r.trace.events.length,i%2?19:11);});
  const limit=new Limit(1);
  let done;
  const wait=limit.use(new AbortController().signal,()=>new Promise(resolve=>{done=resolve;}));
  const control=new AbortController();
  const pending=limit.use(control.signal,()=>assert.fail());
  control.abort();
  await assert.rejects(pending,{name:'AbortError'});
  done();
  await wait;
});

test('la cancelación durante una simulación libera el cupo',async t=>{
  const pool=new Simulations(1);
  t.after(()=>pool.close());
  const control=new AbortController();
  const spec=require('../../specs/ejemplo-gravedad.json');
  const active=pool.run(spec,{grabar:true},control.signal);
  control.abort();
  await assert.rejects(active,{name:'AbortError'});
  assert.equal(pool.active,0);
  assert.ok((await pool.run(spec,{},new AbortController().signal)).pasa);
});
