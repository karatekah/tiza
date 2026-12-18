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

test('el ZIP conserva los bytes de Git con autocrlf activado o desactivado',t=>{
  const {archive}=require('../../scripts/release');
  const {execFileSync}=require('node:child_process');
  const fs=require('node:fs');
  const path=require('node:path');
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tiza-zip-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,maxRetries:3}));
  const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
  git('init','--quiet');
  git('config','core.autocrlf','false');
  fs.writeFileSync(path.join(dir,'sample.txt'),'sample\nline\n');
  git('add','sample.txt');
  const tree=git('write-tree');
  const commit=git('-c','user.name=Test','-c','user.email=test@example.invalid','commit-tree',tree,'-m','test: add release fixture');
  function zip(mode){
    git('config','core.autocrlf',mode);
    const file=path.join(dir,mode+'.zip');
    archive(commit,'test',file,dir);
    return fs.readFileSync(file);
  }
  const data=zip('true');
  assert.ok(data.equals(zip('false')));
  assert.ok(data.includes(Buffer.from('sample\nline\n')));
});
