'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const folder=path.resolve(__dirname,'..');
const repo=process.env.RIFT_REPO||path.resolve(folder,'../repo');
const {ShipModuleCatalogue:catalog}=require('../ship-module-catalogue.js');
test('each live ship family maps to a validated catalogue with no balancing fields',()=>{
 const expected=['rift-fighter','stocky-light-fighter','bastion-9','civilian-freighter','pegasus','bifrost','resolute','crosswind','red-grin','blackwake','repillian-scout'];
 assert.deepEqual(Object.keys(catalog.ships),expected);
 const ids=new Set();
 for(const ship of Object.values(catalog.ships)){
  assert.ok(ship.parts.length>=3);
  for(const ref of ship.parts){
   assert.deepEqual(Object.keys(ref),['id','note','state','quantity']);
   assert.ok(catalog.getModule(ref.id),ref.id);
   assert.ok(['existing','compatible','test','reference','concept'].includes(ref.state));
   assert.ok(Number.isSafeInteger(ref.quantity));
   assert.ok(ref.quantity>=1);
   ids.add(ref.id);
  }
 }
 const shop=fs.readFileSync(path.join(repo,'pilot-credits.js'),'utf8').split(' const hullCatalog=')[0];
 const buyable=[...shop.matchAll(/{id:'([^']+)',name:/g)].map(m=>m[1]);
 assert.equal(buyable.length,13);
 for(const id of buyable)assert.ok(catalog.getModule(id),id);
 for(const id of ['stocky-light-fighter','bastion-9']){
  const gun=catalog.getShip(id).parts.find(r=>r.id==='sparrow-s2');
  assert.equal(gun.quantity,2);
  assert.equal(gun.state,'existing');
 }
 assert.ok(catalog.ships['civilian-freighter'].parts.every(e=>catalog.modules[e.id].group!=='Weapon'));
 assert.ok(catalog.ships['red-grin'].parts.some(e=>e.id==='red-grin-broadside'));
 assert.ok(catalog.ships.crosswind.parts.some(e=>e.id==='crosswind-broadside'));
 assert.ok(catalog.ships.resolute.parts.some(e=>e.id==='corvette-twin-s4'&&e.quantity===4));
 assert.ok(catalog.ships.blackwake.parts.some(e=>e.id==='kestrel-h20-reserve-cell'&&e.quantity===2));
});
test('every published artwork entry resolves to a valid named WebP',()=>{
 for(const [id,module] of Object.entries(catalog.modules)){
  assert.deepEqual(Object.keys(module),['name','group','art','alt']);
  const basename=module.art.replace(/^\.\//,'');
  assert.match(basename,/^[a-z0-9-]+\.webp$/);
  const source=[path.join(folder,'new-assets',basename),path.join(folder,basename),path.join(repo,basename)].find(p=>fs.existsSync(p));
  assert.ok(source,id+': '+basename);
  const bytes=fs.readFileSync(source);
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 }
});
test('gallery filters by hull and distinguishes provisional designs',()=>{
 const element=(tag)=>({tag,value:tag==='select'?'all':'',children:[],append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},addEventListener(e,cb){this[e]=cb}});
 const select=element('select'),list=element('ul'),summary=element('p'),heading=element('h2');
 const targets={'module-ship':select,'module-list':list,'module-summary':summary,'module-heading':heading};
 const document={getElementById:id=>targets[id],createElement:element};
 const window={RiftShipModuleCatalogue:catalog,location:{search:'?ship=bifrost'}};
 vm.runInNewContext(fs.readFileSync(path.join(folder,'ship-module-gallery.js'),'utf8'),{document,window,URLSearchParams});
 assert.equal(heading.textContent,'Bifrost');
 assert.equal(list.children.length,4);assert.ok(list.children.every(r=>r.children.slice(3).some(x=>x.textContent==='Provisional concept')));
 assert.ok(list.children.every(r=>r.children[0].alt));
 select.value='bastion-9';select.change();
 assert.ok(list.children.some(r=>r.children.some(x=>x.textContent==='Sparrow S2 Gimbal Laser ×2')));
 assert.ok(!list.children.some(r=>r.children.some(x=>x.textContent==='Provisional concept')));
 select.value='all';select.change();
 assert.equal(list.children.length,Object.keys(catalog.modules).length);
});
test('frigate inspector keeps all five slots and uses each variant’s own broadside thumbnail',()=>{
 const source=fs.readFileSync([path.join(folder,'integration/frigate-loadout.js'),path.join(folder,'frigate-loadout.js'),path.join(repo,'frigate-loadout.js')].find(p=>fs.existsSync(p)),'utf8');
 for(const [variant,expected] of [['crosswind','crosswind-broadside'],['red-grin','red-grin-broadside']]){
  const slots=['engine','generator','storage','weapons','shield'].map(slot=>({dataset:{slot},prepend(node){this.art=node}}));
  const nodes={};
  const document={getElementById:id=>(nodes[id]??={}),querySelectorAll:()=>slots,createElement:()=>({})};
  const mk=id=>({id,name:id,loadout:{},art:'./hull.webp'});
  const window={RiftFrigateHulls:{crosswind:{}},RiftFrigateVariants:{crosswind:mk('crosswind'),redGrin:mk('red-grin')},RiftShipModuleCatalogue:catalog};
  const location={search:'?vessel='+variant};
  vm.runInNewContext(source,{document,window,location,URLSearchParams});
  assert.equal(nodes['frigate-module-gallery'].href,'./ship-modules.html?ship='+variant);
  assert.ok(slots.every(slot=>slot.art?.className==='module-slot-art'));
  assert.equal(slots.find(slot=>slot.dataset.slot==='weapons').art.src,catalog.getModule(expected).art);
 }
});
