const assert=require('node:assert/strict'),test=require('node:test'),fs=require('fs'),vm=require('vm'),p=require('path');
const src=fs.readFileSync(p.join(__dirname,'../game.js'),'utf8'),book=fs.readFileSync(p.join(__dirname,'../story-book.js'),'utf8');
const slice=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
for(const voice of ['male','female',undefined])test('Serein flight radio respects the selected voice '+voice,()=>{
 const indicator={hidden:true},speaker={},copy={},pface={hidden:true,src:'',getAttribute(){return this.src}},plays=[];
 const cap={createBufferSource(){return {connect(){},disconnect(){},stop(){},start(t,offset,duration){plays.push([this.buffer.id,offset,duration]);}}},createGain(){return{gain:{value:0},connect(){},disconnect(){}}},currentTime:12};
 const g={window:{},globalThis:null,document:{hidden:false},state:'play',routeParked:false,
  sereinRadio:indicator,sereinRadioCopy:copy,sereinRadioSpeaker:speaker,sereinPlayerPortrait:pface,sereinRadioPortrait:{},sereinCockpitExterior:{naturalWidth:500},
  pendingCarrierSortie:null,audio:cap,master:{},sereinRadioPlayback:null,sereinRevealFx:null,supplyApproachVoice:null,supplyTrafficVoice:null,supplyDockVoice:null,
  supplyZone:null,arenaMusic:null,battleAudioOpen:()=>true,prepareSereinEscort(){},playWingRadioStatic(){},
  sereinExteriorAt:.16,sereinExteriorHold:5,sereinExteriorFadeOut:1.35,sereinCinema:()=>g.scene,sereinFlightCue:()=>g.scene,
  syncSereinCockpit(shot){g.shot=shot},paintStoryVoicePortrait(){},sereinStoryStation:()=>true};
 g.globalThis=g.window;const ctx=vm.createContext(g);vm.runInContext(book,ctx);
 vm.runInContext(slice('const sereinEscortScenes=','const sereinPilotFraction=')+
  'const sereinRadioAssets=new Map(sereinBanterFrames.flatMap(x=>x.recordings?Object.values(x.recordings).map(id=>[id,{context:audio,buffer:{id,duration:id.includes("piece-of-cake")?1.49:2.43}}]):x.recording?[[x.recording,{context:audio,buffer:{id:x.id,duration:x.end+.02}}]]:[]));'+
  slice('function syncSereinCinemaAudio()','function warmSereinCinema()'),ctx);
 const run=()=>vm.runInContext('syncSereinCinemaAudio()',ctx);
 g.pendingCarrierSortie={sereinGreeting:{radioClock:5.80},sereinRendezvous:{clock:.4},sereinBanterPilot:{callsign:'Aya',src:'pilot.png',voice}};
 run();assert.match(copy.textContent,/Coming up on your wing/);assert.equal(speaker.textContent,'COMMS · Aya');assert.equal(pface.hidden,false);assert.equal(copy.hidden,!!voice);assert.deepEqual(plays.map(x=>x[0]),voice?['serein-player-wing-'+voice+'.mp3']:[]);
 g.pendingCarrierSortie.sereinRendezvous.clock=2.72;run();assert.match(copy.textContent,/plenty of room/);assert.equal(pface.hidden,true);assert.equal(plays.at(-1)[0],'serein-escort-rendezvous-ack');
 run();assert.equal(plays.length,voice?2:1);
 g.scene={departing:true,clock:0,radioClock:23.7,exteriorShot:{clock:23.54}};
 run();assert.equal(copy.textContent,'Piece of cake.');assert.equal(copy.hidden,voice==='female');assert.equal(speaker.textContent,'COMMS · Aya');
 assert.deepEqual(plays.slice(voice?2:1).map(x=>x[0]),voice==='female'?['serein-player-piece-of-cake-female.mp3']:[]);
 g.scene.radioClock=26;run();assert.equal(indicator.hidden,true);assert.equal(plays.length,voice==='female'?3:voice?2:1);
 g.scene.radioClock=29;run();assert.equal(indicator.hidden,true);assert.ok(!plays.some(x=>x[0]==='serein-escort-parked-tag'));
});
