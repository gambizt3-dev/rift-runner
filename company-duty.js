'use strict';
(function (root) {
 const systems=['drive','sensors','shield'];
 const paths={
  'rift-carrier':{
   name:'Pegasus',commander:'Admiral Bishop',tender:'Harborlight',title:'Lantern Run',
   stages:[
    ['Find the convoy','Mara needs the freighters inside the shield corridor. Find their beacons without letting your little tender fall behind.',6,[2,3,1]],
    ['Hold the lane','The last freighter has a damaged drive. Stay with it while keeping the tender’s shield up through the debris.',6,[2,1,3]],
    ['Screen the relief ship','Bishop assigns you to a Crosswind-class frigate. Cover the relief ship and track both flanks.',9,[2,3,4]],
    ['Clear the convoy','Take the final escort shift on the frigate. Keep the convoy moving until its last ship jumps.',9,[4,2,3]]
   ]
  },
  'bifrost':{
   name:'Bifrost',commander:'Admiral Adaline',tender:'Snow Petrel',title:'White Signal',
   stages:[
    ['Find the distress beacon','Adaline sends your tender into an ice cloud. A survey crew is still transmitting, but the signal is weak.',6,[1,4,1]],
    ['Tow the survey crew clear','You found the survey pod. Match its drift and protect it while your tender pulls it out of the ice.',6,[3,1,2]],
    ['Open a rescue corridor','Adaline moves you to a Crosswind-class frigate. Use its stronger shields and sensors to guide the rescue shuttle.',9,[1,4,4]],
    ['Bring the shuttle home','The last rescue shuttle is almost clear. Keep the approach shielded while the frigate pulls it out of the cloud.',9,[3,2,4]]
   ]
  }
 };
 function freezePath(p){
  p.stages=Object.freeze(p.stages.map(([title,brief,capacity,minimum])=>
   Object.freeze({title,brief,capacity,minimum:Object.freeze(minimum)})));
  return Object.freeze(p);
 }
 for(const k of Object.keys(paths))freezePath(paths[k]);Object.freeze(paths);
 const profileKey='rift-runner.pilot-profile.v1',generationKey='rift-runner.character-generation.v1',key='rift-runner.company-duty.v1';
 const validCompany=id=>Object.hasOwn(paths,id);
 function profileScope(storage){
  try{
   const p=JSON.parse(storage.getItem(profileKey));
   if(p?.version!==2||typeof p.salt!=='string'||!/^[a-f0-9]{32}$/.test(p.salt))return null;
   return {owner:p.salt,generation:storage.getItem(generationKey),company:validCompany(p.companyVesselId)?p.companyVesselId:null};
  }catch{return null;}
 }
 function evaluate(stage,levels){
  if(!Array.isArray(levels)||levels.length!==3||!levels.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=stage.capacity))return {ok:false,reason:'Enter a whole number for all three systems.'};
  if(levels.reduce((s,n)=>s+n,0)>stage.capacity)return {ok:false,reason:'That exceeds the reactor budget. Free some power before starting the leg.'};
  const gaps=systems.filter((_,i)=>levels[i]<stage.minimum[i]);
  if(gaps.length)return {ok:false,reason:'The order can’t proceed. Increase power to '+gaps.join(' and ')+'.'};
  return {ok:true};
 }
 function load(storage,scope){
  const raw=storage.getItem(key);
  if(raw===null)return {raw,progress:{}};
  let data;try{data=JSON.parse(raw);}catch{return null;}
  if(data?.version!==1||typeof data.progress!=='object'||!data.progress||Array.isArray(data.progress))return null;
  if(data.owner!==scope.owner||data.generation!==scope.generation)return {raw,progress:{}};
  const progress={};
  for(const id of Object.keys(paths)){
   const n=data.progress[id];
   if(n===undefined)continue;
   if(!Number.isInteger(n)||n<0||n>paths[id].stages.length)return null;
   progress[id]=n;
  }
  return {raw,progress};
 }
 function state(storage,vessel){
  const scope=profileScope(storage);
  if(!scope?.company)return {kind:'unassigned'};
  if(vessel&&vessel!==scope.company)return {kind:'visitor',company:scope.company};
  try{
   const record=load(storage,scope),path=paths[scope.company];
   if(!record)return {kind:'unavailable',company:scope.company};
   const completed=record.progress[scope.company]??0;
   return {kind:'duty',company:scope.company,completed,path,large:completed>=2,stage:path.stages[completed]??null};
  }catch{return {kind:'unavailable',company:scope.company};}
 }
 function advance(storage,vessel,expected,levels){
  const scope=profileScope(storage);
  if(!scope?.company||vessel!==scope.company)return {ok:false,reason:'Your assignment changed. Return to your own Bridge.'};
  try{
   const rec=load(storage,scope),nextScope=()=>profileScope(storage);
   if(!rec)return {ok:false,reason:'The duty log is unavailable. Your existing save was left intact.'};
   const path=paths[vessel],completed=rec.progress[vessel]??0,stage=path.stages[completed];
   if(completed!==expected||!stage)return {ok:false,reason:'The duty log has changed. Review your current assignment.'};
   const verdict=evaluate(stage,levels);if(!verdict.ok)return verdict;
   const now=nextScope();
   if(!now||scope.owner!==now.owner||scope.generation!==now.generation||scope.company!==now.company||storage.getItem(key)!==rec.raw)
    return {ok:false,reason:'The duty log changed before saving. No completion was recorded.'};
   const saved=JSON.stringify({version:1,owner:scope.owner,generation:scope.generation,progress:{...rec.progress,[vessel]:completed+1}});
   storage.setItem(key,saved);
   if(storage.getItem(key)!==saved)return {ok:false,reason:'Could not confirm the duty log save.'};
   return {ok:true,completed:completed+1};
  }catch{return {ok:false,reason:'Could not save your duty log. Try again when browser storage is available.'};}
 }
 const api=Object.freeze({paths,profileScope,state,evaluate,advance});
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 root.RiftCompanyDuty=api;
 const $=id=>document.getElementById(id),form=$('duty-form');
 if(!form)return;
 const selected=new URLSearchParams(location.search).get('vessel'),requested=validCompany(selected)?selected:null;
 const inputs=systems.map(id=>$('duty-'+id));let shown=null,storage;
 try{storage=localStorage;}catch{}
 const backTo=id=>'./carrier-bridge.html'+(validCompany(id)?'?vessel='+id:'');
 const feedback=$('duty-feedback');
 function allocation(){
  const values=inputs.map(input=>input.value===''?NaN:Number(input.value));
  if(shown?.stage){
   const spare=shown.stage.capacity-values.reduce((sum,n)=>sum+n,0);
   $('duty-budget').textContent=Number.isFinite(spare)?spare>=0?spare+' unassigned power':(-spare)+' over reactor capacity':'Enter all three allocations';
  }
  return values;
 }
 function render(){
  shown=storage?state(storage,requested):{kind:'unavailable'};
  const profile=storage?profileScope(storage):null;
  const current=shown.company??requested??profile?.company;
  $('duty-back').href=backTo(requested??current);
  const ready=shown.kind==='duty';
  $('duty-board').hidden=!ready;$('duty-locked').hidden=ready;
  if(!ready){
   $('duty-lock-title').textContent=shown.kind==='visitor'?'Your assignment is aboard '+paths[shown.company].name:shown.kind==='unassigned'?'Choose a vessel assignment':'Duty log unavailable';
   $('duty-lock-copy').textContent=shown.kind==='visitor'?'Crew duty is recorded only for your assigned vessel.':'Crew Duty uses the assigned vessel on your local pilot profile. It does not change your assignment.';
   $('duty-lock-action').href=shown.kind==='visitor'?('./company-duty.html?vessel='+shown.company):'./pilot-profile.html?view=status';
   $('duty-lock-action').textContent=shown.kind==='visitor'?'Open my crew duty':'Open Pilot Status';
   return;
  }
  const {path,completed,stage,large}=shown,caps=path.stages.length;
  $('duty-company').textContent=path.name+' / '+path.commander;
  $('duty-campaign').textContent=path.title;
  $('duty-posting').textContent=large?'Crosswind-class frigate · Operations crew':path.tender+' · Small support tender crew';
  $('duty-art').src=large?'./crosswind-garage-hull.webp':'./civilian-freighter-top.svg';
  $('duty-art').alt=large?'Crosswind-class frigate':'Small support tender';
  $('duty-progress').value=completed;$('duty-progress').max=caps;
  $('duty-progress-text').textContent=completed+' of '+caps+' duty legs complete';
  form.hidden=!stage;
  $('duty-stage').textContent=stage?.title??'Frigate duty complete';
  $('duty-brief').textContent=stage?.brief??path.commander+' has recorded your work. Your frigate crew posting is complete.';
  $('duty-posting-note').textContent=large?'You advanced from the tender to a frigate crew posting.':'Complete the tender’s two orders to earn a frigate crew posting.';
  if(!stage)return;
  inputs.forEach((input,i)=>{
   input.value='0';input.max=String(stage.capacity);
   $('duty-min-'+systems[i]).textContent='Minimum '+stage.minimum[i];
  });
  allocation();
 }
 form.addEventListener('input',allocation);
 form.addEventListener('submit',event=>{
  event.preventDefault();if(!shown?.stage)return;
  const before=shown,verdict=advance(storage,before.company,before.completed,allocation());
  if(verdict.ok){
   render();
   feedback.textContent=verdict.completed===2?'Tender orders complete. You’ve been assigned a Crosswind-class frigate crew posting.':verdict.completed===4?'Frigate duty complete. Your result is saved.':'Duty leg complete and saved.';
   feedback.dataset.state='ok';
   $('duty-stage').focus();
  }else{
   feedback.textContent=verdict.reason;feedback.dataset.state='error';
   if(state(storage,requested).company!==before.company||state(storage,requested).completed!==before.completed)render();
  }
 });
 window.addEventListener('storage',e=>{if(e.key===key||e.key===profileKey||e.key===generationKey||e.key===null)render();});
 window.addEventListener('pageshow',e=>{if(e.persisted)render();});
 render();
})(typeof window==='object'?window:globalThis);
