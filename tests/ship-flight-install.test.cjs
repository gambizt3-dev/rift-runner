'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.resolve(__dirname,'..',n),'utf8'),g=read('game.js');
const {ShipModuleCatalogue:cat}=require('../ship-module-catalogue.js');
const defs=require('../ship-definitions.js');
const slice=(from,to)=>g.slice(g.indexOf(from),g.indexOf(to,g.indexOf(from)));
test('all eleven model fits resolve pictured drive, generator and reserve modules, with exact player slots',()=>{
 a.equal(Object.keys(cat.ships).length,11);
 for(const id of Object.keys(cat.ships)){
  const fit=cat.flightLoadout(id);
  for(const slot of ['drive','generator','storage'])a.ok(fit[slot]?.art,id+': '+slot);
 }
 const engine={speedRating:11},fit=cat.flightLoadout('winged',{drive:'surge-7-thruster',generator:null,storage:'kestrel-h30-reserve-cell',primary:null},{drive:engine});
 a.equal(fit.hull,'rift-fighter');a.equal(fit.drive.spec,engine);
 a.equal(fit.primary,undefined);a.equal(fit.generator,undefined);
 a.equal(cat.flightLoadout('bastion-9').secondary.id,'sparrow-s2');
 a.equal(cat.flightLoadout('civilian-freighter').primary,undefined);
});
test('equipped drive, generator and battery drive the real fighter power loop; fivefold reserves preserve shot cost',()=>{
 const v={p:{he3:998,flightModules:cat.flightLoadout('rift-fighter',null,{drive:{he3PerSecond:1},generator:{he3PerSecond:2},storage:{capacityHe3:1000}})},clamp:(x,min,max)=>Math.min(max,Math.max(min,x))};
 vm.createContext(v);
 vm.runInContext(slice('function simulateFlightPower(', 'function showFlightPower(')+slice('const batteryProfiles=', 'const shieldProfiles=')+';this.cells=batteryProfiles;',v);
 a.equal(v.simulateFlightPower(1,true),true);a.equal(v.p.he3,999);
 a.equal(v.simulateFlightPower(1,false),true);a.equal(v.p.he3,1000);
 a.ok(v.spendShotHe3(1));a.equal(v.p.he3,999);
 a.equal(v.cells['kestrel-h20-reserve-cell'].capacityHe3,1000);
 a.equal(v.cells['kestrel-h30-reserve-cell'].capacityHe3,1500);
 a.match(read('carrier-shop.html'),/Stores 1,000 He3/);
 a.match(read('carrier-shop.html'),/Stores 1,500 He3/);
});
test('SANDBOX fits supply the actual controls and initial bank without changing handling or regeneration',()=>{
 const fleet=[{x:0,y:0},{x:3,y:4},{x:6,y:7},{x:9,y:10}];
 const factors=[...defs.capitalShips,defs.get('pegasus')];
 const hp={pegasus:360,crosswind:66,resolute:110,bifrost:360};
 const scope={fleet,corvette:fleet[2],factors,scaleCapitalPower:defs.capitalPower,scaleFlyHullHp:hp,scaleFlyDriveModule:defs.hyperdrive,astralShieldModule:{capacity:200},flightModuleFit:cat.flightLoadout,
   lengths:[1,1,1,1],widths:[1,1,1,1],hulls:[[],[],[],[]],pads:[],referenceFlights:[]};
 vm.runInNewContext(slice(' for(const [group,h] of fleet.entries()){',' frigate.helmBroadside='),scope);
 a.deepEqual(fleet.map(h=>h.power.capacity),[2000,2000,5000,2000]);
 a.deepEqual(fleet.map(h=>h.power.he3),[2000,2000,5000,2000]);
 a.deepEqual(fleet.map(h=>h.power.generation),[2,2,2,2]);
 for(const [i,h] of fleet.entries())a.equal(h.profile,factors[i].handling);
 a.equal(fleet[2].flightModules.shield.id,'astral-shield');
 a.equal(fleet[2].flightModules.secondaryShield.id,'reactive-shield');
 a.equal(fleet[3].flightModules.drive.id,'bifrost-main-drive');
 a.equal(fleet[1].flightModules.jump.id,'capital-hyperdrive');
 a.match(g,/flightModules:flightModuleFit\('repillian-scout'/);
 a.match(g,/flightModules:flightModuleFit\('red-grin'/);
 a.match(g,/flightModules:flightModuleFit\('blackwake'/);
});
