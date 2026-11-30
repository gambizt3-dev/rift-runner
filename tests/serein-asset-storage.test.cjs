const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
test('cargo assets are grouped under Mission 1 and tab links and keys preserve the catalogue',()=>{
 const html=read('serein-asset-storage.html'),js=read('serein-asset-storage.js');
 const mission=html.slice(html.indexOf('<section id="mission-1"'));
 assert.match(mission,/Mission 1 · Serein Cargo Run/);
 for(const id of ['play','props','art'])assert.match(mission,new RegExp('id="'+id+'"'));
 const elements={},window={},loc={hash:''};
 function el(id,controls=''){const attrs={'aria-controls':controls},handlers={};return elements[id]={attrs,handlers,setAttribute:(k,v)=>attrs[k]=v,getAttribute:k=>attrs[k],addEventListener:(k,v)=>handlers[k]=v,focus(){elements.focus=id;}};}
 const overview=el('tab-overview','overview'),cargo=el('tab-mission','mission-1');
 for(const id of ['overview','mission-1','open-mission'])el(id);
 const ctx=vm.createContext({document:{querySelectorAll:()=>[overview,cargo],getElementById:id=>elements[id]},window:{addEventListener:(k,v)=>window[k]=v},location:loc,history:{replaceState:(_,__,v)=>loc.hash=v}});
 vm.runInContext(js.slice(js.indexOf('const assetTabs=')),ctx);
 assert.equal(elements['mission-1'].hidden,false);assert.equal(elements.overview.hidden,true);
 cargo.handlers.keydown({key:'ArrowLeft',preventDefault(){}});
 assert.equal(loc.hash,'#overview');assert.equal(elements.focus,'tab-overview');assert.equal(elements['mission-1'].hidden,true);
 elements['open-mission'].handlers.click({preventDefault(){}});
 assert.equal(loc.hash,'#mission-1');assert.equal(elements.focus,'tab-mission');assert.equal(cargo.attrs['aria-selected'],'true');
 loc.hash='#overview';window.hashchange();assert.equal(overview.attrs['aria-selected'],'true');
 assert.match(js,/props\.forEach[\s\S]*art\.forEach/);
 assert.match(read('serein-assets.js'),/"id":"bay-worker","npcId":"npc22"/);
});
test('one collection contains all dock assets without changing existing asset IDs',()=>{
 const box=vm.createContext({window:{}});vm.runInContext(read('serein-assets.js'),box);
 const r=box.window.SereinAssets,id='mission-1.serein-cargo-run';
 const c=r.collections[id];
 assert.equal(Object.keys(r.collections).length,1);
 assert.equal(c.id,id);
 assert.deepEqual([...c.assets.slice(0,r.props.length)],[...r.props]);
 const ids=new Set(c.assets.map(asset=>asset.assetId));
 for(const group of [r.props,r.forkViews,r.art,c.generated])
  for(const asset of group)assert.ok(ids.has(asset.assetId),asset.assetId);
 assert.ok(c.assets.includes(r.props.find(a=>a.npcId==='npc22')));
 assert.equal(c.generated[0].fromAssetId,'serein.freighter');
 assert.match(read('serein-asset-storage.html'),/data-collection-id="mission-1\.serein-cargo-run"/);
 assert.match(read('serein-asset-storage.js'),/collections\[missionPanel\.dataset\.collectionId\]/);
});
