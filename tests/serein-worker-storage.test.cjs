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
 a.match(read('npc-storage-room.html'),/npc-storage-room\.js\?v=serein-npc22-1/);
});
