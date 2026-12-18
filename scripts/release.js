'use strict';
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {sha256}=require('../src/motor/replay/serializer');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();

function checkVersion(pkg,lock,tag){
  const {version}=pkg;
  if(!version || version!==lock.version || version!==lock.packages?.['']?.version){
    throw Error('Versiones incompatibles en package.json y package-lock.json');
  }
  if(tag!==undefined && tag!=='v'+version)throw Error('La etiqueta no coincide con la versión del paquete');
  return version;
}

function archive(head,name,file,cwd=process.cwd()){
  // Conservar los bytes del commit y evitar diferencias entre versiones de zlib.
  execFileSync('git',['-c','core.autocrlf=false','archive','--format=zip','-0','--prefix='+name+'/', '--output='+file,head],
    {cwd,env:{...process.env,TZ:'UTC'}});
}

function release(){
  const head=git('rev-parse','HEAD');
  const load=file=>JSON.parse(git('show',head+':'+file));
  const tag=process.env.GITHUB_REF_TYPE==='tag'?process.env.GITHUB_REF_NAME:undefined;
  const version=checkVersion(load('package.json'),load('package-lock.json'),tag);
  if(git('status','--porcelain','--untracked-files=normal'))throw Error('La distribución se crea con el árbol de trabajo limpio.');
  const files=git('ls-tree','-r','--name-only',head).split('\n');
  if(files.some(f=>/(^|\/)(\.env(?!\.example$)|\.tiza\/|salidas\/)|\.clave\.json$/.test(f)))throw Error('Archivos privados detectados');
  const out=path.resolve('.tiza','release');
  fs.mkdirSync(out,{recursive:true});
  const name='tiza-'+version;
  const file=path.join(out,name+'.zip');
  archive(head,name,file);
  const sum=sha256(fs.readFileSync(file)).slice(7)+'  '+name+'.zip\n';
  fs.writeFileSync(file+'.sha256',sum);
  console.log(head,sum.trim());
}
if(require.main===module)release();
module.exports={checkVersion,archive};
