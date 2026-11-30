'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(process.env.SANDBOX_GAME_SOURCE??path.join(__dirname,'..','game.js'),'utf8');
const cut=(start,end)=>{
 const a=src.indexOf(start),b=src.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,`${start} → ${end}`);
 return src.slice(a,b);
};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const freeze=make=>JSON.parse(JSON.stringify(make));
function session(){
 const c={
  carrierMaxHp:360,resoluteBattleHP:110,elapsed:10,flightMode:{scaleFly:true},
  state:'play',arena:{left:-100,right:100,top:-100,bottom:100},
  guns:{blaster:{kind:'energy'},ballistic:{kind:'ballistic'}},
  crosswindBroadside:{damage:22},resoluteTwinGun:{damage:6},
  shipDefinitions:{ballisticShieldBypass:{ballistic:0}},p:{hp:20},
  scaleFlyHelm:()=>null,clamp,
  activeScaleOuterWall:h=>h.outerWall?.hp>0,scaleOuterWallShape:()=>null,
  scaleFlyKineticType:shot=>shot.weapon==='ballistic'?'ballistic':null,
  scaleProjectileBody:()=>({rows:[]}),
  sweepScaleFlyShield:(s,h,shot,dx)=>shot.x<0&&shot.x+dx>=0?-shot.x/dx:null,
  sweepCapitalPlating:(body,h,shot,dx,dy,maxT)=>shot.x<=6&&shot.x+dx>=6&&(6-shot.x)/dx<maxT?(6-shot.x)/dx:null,
  resolveHeavyShieldHit:(charge,damage,kinetic)=>({hp:Math.max(0,charge-damage),depleted:charge>0&&damage>=charge,through:kinetic?Math.max(0,damage-charge):0}),
  playEventFx(){},stopProjectileVoice(){},burstRing(){},playShieldStop(){},playHullImpact(){},
  noteScaleShieldRipple(){},addLargeShieldRipple(){},deployScaleOuterWall(){},startScaleShieldCooldown(){},addScaleFlyImpulse(){},
  rechargeScaleReactiveShield(){},noteShieldRecharge(){},syncScaleFlyPower(){},scaleShieldRechargeStep:2,scaleBackupWall:{draw:3},
  reflectScaleAstralRound:()=>false,activateScaleShield:()=>false,
  window:{}
 };
 vm.createContext(c);
 vm.runInContext(cut('const scaleFlyHullHp=','const scaleFlyLand=')+
  cut('function rechargeScaleFlyShields(','// Crosswind shot runs')+
  cut('function stepScaleFlyGuns(','function syncScaleFlyHelm()')+
  '\nthis.hullHpFixture=scaleFlyHullHp;',c);
 const ship={group:0,sector:0,shield:5,shieldMax:5,hp:360,maxHp:360,power:{capacity:1000,he3:1000,generation:0,shieldDraw:0},drive:{}};
 const s={fleet:[ship],sector:0,targets:[],broadsideSmoke:[],helmShots:[],corvette:{resoluteGuns:[]},frigate:{},parked:true};
 return {c,s,ship,fire:(shot,dt)=>{s.helmShots=[shot];c.stepScaleFlyGuns(s,dt);}};
}
test('all four SANDBOX ships start with their existing class pools and have labeled HP in flight and overview',()=>{
 const {c}=session();
 assert.deepEqual(freeze(c.hullHpFixture),{pegasus:360,crosswind:66,resolute:110,bifrost:360});
 assert.match(cut('function makeScaleFlyLineup(){','function scaleFlyWorld('),/Object\.assign\(h,\{group,sector:0,hp:maxHp,maxHp/);
 assert.match(cut('function syncScaleFlyPower(','function rechargeScaleReactiveShield('),/scaleFlyHullText\(helm\)/);
 assert.equal(c.scaleFlyHullText({hp:359.5,maxHp:360}),'Hull 360 / 360 HP');
 assert.equal(c.scaleFlyHullText({hp:0,maxHp:360}),'Hull 0 / 360 HP · Disabled');
 assert.equal(cut('function paintScaleFlyLineup(','function paintScaleFlyEdge(').match(/scaleFlyHullText\(/g).length,2);
});
test('protected impacts leave hull intact while plating impacts spend only damage that actually reaches it',()=>{
 const {c,s,ship,fire}=session();
 const round=(weapon,damage)=>({sector:0,group:-1,weapon,damage,x:-2,y:0,vx:80,vy:0,life:2});
 fire(round('blaster',2),.2);
 assert.equal(ship.shield,3);assert.equal(ship.hp,360);assert.equal(s.helmShots.length,0);
 fire(round('blaster',7),.2);
 assert.equal(ship.shield,0);assert.equal(ship.hp,360);
 // A kinetic round spills over from the shield. A second sweep must
 // actually hit the hull before the remaining damage is applied.
 ship.shield=3;ship.shieldCollapseUntil=0;
 const hit=round('ballistic',11);
 fire(hit,.2);
 assert.equal(ship.shield,0);assert.equal(ship.hp,360);assert.equal(hit.damage,8);
 c.stepScaleFlyGuns(s,.5);
 assert.equal(ship.hp,352);assert.equal(s.helmShots.length,0);
 fire({...round('blaster',10),group:0},.2);
 assert.equal(ship.hp,352,'the ship cannot hit itself');
 fire({...round('blaster',10),sector:1},.2);
 assert.equal(ship.hp,352,'shots in another sector do not leak HP');
});
test('zero hull disables the ship in place, does not recharge, and keeps landing geometry',()=>{
 const {c,s,ship,fire}=session(),pad={group:0};
 Object.assign(ship,{hp:4,shield:0,vx:90,vy:15,invMass:1,thrust:1,autoMove:true,slowTurn:{},activeShield:{pending:true},
  outerWall:{hp:0},reactiveShield:{shield:0,shieldMax:0},helmBroadside:{burst:{}},resoluteGuns:[{pending:{}}]});
 s.pads=[pad];
 fire({sector:0,group:-1,weapon:'blaster',damage:6,x:-2,y:0,vx:80,vy:0,life:2},.2);
 assert.equal(ship.hp,0);assert.equal(ship.shield,0);assert.equal(ship.vx,0);assert.equal(ship.vy,0);assert.equal(ship.invMass,0);
 assert.equal(ship.activeShield.pending,false);assert.equal(ship.helmBroadside.burst,null);assert.equal(ship.resoluteGuns[0].pending,null);
 assert.equal(s.pads[0],pad);
 c.rechargeScaleFlyShields(s,20);
 assert.equal(ship.hp,0);assert.equal(ship.shield,0);
});
