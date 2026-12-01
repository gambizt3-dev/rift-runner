const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('cargo mission hides worker portrait overlays but retains the NPC, text, and voice',()=>{
 const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'serein-dock-concept.html'),'utf8'),js=fs.readFileSync(path.join(root,'serein-dock-concept.js'),'utf8');
 a.match(html,/body\[data-worker-scene\] :is\(#worker-message,#worker-call,#worker-taunt\) img\{display:none\}/);
 for(const id of ['worker-message','worker-call','worker-taunt'])a.match(html,new RegExp('id="'+id+'" role="status"'));
 a.match(js,/if\(cargoMission\)document.body\?\.setAttribute\("data-worker-scene",""\)/);
 a.match(js,/props\.find\(p=>p\.id==='bay-worker'\)/);
 a.match(js,/paintSmokingWorker\(p,rect,t\)/);a.match(js,/void playWorkerVoice\(workerClock\)/);
});
