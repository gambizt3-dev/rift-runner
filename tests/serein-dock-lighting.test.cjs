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

test('the dock selectively grades prop copies, leaves emitters bright and preserves alpha',()=>{
 const rgba=[244,174,35,255, 26,111,246,238, 239,219,186,255, 38,199,245,255, 0,0,0,0];
 let reads=0;const output=new Uint8ClampedArray(rgba);
 const ctx={drawImage(){},getImageData(){reads++;return {data:output};},putImageData(){}};
 const document={createElement:()=>({getContext:()=>ctx})};
 const snippet=source('const cargoPropTones','const floor=');
 const create=cargoMission=>vm.runInNewContext(snippet+';cargoPropImage',{cargoMission,document});
 const asset={naturalWidth:5,naturalHeight:1};
 const mission=create(true),concept=create(false);
 assert.notEqual(mission(asset),asset,'mission draws a cache copy');
 assert.equal(mission(asset),mission(asset));assert.equal(reads,1,'one pixel pass per source, not per frame');
 assert.ok(output[0]<210&&output[0]-output[2]<120,'safety paint becomes muted ochre');
 assert.ok(output[6]-output[4]<120,'blue canisters become slate blue');
 assert.ok(output[10]>=output[8],'warm freighter panels become cooler off-white');
 assert.deepEqual([...output.slice(12)],[...rgba.slice(12)],'cyan emitter and transparent pixel are untouched');
 assert.deepEqual([output[3],output[7],output[11]],[255,238,255]);
 assert.equal(concept(asset),asset);assert.equal(reads,1,'standalone art is untouched');
 assert.match(s,/paintPropLights\(p\);/);
 assert.match(s,/p===bayWorker\?p.image:cargoPropImage\(p.image\)/);
});

test('Serein cargo sky has independent points and steady camera parallax',()=>{
 const layers=vm.runInNewContext(source('const stars=','let lookX=')+source('function paintDockSky','function paintRingMeteors')+';({cargoStars,paintDockSky})',{
  cargoMission:true,motionPreference:{matches:false},ctx:{fillRect(){},beginPath(){},arc(){},fill(){}}
 });
 assert.equal(layers.cargoStars.length,122);
 const points=Array.from(layers.cargoStars,({u,v})=>[u,v]);
 const areas=new Set(points.map(([u,v])=>Math.floor(u*4)+':'+Math.floor(v*4)));
 assert.equal(areas.size,16);
 // The previous stars repeated one direction/distance between every pair.
 const steps=new Set(points.slice(1).map(([u,v],i)=>[(u-points[i][0]).toFixed(2),(v-points[i][1]).toFixed(2)].join(':')));
 assert.ok(steps.size>100);
 assert.match(s,/paintDockSky\(w,h,t,flightReveal,camX,camY\)/);
 assert.match(s,/if\(!cargoMission\)paintRingMeteors/);
 assert.match(s,/neutralizeSereinMetal\(g,plate.width,plate.height,.70\)/);
 assert.match(s,/rgba\(14,32,56,.24\)/);
});
