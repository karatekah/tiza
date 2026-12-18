'use strict';
const {servidor,shutdown}=require('../../src/servidor');
servidor.listen(0,'127.0.0.1',()=>process.send(servidor.address().port));
process.once('message',async()=>{
  await shutdown();
  process.disconnect();
});
