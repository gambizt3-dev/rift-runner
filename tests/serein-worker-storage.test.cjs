const {test}=require('node:test'),a=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('NPC22 identifies the existing Serein worker locally and in NPC Storage',()=>{
 const {layout,hit,nextFacing}=require('../npc-storage-room.js');
 a.equal(new Set(layout.map(x=>x.id)).size,layout.length);
 const worker=layout.find(x=>x.id==='npc22');
 a.ok(worker);a.equal(worker.name,'Serein dock worker');a.equal(worker.category,'mechanics');a.equal(hit(worker.x,worker.y-40),worker);
 a.equal(nextFacing(worker),worker.facing);
 const context=vm.createContext({window:{}});vm.runInContext(read('serein-assets.js'),context);
 const sceneWorker=context.window.SereinAssets.props.find(p=>p.id===worker.sourceId);
 a.equal(sceneWorker.npcId,worker.id);a.match(read('npc-storage-room.js'),new RegExp("sereinWorker:'"+sceneWorker.path.slice(2)+"'"));
 a.match(read('npc-storage-room.html'),/npc-storage-room\.js\?v=off-duty-npc24-1/);
});
test('off-duty wingmen have their own exportable storage records without touching player avatars',()=>{
 const {layout,hit,nextFacing}=require('../npc-storage-room.js');
 for(const [id,name] of [['npc23','Leena'],['npc24','Tomas']]){
  const n=layout.find(x=>x.id===id);
  a.equal(n.name,name+' · Off duty');a.equal(n.category,'federal-navy');a.equal(n.profileAvatar,undefined);
  a.equal(nextFacing(n),n.facing);a.equal(hit(n.x,n.y-40),n);
  a.equal(fs.readFileSync(path.join(__dirname,'../npc-'+name.toLowerCase()+'-off-duty.webp')).subarray(8,12).toString(),'WEBP');
 }
 for (const [id,key] of [['npc17','aya'],['npc18','ellis']])a.equal(layout.find(n=>n.id===id).profileAvatar,key);
});
