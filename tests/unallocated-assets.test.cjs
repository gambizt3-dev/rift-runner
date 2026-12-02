const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),root=__dirname+'/../';
const run=(file,ctx)=>vm.runInNewContext(fs.readFileSync(root+file,'utf8'),ctx);
test('unallocated catalog has unique stable IDs and real archive files',()=>{
 const ctx={window:{}};run('assets/unallocated/catalog.js',ctx);run('audio-room-catalog.js',ctx);
 const registered=new Set(ctx.window.RiftAudioArchive.map(a=>a.id));
 const paths=new Set();
 for(const {id,file,title,kind,sourceOnly,note} of ctx.window.RiftUnallocatedAssets){
  assert.match(id,/^[a-z0-9][a-z0-9_.-]+$/i);
  assert.ok(!registered.has(id),'asset must not be both allocated and unallocated');
  registered.add(id);
  assert.ok(title.trim()); assert.ok(['audio','image','video','other'].includes(kind));
  if(kind==='audio')assert.match(id,/^AUD-\d{3,}$/);
  if(sourceOnly){assert.equal(file,undefined);assert.ok(note.trim());continue;}
  assert.ok(!paths.has(file),'duplicate file');paths.add(file);
  assert.match(file,/^[a-z0-9][a-z0-9_. -]*$/i);
  assert.ok(fs.statSync(root+'assets/unallocated/'+file).size>0);
 }
 for(const file of ['index.html','audio-room.html'])assert.match(fs.readFileSync(root+file,'utf8'),/href=".\/unallocated-assets.html"/);
});
test('unallocated entries can be found by ID and display a label beside it',()=>{
 const node=()=>({dataset:{},children:[],events:{},value:'',
  append(...els){this.children.push(...els);},replaceChildren(){this.children=[];},
  addEventListener(k,v){this.events[k]=v;},setAttribute(){}});
 const [list,search,status]=[node(),node(),node()];
 const ids={'unallocated-assets':list,'asset-search':search,'asset-results':status};
 run('unallocated-assets.js',{document:{getElementById:id=>ids[id],createElement:node},window:{RiftUnallocatedAssets:[
  {id:'AUD-999',title:'Comms',file:'Comms take.mp3',kind:'audio'},
  {id:'prop001',title:'Cargo',file:'crate.webp',kind:'image'},
  {id:'AUD-998',title:'Sample',kind:'audio',sourceOnly:true,note:'Private source'}
 ]}});
 assert.equal(list.children.length,3);
 assert.equal(list.children[2].children.length,3);
 assert.equal(list.children[2].children[2].textContent,'Private source');
 search.value='AUD-999';search.events.input();assert.equal(list.children.length,1);
 assert.equal(list.children[0].children[1].textContent,'AUD-999 · Not yet allocated · Audio');
 assert.equal(list.children[0].children[2].src,'./assets/unallocated/Comms%20take.mp3');
 search.value='missing';search.events.input();assert.equal(status.textContent,'No assets match.');
});
