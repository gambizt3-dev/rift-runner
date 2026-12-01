const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.RIFT_DOCK_ROOT||path.join(__dirname,'..');
const s=fs.readFileSync(path.join(root,'serein-dock-concept.js'),'utf8');
const source=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function harness(cargoMission) {
 const draw=[],lamps=[],rotating=[],stops=[],fill=[],work=[];
 class Shade{addColorStop(n,c){stops.push([n,c]);}}
 const tone={getImageData:()=>({data:new Uint8ClampedArray()}),putImageData(){},drawImage:()=>draw.push('source'),createLinearGradient:()=>new Shade(),createRadialGradient:()=>new Shade(),fillRect(){fill.push(this.globalCompositeOperation);}};
 const env={cargoMission,W:1174,H:1339,sceneLamps:{floor:{}},railEmitters:[[10,20],[25,35]],document:{createElement:()=>({getContext:()=>tone})},
  paintCargoWorkLight:()=>work.push(1),drawLightField:(...a)=>draw.push(a.at(-1)),localLamp:(...a)=>lamps.push(a),paintRotatingBeacon:(...a)=>rotating.push(a)};
 const api=vm.runInNewContext(source('let cargoDeckTone=null','function paintPropLights')+';({makeCargoDeckTone,paintDeckLamps})',env);
 return {api,draw,lamps,rotating,stops,fill,work};
}
test('mission lighting is baked once onto the deck silhouette, not across actors or controls',()=>{
 const {api,stops,fill,draw}=harness(true);
 const result=api.makeCargoDeckTone({naturalWidth:1174,naturalHeight:1339});
 assert.equal(result.width,1174);assert.equal(result.height,1339);
 assert.deepEqual(draw,['source']);
 assert.deepEqual(fill,['source-atop','source-atop']);
 assert.equal(stops.length,6);
 assert.match(s,/if\(cargoMission\)cargoDeckTone=makeCargoDeckTone\(floor\)/);
 assert.ok(s.indexOf('ctx.drawImage(cargoDeckTone??floor')<s.lastIndexOf('paintDockActor(moving,t)'));
 assert.match(s,/paintLaunchedShip\(t\);paintCargoTarget\(t,true\)/);
 assert.match(s,/strokeText\(label,bx,labelY\);ctx.fillText\(label,bx,labelY\)/);
 assert.match(fs.readFileSync(path.join(root,'serein-dock-concept.html'),'utf8'),/serein-dock-concept\.js\?v=worker-audio-3-industrial-light-1/);
});
test('the live mission removes sweeping neon while the standalone concept keeps its original lighting',()=>{
 const mission=harness(true),concept=harness(false);
 mission.api.paintDeckLamps(1000);concept.api.paintDeckLamps(1000);
 assert.deepEqual(mission.draw,[.24]);assert.deepEqual(concept.draw,[.88]);
 assert.equal(mission.rotating.length,0);
 assert.equal(mission.work.length,1);
 assert.equal(concept.work.length,0);assert.equal(concept.rotating.length,2);
 assert.ok(mission.lamps.length>0);
 assert.match(s,/function paintCargoWorkLight\(\)\{[\s\S]*?ctx\.clip\(\);[\s\S]*?createRadialGradient/);
 assert.match(s,/ctx\.drawImage\(cargoDeckTone\?\?floor,0,0,W,H\);paintDeckLamps\(t\)/);
 assert.match(s,/cargoMission\?\.12:\.80\);\s*if\(!cargoMission\)paintRingPulses/);
});
