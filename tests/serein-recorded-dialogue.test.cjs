const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.RIFT_AUDIO_ROOT||path.join(__dirname,'..');
const game=fs.readFileSync(path.join(root,'game.js'),'utf8'),dock=fs.readFileSync(path.join(root,'serein-dock-concept.js'),'utf8');
test('temporary voiced lines are now text-only without dropping approved Serein recordings',()=>{
 if(game.includes('const recordedSupplyVoice=')){
  const policy=vm.runInNewContext(game.match(/const recordedSupplyVoice=[^;]+;/)[0]+'recordedSupplyVoice');
  a.equal(policy({file:'Tessa-Bifrost-Docking-Draft.mp3'}),null);
  a.equal(policy({file:'Tessa-Serein-Docking-Clearance.mp3'}),'./Tessa-Serein-Docking-Clearance.mp3');
 }else{
  for(const [part,name] of [['Docking','supplyDockReplyAudio'],['Farewell',"'./Serein-Farewell.mp3'"],['Apology',"'./Tessa-Serein-Hot-Mic-Apology.mp3'"]]){
   const line=game.split('\n').find(s=>s.includes('playSupplyDockVoice(')&&s.includes('tessaBifrostDraft.'+part+'.seconds'));
   a.ok(line?.includes('?null:'+name),part);
  }
  a.match(game,/zone\.comms=trafficReplyCopy\(zone\);zone\.commsUntil=elapsed\+12;\s*if\(!soundOn\|\|zone\.ship\?\.vessel===bifrostCapital\)return;/);
 }
 a.doesNotMatch(dock,/fetch\([^\n]+Hand-Loading-Draft/);
 a.match(dock,/Serein-Loading-Bay-Worker-Cargo-Instructions\.mp3/);
 a.match(dock,/serein-bay-worker-taunt\.mp3/);
 if(dock.includes('const workerVoiceUrl='))a.match(dock,/!\/-Draft\\\.mp3\$\/i\.test\(workerCue\.recording\)/);
 else a.match(dock,/if\(cargoMission\|\|!roomSoundOn\(\)\|\|document\.hidden\|\|!bootAudio\)return;/);
});
