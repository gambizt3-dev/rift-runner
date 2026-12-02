const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(process.env.RIFT_TEST_GAME||__dirname+'/../game.js','utf8');
function fixture({reduced=false,carrier='Pegasus',stockAvailable=true}={}){
 const vals={metals:carrier==='Pegasus'?400:701,he3:carrier==='Pegasus'?300:213};
 const cargo={metals:40,he3:60},slot={},hud={},states={},retry={},starts=[],commits=[],totals={},row=(key)=>({dataset:{resource:key},querySelector:sel=>totals[key][sel]});
 for(const k in cargo)totals[k]={strong:{},small:{}};
 const tally={dataset:{},toggleAttribute(k,v){this[k]=v},querySelectorAll:()=>Object.keys(cargo).map(row)};
 slot.append=hud.append=h=>h.parentElement=v.hangarDialog.open?slot:hud;
 const saved={acceptedAt:2,cargoAt:3,cargoManifest:cargo};
 const mission={supplyUnloadMs:240000,supplyManifest:cargo,startSupplyUnload(g,stamp,now){starts.push([g,stamp,now]);saved.unloadStartedAt=now;return saved;},deliverSupply(g,now){commits.push([g,now]);saved.victoryAt=now;return true;},getSupplyDelivery:()=>cargo};
 const dom={'supply-unload-tally':tally,'supply-unload-state':states,'hangar-unload-slot':slot,'supply-unload-retry':retry};
 retry.addEventListener=()=>{};
 const v=vm.createContext({window:{setInterval(){},RiftMissions:mission},document:{getElementById:k=>dom[k]},Intl,Date:{now:()=>v.clock},performance:{now:()=>v.clock},motion:{matches:reduced},clock:100,capitalShip:{phase:'flight',supplyReturned:true,supplyStock:{base:stockAvailable?vals:null,pending:false}},state:'play',supplyZone:null,flightMode:{supplyRun:true},supplyHere:()=>true,hangarDialog:{open:false},routeParked:false,supplyHud:hud,supplyOrder:()=>saved,currentCharacterGeneration:()=>7});
 vm.runInContext(source.slice(source.indexOf('const supplyTally=document'),source.indexOf('function updateSupplyHud()')),v);
 return {v,saved,starts,commits,tally,states,slot,hud,vals,step(t){v.clock=t;return vm.runInContext('syncSupplyUnloadDisplay()',v)},values(){return Object.keys(cargo).map(k=>totals[k].strong.textContent)}};
}
for(const carrier of ['Pegasus','Bifrost'])test(carrier+' landing rolls both numbers without altering transfer timing',()=>{
 const f=fixture({carrier});const {v,saved,starts,commits,vals}=f;
 f.step(100);a.equal(starts.length,0);
 v.capitalShip.phase='docked';f.step(200);a.deepEqual(starts,[[7,2,200]]);
 a.deepEqual(f.values(),[String(vals.metals),String(vals.he3)]);a.match(f.states.textContent,/Projected stock/);
 v.state='menu';v.hangarDialog.open=true;
 f.step(8800);a.equal(f.tally.parentElement,f.slot);a.deepEqual(f.values(),[String(vals.metals),String(vals.he3)]);
 a.equal(f.states.textContent,'Counting cargo…');
 for(let t=8925;t<=10675;t+=125)f.step(t);
 a.deepEqual(f.values(),[String(vals.metals+20),String(vals.he3+30)]);
 for(let t=10800;t<=12050;t+=125)f.step(t);
 a.deepEqual(f.values(),[String(vals.metals+40),String(vals.he3+60)]);a.equal(saved.victoryAt,undefined);a.deepEqual(commits,[]);
 f.step(18000);a.equal(f.tally.hidden,true);
 a.equal(f.step(240200),'done');a.equal(f.tally.hidden,false);a.equal(commits.length,1);
 a.deepEqual(f.values(),[String(vals.metals+40),String(vals.he3+60)]);
 a.equal(f.step(242450),'done');a.equal(f.states.textContent,'Cargo transferred');a.equal(commits.length,1);
});
test('replay does not award or display stock; reduced motion still shows exact totals',()=>{
 const f=fixture({reduced:true});f.v.capitalShip.phase='docked';f.v.flightMode.supplyReplay=true;
 a.equal(f.step(200),'replay-done');a.equal(f.tally.hidden,true);a.equal(f.starts.length,0);
 f.v.flightMode.supplyReplay=false;f.step(300);a.deepEqual(f.values(),['440','360']);
});
test('a late stock fetch gets a visible count-up; missing data never invents stock',()=>{
 const f=fixture({stockAvailable:false});f.v.capitalShip.phase='docked';f.v.capitalShip.supplyStock.pending=true;f.step(200);
 f.v.hangarDialog.open=true;f.step(300);f.v.capitalShip.supplyStock.pending=false;f.step(3900);
 a.equal(f.tally.hidden,false);a.deepEqual(f.values(),['0','0']);for(let t=4025;t<=7150;t+=125)f.step(t);a.deepEqual(f.values(),['40','60']);
});

test('first Hangar entry counts a transfer confirmed in the cockpit and pauses in background',()=>{
 const f=fixture({reduced:true});const {v}=f;
 v.capitalShip.phase='docked';f.step(1000);
 f.step(241000);f.step(243500);a.deepEqual(f.values(),['440','360']);
 v.state='menu';v.hangarDialog.open=true;
 f.step(247000);a.deepEqual(f.values(),['400','300']);
 for(let t=247125;t<=248250;t+=125)f.step(t);
 a.deepEqual(f.values(),['410','315']);
 v.document.hidden=true;f.step(248375);a.equal(f.tally.hidden,true);
 v.document.hidden=false;f.step(259000);a.deepEqual(f.values(),['410','315']);
 for(let t=259125;t<=261000;t+=125)f.step(t);
 a.deepEqual(f.values(),['440','360']);a.equal(f.states.textContent,'Cargo transferred');
 a.equal(f.commits.length,1);
});
