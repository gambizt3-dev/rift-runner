const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Pegasus Deck Map finishes only an already-started unload, once, without a stock fetch or visible panel',()=>{
 let now=2500,order={acceptedAt:100,cargoAt:200},tick,writes=0;
 const window={addEventListener(){},setInterval(fn){tick=fn;},RiftVessel:{id:'rift-carrier'}};
 window.RiftMissions={getSupply:()=>order,generation:()=>5,supplyVessel:m=>m.vessel??'rift-carrier',supplyUnloadMs:240000,
  deliverSupply(gen,time){writes++;assert.equal(gen,5);order.victoryAt=time;return order;}};
 const document={hidden:false,addEventListener(){}};
 vm.runInNewContext(read('deck-unload-tally.js'),{window,document,Date:{now:()=>now},fetch:()=>{assert.fail('Do not fetch stock for Deck Map');}});
 assert.equal(writes,0);order.unloadStartedAt=1000;tick();assert.equal(writes,0);
 now=241000;window.RiftVessel.id='bifrost';tick();assert.equal(writes,0);
 window.RiftVessel.id='rift-carrier';tick();tick();assert.equal(writes,1);
});
test('only Hangar keeps the floating cargo stock display',()=>{
 const page=read('carrier.html');assert.doesNotMatch(page,/id="deck-unload-tally"/);
 assert.match(page,/deck-unload-tally\.js\?v=2/);
 assert.match(read('index.html'),/id="supply-unload-tally"/);
});
