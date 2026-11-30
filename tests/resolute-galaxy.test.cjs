const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const source=read('galaxy-map.js');
function load(){
 const worldW=2400,tiles={reach:{col:0},frontier:{col:1}};
 const box=vm.createContext({worldW,tiles,escortDestination:'bifrost',escortMode:'returning',
  escortCarrier:id=>id==='bifrost'?{x:578,y:200,sector:'reach'}:{x:100,y:300,sector:'reach'},
  escort:{mode:'returning',x:100,y:200,sector:'reach'},escortPatrolClock:0,escortDepartureClock:0});
 const segment=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(segment('const escortSpeed=', 'let escortRidePing=')+segment('function stepEscort(', 'const escortPanel=')+
   segment('function escortLegDistance(', 'function advanceEscortPatrol(')+
   '\nglobalThis._test={pace:escortSpeed,step:stepEscort,estimate:escortRideEstimate};',box);
 return box._test;
}
test('Resolute travels at 44 units per second and the ETA follows the same pace',()=>{
 const {pace,step,estimate}=load();
 assert.equal(pace,44);
 const dest={x:578,y:200,sector:'reach'},craft={mode:'returning',x:100,y:200,sector:'reach'};
 assert.equal(estimate(),10);
 step(craft,dest,2);assert.equal(craft.x,188);assert.equal(craft.y,200);
 assert.equal(craft.heading,90);
 step(craft,dest,8);assert.equal(craft.x,540);
 assert.equal(step(craft,dest,.1),true);assert.equal(craft.attachedTo,'bifrost');
});
test('sprite points toward all cardinal and diagonal travel headings, including crossing a sector',()=>{
 const {step}=load();
 for(const [x,y,heading] of [[0,-1,0],[1,-1,45],[1,0,90],[1,1,135],[0,1,180],[-1,1,225],[-1,0,270],[-1,-1,315]]){
  const craft={mode:'independent',x:500,y:500,sector:'reach',target:{x:500+x*100,y:500+y*100,sector:'reach'}};
  step(craft,null,1);assert.equal(craft.heading,heading);
 }
 const craft={mode:'independent',x:2390,y:410,sector:'reach',target:{x:90,y:410,sector:'frontier'}};
 step(craft,null,1);assert.equal(craft.sector,'frontier');assert.equal(craft.x,34);assert.equal(craft.heading,90);
 assert.match(source,/nearView=viewMode==='ship'\|\|viewMode==='local'/);
 assert.match(source,/if\(nearView\)changed\(escortChibi,'transform','rotate\('/);
 assert.match(source,/admiralMedallion\(escortFace/);
 assert.match(read('galaxy-map.html'),/galaxy-map\.js\?v=resolute-pixel-pace-1/);
});
