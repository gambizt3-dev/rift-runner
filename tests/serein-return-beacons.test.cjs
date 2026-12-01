const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(process.env.RIFT_TEST_GAME||path.join(__dirname,'../game.js'),'utf8');
const stage=(reduced=false)=>{
 const labels=[],fills=[];
 const g=new Proxy({fillText(s){labels.push(s)},fill(){fills.push({color:this.fillStyle,alpha:this.globalAlpha})}},{get(t,k){return t[k]??(()=>{});}});
 const scope={g,TAU:2*Math.PI,motion:{matches:reduced},p:{x:1600,y:2500},supplyWorld:(z,x,y)=>({x:z.x+x,y:z.y+y}),supplyLocal:(z,x,y)=>({x:x-z.x,y:y-z.y}),clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),poly(){}};
 const i=src.indexOf('const sereinReturnHold='),j=src.indexOf('function stageSereinReturnEscort',i);
 const api=vm.runInNewContext(src.slice(i,j)+';({sereinReturnExit,sereinReturnBeacons,paintSereinReturnBeacons,paintSereinReturnObjective,sereinReturnGateReady})',scope);
 const z={x:100,y:0,outer:773.5,inner:430.5,unit:1.75,southExitY:2750,returnEscort:{joined:true},departedCargoBerth:true,farewell:{closed:false}};
 return {api,labels,fills,z,scope};
};
test('paired beacons guide south to the existing exit and wait for the escort',()=>{
 const {api,z,fills}=stage(),points=api.sereinReturnBeacons(z),exit=api.sereinReturnExit(z);
 assert.equal(points.length,8);
 assert.equal(points.at(-1).x,exit.x);assert.equal(points.at(-1).y,exit.y);
 assert.ok(points.every((p,i)=>p.y>z.y+z.outer&&(!i||p.y>points[i-1].y)));
 const view={x:exit.x-360,y:2400,w:720,h:420};
 z.returnEscort.joined=false;api.paintSereinReturnBeacons(z,view,0);assert.equal(fills.length,0);
 z.returnEscort.joined=true;api.paintSereinReturnBeacons(z,{...view,y:-750},0);assert.equal(fills.length,0);
 api.paintSereinReturnBeacons(z,view,0);assert.ok(fills.some(f=>f.color==='#ffd88f'));
 z.farewell.closed=true;fills.length=0;api.paintSereinReturnBeacons(z,view,0);
 assert.ok(fills.length>0);assert.ok(fills.every(f=>f.color!=='#ffd88f'));
 assert.deepEqual([...api.sereinReturnBeacons({...z,southExitY:null})],[]);
});
test('reduced motion keeps the markers steady, and return guidance uses the original carrier',()=>{
 const {api,z,scope,labels,fills}=stage(true),exit=api.sereinReturnExit(z);
 const view={x:exit.x-360,y:2400,w:720,h:420};
 api.paintSereinReturnBeacons(z,view,1);const a=fills.map(f=>f.alpha);
 fills.length=0;api.paintSereinReturnBeacons(z,view,23);assert.deepEqual(fills.map(f=>f.alpha),a);
 scope.p.y=exit.y;api.paintSereinReturnObjective(z,view);assert.equal(labels.at(-1),'TESSA ON COMMS');
 z.farewell.closed=true;
 for(const name of ['Bifrost','Pegasus']){z.trafficVessel=name;api.paintSereinReturnObjective(z,view);assert.equal(labels.at(-1),'RETURN TO '+name.toUpperCase());}
});
