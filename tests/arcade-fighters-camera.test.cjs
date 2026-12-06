const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'../game.js'),'utf8');
test('Silent Wing interception and shared adaptive Arcade lens',()=>{
const before=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const base='const p={x:500,y:500,hp:1},arena={left:0,right:1000,top:0,bottom:1000};const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const inPlayerFireLane=()=>false,firstSightCover=()=>false;';
const intercept=Function(base+before('function silentWingIntercept','function flyArcadeEscort')+'return silentWingIntercept')();
const ai={x:680,y:470,r:15},foe={x:720,y:265,hp:10},run={phase:'combat'};
assert(intercept(ai,run,[foe],[],1,0,25)?.x===846,'ally seeks open flank');
assert(intercept(ai,{phase:'combat',hold:{}},[foe],[],1,0,25)===null,'hold untouched');
assert(intercept(ai,{phase:'edge-arrival'},[foe],[],1,0,25)===null,'scripted arrival untouched');
assert(intercept(ai,run,[{...foe,arcadeEntry:true}],[],1,0,25)===null,'enemy allowed to enter');
assert(intercept(ai,run,[{...foe,arcadeVaruk:true}],[],1,0,25)===null,'no boss pursuit');
assert(intercept(ai,run,[foe],[{x:846,y:402,r:360}],1,0,25)===null,'no intercept through rocks');
assert(intercept(ai,run,[foe],[],-1,0,25)?.x===594,'wingmen flank on separate sides');
const makeLens=Function('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));let elapsed=7;const p={},motion={matches:false},vanduls=[],formationEscorts=[];let scans=0;const arcadeTurretActive=()=>false,withinCamera=()=>true,arcadeCamera=(a,l,b)=>{if(!l||!b)throw Error("uses changing frame");scans++;return {}};'+before('function arcadeCrowdTarget','function arcadeCamera(anchor')+'return {arcadeCrowdTarget,stepArcadeCrowdLens,vanduls,motion}')();
assert(makeLens.arcadeCrowdTarget(0,20)===0&&makeLens.arcadeCrowdTarget(1,2)===.045&&Math.abs(makeLens.arcadeCrowdTarget(1,13)-.12)<1e-8&&Math.abs(makeLens.arcadeCrowdTarget(50,100)-.12)<1e-8,'small bounded zoom');
for(const hold of [undefined,{}]){
 const run={phase:'combat',hold};
 makeLens.vanduls.splice(0,makeLens.vanduls.length);
 makeLens.stepArcadeCrowdLens(run,1/60);assert(run.crowdZoom===0,'quiet view remains normal');
 makeLens.vanduls.push({hp:1});makeLens.stepArcadeCrowdLens(run,1/60);assert(run.crowdZoom>0&&run.crowdZoom<.01,'first hostile opens lens');
 makeLens.vanduls.splice(0,makeLens.vanduls.length,...Array.from({length:12},()=>({hp:1})));
 makeLens.stepArcadeCrowdLens(run,1/60);
 assert(run.crowdZoom>0&&run.crowdZoom<.01,'smooth wide lens in either mode');
 for(let i=0;i<180;i++)makeLens.stepArcadeCrowdLens(run,1/60);
 assert(run.crowdZoom>.11&&run.crowdZoom<=.12,'approaches cap');
 const large=run.crowdZoom;
 makeLens.vanduls.splice(0,makeLens.vanduls.length);
 makeLens.stepArcadeCrowdLens(run,1/60);
 assert(run.crowdZoom<large&&run.crowdZoom>large*.95,'ease back after crowd clears');
 makeLens.motion.matches=true;makeLens.stepArcadeCrowdLens(run,1/60);
 assert(run.crowdZoom===0,'reduce motion respects normal camera');
 makeLens.motion.matches=false;
}
assert(s.includes('foe.arcadeAttackGrace=2.05+Math.random()*.65;'),'shorter Resolute openings');
assert(s.includes('arcadeAttackGrace:Math.max(.7,1.9-duelWave*.12)'),'hold grace unchanged');
});
