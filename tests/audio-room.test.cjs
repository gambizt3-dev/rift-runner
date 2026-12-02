const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),root=__dirname+'/../';
test('the walkable archive contains distinct playable source files, not draft speech',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(root+'audio-room-catalog.js','utf8'),ctx);
 const assets=ctx.window.RiftAudioArchive;
 assert.equal(new Set(assets.map(a=>a.file)).size,assets.length);
 assert.equal(new Set(assets.map(a=>a.id)).size,assets.length);
 for(const a of assets)assert.match(a.id,/^AUD-[0-9]{3,}$/);
 assert.equal(assets.find(a=>a.file==='carrier-engine-loop.mp3').id,'AUD-001');
 const room=fs.readFileSync(root+'audio-room.js','utf8');
 assert.match(room,/\[c.id,c.title,c.file,c.note\]/);
 assert.match(room,/li.dataset.assetId=clip.id/);
 for(const a of assets){assert.doesNotMatch(a.file,/Draft|\/|\\/i);assert.ok(fs.statSync(root+a.file).size>0);}
 assert.deepEqual([...new Set(assets.map(a=>a.category))].sort(),['ambience','effects','music','voices']);
 assert.ok(assets.some(a=>a.file==='serein-bay-worker-taunt.mp3'));
 assert.match(fs.readFileSync(root+'index.html','utf8'),/href=".\/audio-room.html">Audio Room/);
 const manifest=JSON.parse(fs.readFileSync(root+'server/live-release-manifest.json'));
 for(const f of ['audio-room.html','audio-room.css','audio-room.js','audio-room-catalog.js'])assert.ok(manifest.files['/'+f]);
});

test('Arcade tab previews only Arcade recordings and automatically includes tagged voice takes',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(root+'audio-room-catalog.js','utf8'),ctx);
 const catalog=ctx.window.RiftAudioArchive;
 assert.deepEqual(Array.from(catalog.filter(a=>a.collection==='arcade'),a=>a.id),['AUD-032','AUD-033','AUD-069']);
 const node=()=>({
  attrs:{},children:[],dataset:{},events:{},style:{getPropertyValue:()=> '50%'},
  addEventListener(name,handler){this.events[name]=handler;},
  append(...items){this.children.push(...items);},replaceChildren(){this.children=[];},
  querySelectorAll(){return [];},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this[k];},
  focus(){this.focused=true;},showModal(){this.open=true;},close(){this.open=false;this.events.close();},
  pause(){this.paused=true;},play(){this.paused=false;return Promise.resolve();},load(){},
 });
 const run=archive=>{
  const ids=Object.fromEntries(['floor','walker','samples','preview','clips','search','now','arcade-tab','collection-note','station-name','results','close'].map(id=>[id,node()]));
  const stations=['arcade','voices'].map(id=>Object.assign(node(),{dataset:{station:id},querySelector:()=>({textContent:id})}));
  ids.floor.querySelectorAll=()=>stations;
  const window={...node(),RiftAudioArchive:archive};
  vm.runInNewContext(fs.readFileSync(root+'audio-room.js','utf8'),{
   window,document:{...node(),getElementById:id=>ids[id],createElement:node},requestAnimationFrame(){},matchMedia:()=>({matches:true}),
  });
  ids['arcade-tab'].events.click();assert.ok(ids.samples.open);
  return {...ids,stations,assetIds:()=>ids.clips.children.map(c=>c.dataset.assetId)};
 };
 const base=run(catalog);
 assert.deepEqual(base.assetIds(),['AUD-032','AUD-033','AUD-069']);
 assert.match(base['collection-note'].textContent,/hasn’t been added yet/);
 base.search.value='aud-069';base.search.events.input();assert.deepEqual(base.assetIds(),['AUD-069']);
 base.clips.children[0].children[0].events.click();assert.equal(base.preview.src,'./resolute-cannon-impact.mp3');assert.equal(base.preview.paused,false);
 base.close.events.click();assert.equal(base.preview.paused,true);assert.equal(base['arcade-tab'].focused,true);
 const next=run([...catalog,{id:'AUD-999',category:'voices',collection:'arcade',file:'fixture.mp3',title:'Rook',note:'Arcade distress call'}]);
 assert.equal(next.assetIds()[0],'AUD-999');assert.ok(!next.assetIds().includes('AUD-066'));
 next.close.events.click();next.stations[1].events.click();assert.ok(next.assetIds().includes('AUD-999'));assert.ok(next.assetIds().includes('AUD-066'));assert.equal(next['collection-note'].hidden,true);
});
