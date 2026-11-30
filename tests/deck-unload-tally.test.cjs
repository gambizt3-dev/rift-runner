const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Pegasus deck displays the saved unload, finishes it once, and shows the same stock delta',async()=>{
 const res={metals:{strong:{},small:{}},he3:{strong:{},small:{}}};
 const panel={hidden:true,querySelectorAll:()=>Object.entries(res).map(([key,el])=>({dataset:{resource:key},querySelector:id=>el[id]}))},status={},progress={};
 let now=2500,order={acceptedAt:100,cargoAt:200},tick,writes=0,fetches=0;
 const window={location:{hostname:'test'},addEventListener(){},setInterval(fn){tick=fn;},RiftVessel:{id:'rift-carrier'}};
 window.RiftMissions={getSupply:()=>order,generation:()=>5,supplyVessel:m=>m.vessel??'rift-carrier',supplyUnloadMs:240000,
  deliverSupply(gen,time){writes++;assert.equal(gen,5);order.victoryAt=time;return order;},
  getSupplyDelivery:()=>order.victoryAt&&{metals:40,he3:60}};
 const document={hidden:false,addEventListener(){},getElementById:id=>({'deck-unload-tally':panel,'deck-unload-status':status,'deck-unload-progress':progress})[id]};
 vm.runInNewContext(read('deck-unload-tally.js'),{window,document,Date:{now:()=>now},fetch:async url=>{fetches++;assert.match(url,/rift-carrier\/stats$/);return {ok:true,json:async()=>({vesselId:'rift-carrier',version:1,capitalResources:{metals:400,he3:300}})};}});
 assert.equal(panel.hidden,true);assert.equal(fetches,0);
 order.unloadStartedAt=1000;tick();await new Promise(setImmediate);
 assert.equal(panel.hidden,false);assert.equal(status.textContent,'Unloading · 3:59');assert.equal(res.metals.strong.textContent,'400');assert.equal(writes,0);
 now=241000;tick();tick();
 assert.equal(status.textContent,'Cargo transferred');assert.equal(progress.hidden,true);assert.equal(writes,1);
 assert.equal(res.metals.strong.textContent,'440');assert.equal(res.he3.strong.textContent,'360');assert.equal(res.he3.small.textContent,'+60');
 window.RiftVessel.id='bifrost';tick();assert.equal(panel.hidden,true);
});
test('deck stat card floats without becoming part of the header flow',()=>{
 const page=read('carrier.html');
 assert.match(page,/#deck-unload-tally\{position:absolute;[^}]*inset-block-start:calc\(100% \+ 10px\);[^}]*pointer-events:none/);
 assert.match(page,/id="deck-unload-tally" aria-label="Pegasus cargo tally" hidden/);
});
