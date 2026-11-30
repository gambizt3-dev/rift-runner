(()=>{'use strict';
const seconds=.12;
function lead(ctx,destination=ctx?.destination){
 if(!ctx||ctx.state!=='running'||!destination||document.hidden)return 0;
 try{
  const start=ctx.currentTime,buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);
  const data=buffer.getChannelData(0);let seed=4819;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
  const source=ctx.createBufferSource(),band=ctx.createBiquadFilter(),gain=ctx.createGain();
  source.buffer=buffer;band.type='bandpass';band.frequency.value=1450;band.Q.value=.85;
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.105,start+.012);gain.gain.linearRampToValueAtTime(0,start+seconds);
  source.connect(band);band.connect(gain);gain.connect(destination);
  source.onended=()=>{source.disconnect();band.disconnect();gain.disconnect();};
  source.start(start);return seconds;
 }catch{return 0;}
}
function media(clip,ctx,destination,valid=()=>true){
 const delay=lead(ctx,destination);
 const play=()=>valid()?Promise.resolve(clip.play()):Promise.resolve();
 return delay?new Promise((resolve,reject)=>setTimeout(()=>{try{play().then(resolve,reject);}catch(e){reject(e);}},delay*1000+12)):play();
}
window.RiftRadioCodec=Object.freeze({lead,media});
})();