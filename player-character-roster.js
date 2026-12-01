'use strict';(()=>{
const entries=Object.freeze({
 andy:Object.freeze({label:'Alpha',title:'Pilot 001 / Alpha',src:'./pilot-001-andy.webp?v=75',npc:'npc16',voice:'male'}),
 aya:Object.freeze({label:'Aya',title:'Pilot 002 / Aya',src:'./pilot-002-aya.webp?v=76',npc:'npc17',voice:'female'}),
 ellis:Object.freeze({label:'Ellis',title:'Pilot 003 / Ellis',src:'./pilot-003-ellis.webp?v=76',npc:'npc18',voice:'male'}),
 nia:Object.freeze({label:'Nia',title:'Pilot 004 / Nia',src:'./pilot-004-nia.webp?v=76',npc:'npc19',voice:'female'})
});
const get=(id)=>typeof id==='string'&&Object.hasOwn(entries,id)?entries[id]:null;
const savedAvatar=profile=>profile&&Object.hasOwn(profile,'avatar')?(get(profile.avatar)?profile.avatar:null):String(profile?.callsign??'').toLowerCase()==='andy'?'andy':null;
function selected(){try{const p=JSON.parse(localStorage.getItem('rift-runner.pilot-profile.v1'));if(p?.version!==2)return null;const id=savedAvatar(p),art=get(id);return art?{...art,id,callsign:typeof p.callsign==='string'?p.callsign.slice(0,24):art.label}:null;}catch{return null;}}
// Gameplay radio has its own flight art; profile selection keeps the original.
function selectedForComms(){
 const pilot=selected();
 return pilot?{...pilot,src:'./pilot-'+pilot.id+'-flight-comms.webp'}:null;
}
// Add the two approved recordings here when delivered. No fake speech or missing-asset requests.
const supplyApproachVoice=Object.freeze({female:'./Pilot-Serein-Approach-Female.mp3',male:'./Pilot-Serein-Approach-Male.mp3'});
window.RiftPlayerRoster=Object.freeze({entries,get,savedAvatar,selected,selectedForComms,supplyApproachVoice});
})();