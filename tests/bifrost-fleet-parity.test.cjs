const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const game=fs.readFileSync(process.env.RIFT_TEST_GAME||__dirname+'/../game.js','utf8');
const sub=(s,e)=>game.slice(game.indexOf(s),game.indexOf(e,game.indexOf(s)));
test('Bifrost reuses Sandbox dimensions in launch and carrier handoff without borrowing Pegasus pads or shield',()=>{
 let images=[];
 const v=vm.createContext({window:{},capitalCourse:{width:292,height:438,speed:38},Math,
  fullBattleScalePreview:false,flightMode:{},capitalArt:new Map(),carrierHullOwner:new WeakMap(),carrierMaxHp:360,
  p:{},dockVoice:null,dockReturnVoice:null,setDockPortrait(){},flightModuleFit(){return{};},captureFleetBackdropOnEntry(){},
  updateCapital(){},placeBerthPilot(x,y){v.placed=[x,y]},loadPegasusDetail(){images.push('pegasus')},bifrostConceptTexture(){images.push('bifrost')},loadCapitalIdentity(){},
  capitalBerth:{parkScale:.33},bifrostPads:[[-77,71],[77,71],[-88,112],[88,112]],capitalPads:[[-12,84],[12,84],[-12,128],[12,128]],bifrostLift:{x:-50,y:102},capitalLift:{x:0,y:79},
  capitalShip:null,cones:null
 });
 vm.runInContext(fs.readFileSync(__dirname+'/../ship-definitions.js','utf8'),v);
 vm.runInContext(`const shipDefinitions=window.RiftShipDefinitions;const scaleFlyArt=shipDefinitions.capitalShips;const pegasusCapital={id:'pegasus',name:'Pegasus',sections:[[0,0,60]]},bifrostCapital={id:'bifrost',name:'Bifrost',sections:[[0,0,60]]};`
   +sub('function scaleFlyHullArt','let bifrostScaleArt')+sub('function bifrostScaleFactor','function makeScaleFlyLineup')
   +sub('function launchCapitalTest','function transferAvailable')+sub('function berthWorld','function berthVelocity'),v);
 const run=x=>vm.runInContext(x,v);
 run('launchCapitalTest(bifrostCapital,true)');
 const b=v.capitalShip, scale=b.worldScale;
 a.ok(scale.x>1&&scale.y>1);
 a.equal(scale.length,run('bifrostScaleFactor().length'));a.equal(scale.length,run('scaleFlyHullArt(0).length'));
 a.equal(scale.shield,null);
 a.equal(b.pads,v.bifrostPads);a.equal(b.lift,v.bifrostLift);a.deepEqual(v.placed,[-88,112]);
 a.equal(b.hull[0].r,60*Math.min(scale.x,scale.y));
 a.equal(run('berthWorld({...capitalShip,x:0,y:0,aim:-Math.PI/2}, ...bifrostPads[2]).x'),-88*scale.x);
 run('launchCapitalTest(bifrostCapital,true,{distance:2})');
 a.equal(v.capitalShip.phase,'flight');a.equal(v.capitalShip.worldScale.y,scale.y);
 run('launchCapitalTest(pegasusCapital,true)');
 a.equal(v.capitalShip.worldScale.shield,160);a.notEqual(v.capitalShip.pads,v.bifrostPads);
 a.deepEqual(images,['bifrost','bifrost','pegasus']);
 run('launchCapitalTest(bifrostCapital,false,null,"Carrier test")');a.equal(v.capitalShip.worldScale,null);
 a.match(game,/factors.push\(bifrostScaleFactor\(factors\[0\]\)\)/);
 a.match(game,/capitalShip.vessel===bifrostCapital\?bifrostConceptTexture\(false\):pegasusDetailArt/);
});
