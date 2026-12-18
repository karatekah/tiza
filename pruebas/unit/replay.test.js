'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {recordGame,replayGame,compareReplay} = require('../../src/motor/replay');
for (const [tema,n] of [['frijol',19],['gravedad',11]]) {
  const spec = require('../../specs/ejemplo-'+tema+'.json');
  test('replay determinista y entradas alteradas de '+tema, () => {
    const trace = recordGame(spec);
    assert.equal(trace.finalStateHash,tema==='frijol'?'sha256:ef2c2de94793253c16007d12de6fb37f8890d18e0050dfb2b6635698e0bcc9a6':'sha256:ad198bb838f664234cd9ec4cd7e17bb10faf9013eb8fc674d3fd71f54b1e79ed');
    assert.equal(trace.events.length,n);
    assert.equal(trace.finalState.fase,'ganado');
    assert.equal(trace.checkpoints[1].tick,60);
    const replay = replayGame(spec,JSON.parse(JSON.stringify(trace)));
    assert.equal(replay.finalStateHash,trace.finalStateHash);
    assert.ok(compareReplay(trace,replay).deterministic);
    for (const mutate of [e=>e.shift(),e=>e[0].tick++, e=>e[0].input.tecla='Digit9']) {
      const copy=structuredClone(trace);
      mutate(copy.events);
      const result=compareReplay(trace,replayGame(spec,copy));
      assert.equal(result.firstDivergence,trace.events[0].tick);
    }
    assert.throws(()=>replayGame({...spec,titulo:'otra'},trace),/spec/);
  });
}
test('la tolerancia física no se aplica al marcador',()=>{
  const a={events:[],checkpoints:[],finalTick:1,finalState:{x_m:1,errores:0}};
  assert.ok(compareReplay(a,{...a,finalState:{x_m:1+1e-10,errores:0}}).deterministic);
  assert.equal(compareReplay(a,{...a,finalState:{x_m:1,errores:1}}).field,'errores');
});
