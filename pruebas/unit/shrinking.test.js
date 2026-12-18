'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fc=require('fast-check');
const {scenario}=require('../../src/motor/replay/scenarios');
const spec=require('../../specs/ejemplo-frijol.json');
test('un defecto deliberado se reduce y se reproduce por semilla y ruta',()=>{
  const property=fc.property(fc.array(fc.integer({min:0,max:20}),{minLength:1,maxLength:20}),keys=>{
    const trace=scenario(spec,{profile:'mixto',keys,limit:60});
    // Simular una regresión que se manifiesta tras dos eventos.
    return trace.events.length<2;
  });
  const report=fc.check(property,{seed:3495,numRuns:50});
  assert.ok(report.failed);
  assert.equal(report.counterexample[0].length,2);
  const repeat=fc.check(property,{seed:report.seed,path:report.counterexamplePath,endOnFailure:true});
  assert.deepEqual(repeat.counterexample,report.counterexample);
});
