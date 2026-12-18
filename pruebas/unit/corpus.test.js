'use strict';
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {run}=require('../properties');
const corpus=path.resolve(__dirname,'../corpus');
for(const file of fs.readdirSync(corpus).filter(f=>f.endsWith('.json'))){
  for(const item of [].concat(require(path.join(corpus,file)))){
    test('corpus '+file+' '+item.tema,()=>run(item.tema,item.input));
  }
}
