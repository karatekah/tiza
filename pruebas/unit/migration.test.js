'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {recordGame,replayGame}=require('../../src/motor/replay');
const {store}=require('../../src/orquestador/checkpoint-store');
const {hash}=require('../../src/motor/replay/serializer');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
test('la spec histórica se conserva y una versión desconocida no se reproduce',()=>{
  const spec=require('../../specs/ejemplo-frijol.json');
  const before=hash(spec);
  const trace=recordGame(spec);
  assert.equal(hash(spec),before);
  for(const field of ['pluginVersion','engineVersion','formatVersion','tickRate','seed']){
    assert.throws(()=>replayGame(spec,{...trace,[field]:999}),new RegExp(field));
  }
  assert.throws(()=>replayGame(spec,{...trace,finalStateHash:hash({})}),/finalStateHash/);
  const bad=structuredClone(trace);
  bad.checkpoints[0].state.fase='ganado';
  assert.throws(()=>replayGame(spec,bad),/checkpoint/);
});
test('los checkpoints corruptos no autorizan la reutilización',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tiza-cp-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const cache=store(dir),key=hash({test:1});
  cache.put(key,{pasa:true});
  assert.equal(cache.get(key).pasa,true);
  const f=path.join(dir,key.slice(7)+'.json');
  const value=JSON.parse(fs.readFileSync(f));
  value.data={pasa:false};
  fs.writeFileSync(f,JSON.stringify(value));
  assert.equal(cache.get(key),null);
});
