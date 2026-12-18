'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {checkVersion}=require('../../scripts/release');
const pkg=require('../../package.json');
const lock=require('../../package-lock.json');

test('paquete, lockfile y etiqueta de lanzamiento deben identificar la misma versión',()=>{
  const tag='v'+pkg.version;
  assert.equal(checkVersion(pkg,lock,tag),pkg.version);
  assert.equal(checkVersion(pkg,lock),pkg.version);
  assert.throws(()=>checkVersion(pkg,lock,tag+'-wrong'),/etiqueta/);
  assert.throws(()=>checkVersion(pkg,{...lock,version:'0.0.0'},tag),/lock/);
  assert.throws(()=>checkVersion(pkg,{...lock,packages:{'':{version:'0.0.0'}}},tag),/lock/);
});
