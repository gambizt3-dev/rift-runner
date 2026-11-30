'use strict';
(() => {
 const get=id=>document.getElementById(id);
 const chart=get('galaxy-chart'),view=get('galaxy-viewport'),markers=get('galaxy-targets'),sky=get('galaxy-stars');
 const finder=get('galaxy-find'),label=get('location-title'),kind=get('location-class'),sector=get('location-sector');
 const description=get('location-description'),status=get('location-route'),portrait=get('location-portrait');
 const center=get('galaxy-center'),viewButtons=[...document.querySelectorAll('[data-galaxy-view]')],galaxyOverview=get('galaxy-fixed-overview');
 const course=get('carrier-current-course'),scaleLabel=get('galaxy-scale-label'),scaleLine=get('galaxy-scale-line');
 const nebula=get('galaxy-nebula-layer'),motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const hint=get('galaxy-hint'),captainAlert=get('galaxy-captain-alert'),helm=get('galaxy-helm');
 const online=window.RiftGalaxyState?.watch?.();
 const bifrostOnline=window.RiftGalaxyState?.watch?.('bifrost');
 const localAge=()=>window.RiftGalaxyState.elapsed();
 const bifrostButton=get('galaxy-locate-bifrost'),companyLink=get('galaxy-bifrost-company'),visitVessel=get('galaxy-visit-vessel');
 const search=window.location?.search??'';
 const match=/^\?transit=1&from=(rift-carrier|bifrost)&to=(rift-carrier|bifrost)$/.exec(search);
 const embedded=window.parent&&window.parent!==window;
 const transit=embedded&&match&&match[1]!==match[2]?{from:match[1],to:match[2],progress:null}:null;
 const picker=embedded&&/^\?flight-map=1&from=(rift-carrier|bifrost)$/.exec(search)?.[1]||null;
 const selectFlight=get('galaxy-select-flight');
 if(picker)get('galaxy-atlas')?.setAttribute('data-flight-map','true');
 const flyToVessel=get('galaxy-fly-to-vessel'),transitStatus=get('galaxy-transit-status');
 const requestedParams=search.slice(1).split('&');
 const incomingVessels=requestedParams.filter(param=>param.startsWith('vessel='));
 const returnVessel=incomingVessels.length===1?incomingVessels[0]:null;
 const bifrostRequested=returnVessel==='vessel=bifrost';
 if(bifrostRequested||returnVessel==='vessel=rift-carrier')
  get('galaxy-back')?.setAttribute('href','./carrier.html?'+returnVessel);
 let pendingPegasusLocate=requestedParams.includes('vessel=rift-carrier')&&!bifrostRequested&&new URLSearchParams(search).get('mission')!=='supply';
 let pendingBifrostLocate=bifrostRequested,bifrostSelected=bifrostRequested,bifrostSnapshot=null,bifrostReadout='';
 const stripSector=get('carrier-strip-sector'),stripMotion=get('carrier-strip-motion'),stripSpeed=get('carrier-strip-speed'),stripDestination=get('carrier-strip-destination');
 const details=get('galaxy-details'),closeDetail=get('galaxy-detail-close');
 if(!chart||!view||!markers||!finder)return;
 const ns='http://www.w3.org/2000/svg',worldW=2750,worldH=1810,north=-850,south=2660,helmTimeScale=5,cruise=76/helmTimeScale,throttle=65/helmTimeScale**2,brake=94/helmTimeScale**2;
 // Project the larger chart without changing shared coordinates, routes, or icon sizes.
 const chartExpansion=1.15;
 const project=value=>value*chartExpansion;
 const plot=value=>project(value).toFixed(2);
 const point=(x,y)=>plot(x)+' '+plot(y);
 const at=(x,y)=>'translate('+point(x,y)+')';
 const data=window.RiftGalaxyCatalog.worlds;
 const supplyStory=new URLSearchParams(search).get('mission')==='supply'&&!picker&&!transit;
 const supplyGo=get('supply-go'),sereinReplot=get('supply-replot-serein'),supplyCourse=get('supply-course'),supplyBrief=get('supply-chart-brief'),supplyAction=get('supply-mission-action'),supplyError=get('supply-launch-error');
 const supplyOrder=()=>supplyStory?window.RiftMissions?.getSupply():null;
 const adalineSupply=()=>supplyOrder()?.vessel==='bifrost';
 const supplyPose=()=>adalineSupply()?bifrostSnapshot:online?.sample();
 const supplyChartText=get('adaline-supply-chart-text');
 if(adalineSupply()&&supplyChartText){
  supplyBrief.setAttribute('aria-label','Admiral Adaline briefing');
  const original=supplyBrief.querySelector('svg');if(original)original.style.display='none';
  const img=document.createElement('img');img.className='bishop-map-cutout';img.src='./admiral-adaline.webp';img.alt='Admiral Adaline';supplyBrief.prepend(img);
  supplyChartText.hidden=false;
 }
 let supplyScene=null,supplyTarget=null;

 // The hideout remains a landmark; Corsair is joinable only at the active Galaxy encounter.
 const pirateHideout=Object.freeze({id:'pirate-hideout',name:'Pirate Hideout',type:'Hidden asteroid outpost',code:'F–11',x:690,y:1380,
  copy:'A pirate outpost tucked into a hollow asteroid near the Corsair Cluster. The carrier crew can survey the nearby Corsair signal.'});
 // Adjacent chart tiles share one renderer. Blank neighbors have no destinations.
 const tiles={
  reach:{name:'The Outer Reach',number:1,backdrop:'reach',col:0,row:0,worlds:[...data,pirateHideout],links:{east:'frontier'},defaultWorld:'home',origin:[620,469]},
  frontier:{name:'Uncharted Frontier',number:2,backdrop:'frontier',col:1,row:0,worlds:[],links:{west:'reach'},defaultWorld:null,origin:[620,800]}
 };
 // This contact has its own identity and route, not a carrier/armada berth.
 const crosswindClass=window.RiftFrigateHulls?.crosswind;
 const crosswind=Object.freeze({id:'crosswind',name:'Crosswind',captain:'Captain Nessa Rourke',
  affiliation:'Free People',type:crosswindClass?.classLabel??'Independent flight-deck frigate',sector:'reach'});
 const crosswindPorts=['brine','caldera','sable','talven'].map(id=>data.find(w=>w.id===id)).filter(Boolean);
 function crosswindRouteAt(now,ports=crosswindPorts){
  if(ports.length<2||!Number.isFinite(now))return null;
  const points=ports.map(p=>({x:p.x+76,y:p.y-51,name:p.name}));
  const legs=points.map((from,i)=>{const to=points[(i+1)%points.length];
   return {from,to,ms:Math.max(40000,Math.hypot(to.x-from.x,to.y-from.y)*205)};});
  const loop=legs.reduce((sum,leg)=>sum+leg.ms+11000,0);
  let time=(now%loop+loop)%loop;
  for(const {from,to,ms} of legs){
   if(time<=ms+11000){
    const u=Math.min(1,time/ms),t=u*u*(3-2*u);
    return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,heading:90+Math.atan2(to.y-from.y,to.x-from.x)*180/Math.PI,
     from:from.name,to:to.name,arrived:u===1};
   }
   time-=ms+11000;
  }
  return null;
 }
 const pegasusId='rift-carrier',bifrostId='bifrost';
 const identity=window.RiftVesselIdentity,vessels=new Map([
  [pegasusId,{vessel:{id:pegasusId,name:'Pegasus',vesselClass:'Pegasus-class carrier'},commander:{id:'bishop',title:'Admiral',name:'Bishop'},guildLabel:'Unassigned guild'}],
  [bifrostId,{vessel:{id:bifrostId,name:'Bifrost',vesselClass:'Bifrost-class carrier'},commander:{id:'adaline',title:'Admiral',name:'Adaline'},guildLabel:'Unassigned guild'}]
 ]);
 const vesselAt=id=>id==='home'?pegasusId:id===bifrostId?bifrostId:null;
 for(const id of vessels.keys()){const known=identity?.get?.(id);if(known?.vessel.id===id)vessels.set(id,known);}
 const vesselName=id=>vessels.get(id).vessel.name;
 const vesselSubtitle=id=>{const v=vessels.get(id).vessel;return v.name+' — '+v.vesselClass;};
 const commanderLabel=id=>{const c=vessels.get(id).commander;return c?c.title+' '+c.name:'Commander unknown';};
 const guildLabel=id=>vessels.get(id).guildLabel;
 const pickerTarget=picker===bifrostId?pegasusId:bifrostId;
 const capitalNext=get('galaxy-next-capital'),capitalCycle=[bifrostId,pegasusId];
 let quickCapital=bifrostId;
 function syncCapitalShortcut(){
  if(!bifrostButton)return;
  const id=picker?pickerTarget:quickCapital,name=vesselName(id);
  bifrostButton.textContent=name;
  changed(bifrostButton,'aria-label','Find '+name+' on the chart');
  changed(bifrostButton,'aria-pressed',String(vesselAt(chosen)===id));
 }
 const shortFlight=window.RiftShortFlight;
 const rangeNote=get('galaxy-flight-range'),eventAge=get('galaxy-event-age');
 const livePoint=id=>id===bifrostId?(cross?{...cross.attacker,sector:cross.location.sector}:bifrostOnline?.sample()):online?.sample();
 const distanceTo=(id,point)=>shortFlight.distance(livePoint(id),point);
 const withinRange=(id,point)=>{const d=distanceTo(id,point);return d!==null&&d<=shortFlight.maxRange;};
 let selectionSent=false,nextRangeRefresh=0;
 if(picker){
  selectFlight?.addEventListener('click',()=>{
   const id=vesselAt(chosen);
   if(selectionSent||!id||id!==pickerTarget||selectFlight.hidden||!withinRange(picker,livePoint(id)))return;
   selectionSent=true;selectFlight.disabled=true;
   window.parent.postMessage({type:'rift-fighter-transfer-select',from:picker,to:id},window.location.origin);
  });
 }
 function updatePickerLabel(){
  syncCapitalShortcut();
 }
 const privateMirror=window.location?.hostname==='rift-runner.boundlessghost16.chatgpt.site';
 const pirateId='blackwake',crossId='blackwake-engagement',crossAction=get('galaxy-cross-action');
 let cross=null,crossPending=false,crossChecked=-Infinity,pirateOption=null,engagementOption=null;
 const home=data[0],corsair=data.find(w=>w.id==='pirates'),pinsByTile=new Map(),
  find=(id)=>tile().worlds.find(w=>w.id===id);
 let tileId='reach',chosen=null,cameraX=620,cameraY=469,width=1,height=1,scale=1,viewMode='region',centerShipPending=false;
 let travel=null,last=null,gesture=null,hasFitted=false,sized='',figure='',readout='Loading your private chart.',scaleShown=0;
 let helmMode=false,shipKnown=false,flightPhase='connecting',shipSector='reach',destination=null,planPoint=null;
 const pointers=new Map(),surveyed=new Set(),ship={x:home.x,y:home.y,aim:0,speed:0};
 const tile=()=>tiles[tileId],clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 const worldToScreen=()=>scale*chartExpansion;
 const frames=window.RiftGalaxyCatalog.frames;
 const changed=(el,key,value)=>{const text=String(value);if(el.getAttribute(key)!==text)el.setAttribute(key,text);};
 const make=(tag,attrs,parent)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;};
 const transitLayer=transit&&get('galaxy-fighter-transit');
 const transferPath=transitLayer&&make('path',{fill:'none',stroke:'#80f7df','stroke-width':1.5,'stroke-dasharray':'4 6','stroke-opacity':.64,'vector-effect':'non-scaling-stroke','pointer-events':'none'},transitLayer);
 const fighterPin=transitLayer&&make('g',{display:'none','pointer-events':'none'},transitLayer);
 const fighterIcon=fighterPin&&make('g',{},fighterPin);
 if(fighterPin){
  make('circle',{r:13,fill:'#71faff',opacity:.17},fighterIcon);
  make('path',{d:'M12 0 -8 -8 -5 0 -8 8Z',fill:'#d3fff8',stroke:'#298786','stroke-width':1},fighterIcon);
  get('galaxy-atlas')?.setAttribute('data-transit','true');
  chart.setAttribute('inert','');chart.setAttribute('tabindex','-1');
  chart.setAttribute('aria-label','Galaxy Map · fighter in transit');
  if(transitStatus){transitStatus.hidden=false;transitStatus.textContent='Preparing transfer chart…';}
 }
 const livePose=snapshot=>snapshot&&Object.hasOwn(tiles,snapshot.sector)&&
  Number.isFinite(snapshot.x)&&Number.isFinite(snapshot.y)&&!['stale','connecting','unavailable'].includes(snapshot.phase)
  ?{sector:snapshot.sector,x:snapshot.x+tiles[snapshot.sector].col*worldW,y:snapshot.y}:null;
 const interpolate=(a,b,t)=>a+(b-a)*t;
 function paintTransit(snapshot){
  if(!fighterPin||transit.progress===null)return;
  const a=livePose(transit.from===pegasusId?snapshot:bifrostSnapshot),b=livePose(transit.to===pegasusId?snapshot:bifrostSnapshot);
  const progress=transit.progress,percent=Math.floor(progress*10)*10;
  let x,y,angle=0,path;
  if(a&&b){
   // Sector offsets keep the flight continuous across the chart seam.
   const globalX=interpolate(a.x,b.x,progress),sectorId=globalX>=worldW?'frontier':'reach';
   if(tileId!==sectorId)enterTile(sectorId);
   x=globalX-tiles[sectorId].col*worldW;y=interpolate(a.y,b.y,progress);
   angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
   path='M'+point(a.x-tiles[sectorId].col*worldW,a.y)+' L'+point(b.x-tiles[sectorId].col*worldW,b.y);
  }else{
   // Keep a visible progress icon without inventing either carrier position.
   const half=width/worldToScreen()*.22;
   x=cameraX+interpolate(-half,half,progress);y=cameraY;
   path='M'+point(cameraX-half,y)+' H'+plot(cameraX+half);
  }
  if(a&&b){cameraX=x;cameraY=y;}
  changed(transferPath,'d',path);
  fighterPin.removeAttribute('display');
  changed(fighterPin,'transform',at(x,y));
  changed(fighterIcon,'transform','rotate('+angle.toFixed(2)+') scale('+(1/scale).toFixed(3)+')');
  if(transitStatus){
   const unavailable=a&&b?'':' · Carrier signal pending';
   const copy='Fighter in transit to '+vesselName(transit.to)+' · '+percent+'%'+unavailable;
   if(transitStatus.textContent!==copy)transitStatus.textContent=copy;
  }
 }
 if(transit)window.addEventListener('message',e=>{
  const data=e.data;
  if(e.source!==window.parent||e.origin!==window.location.origin||!data||data.type!=='rift-fighter-transit'||
   data.from!==transit.from||data.to!==transit.to||!Number.isFinite(data.progress)||data.progress<0||data.progress>1||
   transit.progress!==null&&data.progress<transit.progress)return;
  transit.progress=data.progress;
 });
 function activeOwnedFighter(){
  const registry=window.RiftFighters,parking=window.RiftFighterParking;
  if(!registry||!parking)return null;
  try{
   const id=registry.selected(), wallet=window.RiftCredits?.getBuildState?.();
   if(!wallet||!registry.get(id))return null;
   if(id===registry.starter){
    const cert=JSON.parse(window.localStorage.getItem(registry.hullKey(id)));
    if(cert===null){
     const old=JSON.parse(window.localStorage.getItem(registry.buildKey(id)));
     if(wallet.origin!=='legacy'&&(old?.version!==1||old.hull!==id||![old.engine,old.core,old.battery,old.primary].some(part=>typeof part==='string'&&window.RiftCredits.owns?.(part))))return null;
    }else if(cert.version!==1||cert.hull!==id||!['damaged','repairing','repaired'].includes(cert.condition))return null;
   }else if(!registry.owned(id))return null;
   return id;
  }catch{return null;}
 }
 function updateFlightLink(id){
  if(!flyToVessel)return;
  if(selectFlight){
   selectFlight.hidden=!picker||id!==pickerTarget;
   if(!selectFlight.hidden){selectFlight.textContent='Fly to '+vesselName(id);selectFlight.disabled=selectionSent||!withinRange(picker,livePoint(id));}
  }
  const active=transit||picker?null:activeOwnedFighter();
  const parking=active?window.RiftFighterParking.details(active):null;
  const parked=parking?.vessel;
  const fighterDeck=get('galaxy-fighter-deck');
  if(fighterDeck){
   fighterDeck.hidden=!vessels.has(parked);
   if(fighterDeck.hidden)fighterDeck.removeAttribute('href');
   else{
    const name=vesselName(parked);
    changed(fighterDeck,'href','./carrier.html?vessel='+parked);
    changed(fighterDeck,'aria-label','Go to my fighter on '+name+' · Deck Map');
    changed(fighterDeck,'title',name+' Deck Map');
   }
  }
  const note=get('location-fighter-parking');
  if(note){
   note.hidden=!(parking?.bay&&parked===id);
   if(!note.hidden)note.textContent=window.RiftFighters.get(active).name+' · Bay '+String(parking.bay).padStart(2,'0');
  }
  const from=picker||parked,offered=!!(from&&id&&id!==from);
  const d=offered?distanceTo(from,livePoint(id)):null;
  if(rangeNote){
   rangeNote.hidden=!offered||d!==null&&d<=shortFlight.maxRange;
   const copy=d===null?'Waiting for both carrier signals.':'Outside short-flight range ('+Math.ceil(d)+' / '+shortFlight.maxRange+' u). Stay aboard until the carriers are closer.';
   if(!rangeNote.hidden&&rangeNote.textContent!==copy)rangeNote.textContent=copy;
  }
  flyToVessel.hidden=!offered||!!picker||d===null||d>shortFlight.maxRange;
  if(flyToVessel.hidden){flyToVessel.removeAttribute('href');return;}
  changed(flyToVessel,'href','./index.html?transfer='+id);
  flyToVessel.textContent='Fly to '+vesselName(id);
 }
 let checkingParking=null;
 function refreshParking(){
  updateFlightLink(vesselAt(chosen));updateCrossAction();
  if(transit||picker)return;
  const id=activeOwnedFighter();
  if(!id||checkingParking===id)return;
  checkingParking=id;
  window.RiftFighterParking.hydrate(id).then(()=>{updateFlightLink(vesselAt(chosen));updateCrossAction();}).finally(()=>{
   if(checkingParking===id)checkingParking=null;
  });
 }
 for(const event of ['pageshow','storage','rift:walletchange'])window.addEventListener(event,refreshParking);
 function updateCrossAction(){
  if(!crossAction)return;
  const fighter=cross&&!transit&&!picker?activeOwnedFighter():null;
  const parked=fighter?window.RiftFighterParking.details(fighter):null;
  const publicContact=cross&&!transit&&!picker;
  const intercept=chosen===pirateId||chosen===crossId;
  const reinforce=chosen===bifrostId||chosen===crossId;
  const berthed=publicContact&&parked?.vessel===pegasusId&&parked.revision;
  const eligible=berthed&&withinRange(pegasusId,cross.location);
  const link=(node,visible,href,copy)=>{
   if(!node)return;
   node.hidden=!visible;
   if(visible){changed(node,'href',href);node.textContent=copy;}else node.removeAttribute('href');
  };
  const join='./index.html?cross-battle=blackwake&join=';
  link(crossAction,eligible&&(intercept||reinforce),join+(intercept?'intercept':'reinforce')+'&vessel='+pegasusId,
   intercept?'Intercept Blackwake':'Reinforce Bifrost');
  link(get('galaxy-cross-reinforce'),eligible&&chosen===crossId,join+'reinforce&vessel='+pegasusId,'Reinforce Bifrost');
  link(get('galaxy-cross-watch'),publicContact&&chosen===crossId,'./index.html?cross-battle=blackwake&watch=1','Watch Battle');
  const hint=get('galaxy-cross-eligibility');
  if(hint){
   hint.hidden=!(publicContact&&(intercept||reinforce)&&!eligible);
   if(!hint.hidden)hint.textContent=berthed?'Blackwake is outside fighter range or Pegasus’s signal is unavailable. Move Pegasus closer before launching.':'To join this encounter, use an owned fighter with a confirmed berth on Pegasus.';
  }
 }
 function paintPirateOption(){
  if(!pirateOption){pirateOption=document.createElement('option');pirateOption.value=pirateId;pirateOption.textContent='Blackwake · Pirate vessel';finder.append(pirateOption);}
  if(!engagementOption){engagementOption=document.createElement('option');engagementOption.value=crossId;engagementOption.textContent='Corsair · Watch or join';finder.append(engagementOption);}
  for(const option of [pirateOption,engagementOption]){option.hidden=!cross;option.disabled=!cross;}
 }
 function showCross(result){
  if(!result&&!cross)return;
  cross=result;paintPirateOption();
  if((chosen===pirateId||chosen===crossId)&&!cross){chosen=null;details.hidden=true;piratePin.setAttribute('aria-pressed','false');crossPin.setAttribute('aria-pressed','false');}
  if(chosen===pirateId||chosen===bifrostId||chosen===crossId)updateDetail();
  else updateCrossAction();
  render();
 }
 function refreshCross(now){
  if(cross&&Date.now()>=cross.endsAt)showCross(null);
  const client=window.RiftCrossBattle;
  if(transit||picker||document.hidden||crossPending||now-crossChecked<15000||!client?.get)return;
  crossChecked=now;crossPending=true;
  client.get().then(data=>{
   const e=data?.encounter;
   if(!e||Date.now()>=e.endsAt||!Object.hasOwn(tiles,e.sector)||[e,e.pirate,e.attacker].some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)))return null;
   return {location:{sector:e.sector,x:e.x,y:e.y},pirate:e.pirate,attacker:e.attacker,startsAt:e.startsAt,endsAt:e.endsAt};
  }).catch(()=>null).then(showCross).finally(()=>{crossPending=false;});
 }
 let rng=47;const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const starBands=new Map();
 for(let i=0;i<480;i++){
  const x=Math.round(random()*worldW),y=Math.round(north+random()*(south-north)),bright=random()>.65;
  const r=i%23===0?1.9:i%4===0?1.12:.62,fill=i%12===0?'#87fef2':i%9===0?'#b49df9':'#e0e9ff';
  const key=[r,fill,bright?.61:.32].join('|');
  starBands.set(key,(starBands.get(key)??'')+'M'+x+' '+y+'h.01');
 }
 for(const [key,d] of starBands){const [r,stroke,opacity]=key.split('|');make('path',{d,fill:'none',stroke,'stroke-width':Number(r)*2,'stroke-linecap':'round',opacity},sky);}
 const cap=make('g',{class:'carrier-pin target',display:'none','data-carrier':'','data-location':pegasusId,tabindex:0,role:'button','aria-label':'Your carrier'},get('galaxy-carrier'));
 const capHit=make('circle',{class:'world-hit',r:38},cap);
 const blip=make('g',{class:'carrier-blip','pointer-events':'none',display:'none'},cap);
 make('circle',{r:7,fill:'#69ffed',opacity:.17},blip);
 make('circle',{r:4,fill:'#affff4',stroke:'#6ee5e8','stroke-width':.7},blip);
 const carrierBlipName=make('text',{class:'target-name',y:17},blip);
 const carrierBlipVessel=make('text',{class:'target-name vessel-marker-subtitle',y:28},blip);
 const commanderArt=new Map([['bishop','./captain-bridge-front.webp?v=94'],['adaline','./admiral-adaline.webp'],['rook','./captain-imani-rook-relit.webp']]);
 function admiralMedallion(parent,hue){
  make('circle',{r:23,fill:'#07131f',stroke:hue,'stroke-width':2.8},parent);
  const backup=make('text',{class:'map-admiral-initials','text-anchor':'middle',y:5,fill:hue},parent);
  const picture=make('image',{x:-52,y:-23,width:104,height:113,'clip-path':'url(#map-admiral-disc)',visibility:'hidden','aria-hidden':'true'},parent);
  picture.addEventListener('load',()=>{if(picture.getAttribute('href')){picture.removeAttribute('visibility');backup.setAttribute('visibility','hidden');}});
  picture.addEventListener('error',()=>{picture.setAttribute('visibility','hidden');backup.removeAttribute('visibility');});
  return commander=>{
   const asset=commanderArt.get(commander?.id);
   backup.textContent=commander?.name?.[0]?.toUpperCase()??'?';
   if(picture.getAttribute('href')===asset)return;
   picture.setAttribute('visibility','hidden');backup.removeAttribute('visibility');
   if(asset)picture.setAttribute('href',asset);else picture.removeAttribute('href');
  };
 }
 const carrierArt=make('g',{class:'carrier-art-pin','pointer-events':'none'},cap);
 const carrierFace=make('g',{},carrierArt);
 const carrierCommanderPortrait=admiralMedallion(carrierFace,'#80e5eb');
 const pegasusChibi=make('image',{x:-32,y:-35,width:64,height:70,href:'./pegasus-galaxy-chibi.webp',display:'none','aria-hidden':'true'},carrierArt);
 const carrierArtName=make('text',{class:'target-name',y:40},carrierArt);
 const carrierArtVessel=make('text',{class:'target-name vessel-marker-subtitle',y:54},carrierArt);
 const bifrostPin=make('g',{class:'bifrost-pin target',display:'none','data-location':'bifrost',tabindex:0,role:'button',
  'aria-label':'Bifrost, guild vessel','aria-pressed':'false'},get('galaxy-bifrost'));
 const bifrostHit=make('circle',{class:'world-hit',r:38},bifrostPin);
 const bifrostBlip=make('g',{class:'bifrost-blip','pointer-events':'none',display:'none'},bifrostPin);
 make('path',{d:'M0-6 6 0 0 6-6 0Z',fill:'#f1bbec',stroke:'#eda5e6','stroke-width':.8},bifrostBlip);
 const bifrostBlipName=make('text',{class:'target-name',y:17},bifrostBlip);
 const bifrostBlipVessel=make('text',{class:'target-name vessel-marker-subtitle',y:28},bifrostBlip);
 const bifrostArt=make('g',{class:'bifrost-art-pin','pointer-events':'none'},bifrostPin);
 const bifrostFace=make('g',{},bifrostArt);
 const bifrostCommanderPortrait=admiralMedallion(bifrostFace,'#ecc1ff');
 const bifrostChibi=make('image',{x:-36,y:-33,width:72,height:66,href:'./bifrost-galaxy-chibi.webp',display:'none','aria-hidden':'true'},bifrostArt);
 const bifrostArtName=make('text',{class:'target-name',y:40},bifrostArt);
 const bifrostArtVessel=make('text',{class:'target-name vessel-marker-subtitle',y:54},bifrostArt);
 function makeArmadaStars(pin){
  return make('g',{class:'armada-star',display:'none','aria-hidden':'true','pointer-events':'none'},pin);
 }
 const armadaStars=new Map([[pegasusId,makeArmadaStars(cap)],[bifrostId,makeArmadaStars(bifrostPin)]]);
 const piratePin=make('g',{class:'pirate-map-pin target',display:'none','data-location':pirateId,tabindex:0,role:'button',
  'aria-label':'Blackwake, pirate vessel','aria-pressed':'false'},get('galaxy-pirate'));
 const pirateHit=make('circle',{class:'world-hit',r:38},piratePin);
 const pirateArt=make('g',{'pointer-events':'none'},piratePin);
 make('path',{d:'M0-15 13 8 0 5-13 8Z',fill:'#751d38',stroke:'#ffb4a4','stroke-width':2},pirateArt);
 make('text',{class:'target-name',y:24},pirateArt).textContent='Blackwake';
 activatePin(piratePin,pirateId);
 const crossPin=make('g',{class:'target cross-map-pin',display:'none','data-location':crossId,tabindex:0,role:'button',
  'aria-label':'Cross Battle: Blackwake and Bifrost','aria-pressed':'false'},get('galaxy-engagement'));
 const crossArt=make('g',{},crossPin);
 make('circle',{r:24,fill:'transparent'},crossArt);
 make('circle',{r:14,fill:'#351d30',stroke:'#ffac93','stroke-width':2},crossArt);
 make('path',{d:'M-6-6 6 6 M6-6-6 6',fill:'none',stroke:'#fff0e3','stroke-width':3,'stroke-linecap':'round'},crossArt);
 activatePin(crossPin,crossId);
 const crosswindPin=make('g',{class:'target',display:'none','data-location':crosswind.id,tabindex:0,role:'button',
  'aria-label':'Crosswind, Free People frigate','aria-pressed':'false'},get('galaxy-carrier'));
 make('circle',{class:'world-hit',r:25},crosswindPin);
 const crosswindInk=make('g',{'pointer-events':'none'},crosswindPin);
 const crosswindHull=make('image',{href:crosswindClass?.art??'',x:-6,y:-17,width:12,height:34},crosswindInk);
 make('text',{class:'target-name',y:29},crosswindInk).textContent=crosswind.name;
 activatePin(crosswindPin,crosswind.id);
 function updateCrosswindStatus(pose=crosswindRouteAt(localAge())){
  if(!pose||chosen!==crosswind.id||details.hidden)return;
  const copy=pose.arrived?'At '+pose.to+' · Preparing for departure':'In transit · '+pose.from+' → '+pose.to;
  if(status.textContent!==copy)status.textContent=copy;
 }
 const chartBifrost=()=>cross?{...cross.attacker,sector:cross.location.sector,phase:'engaged'}:bifrostSnapshot;
 const carrierStripTitle=get('carrier-strip-title'),carrierStripVessel=get('carrier-strip-vessel');
 const commanderDetail=get('location-commander');
 const contactMedia=get('location-contact-media');
 const vesselImages=new Map([[pegasusId,get('location-pegasus-image')],[bifrostId,get('location-bifrost-image')]]);
 const commanderImages=new Map([['bishop',get('location-bishop-image')],['adaline',get('location-adaline-image')]]);
 const contactImagesReady=new Set();
 for(const image of [...vesselImages.values(),...commanderImages.values()]){
  image?.addEventListener('load',()=>{contactImagesReady.add(image);showContactImages(vesselAt(chosen));});
  image?.addEventListener('error',()=>{contactImagesReady.delete(image);showContactImages(vesselAt(chosen));});
 }
 function showContactImages(id){
  const cmd=id?vessels.get(id).commander:null;
  const shipImage=vesselImages.get(id),commanderImage=commanderImages.get(cmd?.id);
  const show=(images,selected,alt)=>{
   for(const image of images.values())if(image)image.hidden=image!==selected||!contactImagesReady.has(image);
   if(!selected)return false;
   changed(selected,'alt',alt);
   const source=selected.getAttribute('data-src');
   if(source&&!selected.getAttribute('src'))selected.setAttribute('src',source);
   return !selected.hidden;
  };
  const shipReady=show(vesselImages,shipImage,id?'Top view of '+vesselName(id):'');
  const commanderReady=show(commanderImages,commanderImage,cmd?'Portrait of '+commanderLabel(id):'');
  if(contactMedia)contactMedia.hidden=!shipReady&&!commanderReady;
 }
 function paintIdentity(id){
  const guild=guildLabel(id),subtitle=vesselSubtitle(id),name=vesselName(id);
  if(id===pegasusId){
   carrierCommanderPortrait(vessels.get(id).commander);
   carrierArtName.textContent=carrierBlipName.textContent=guild;
   carrierArtVessel.textContent=carrierBlipVessel.textContent=subtitle;
   cap.setAttribute('aria-label',guild+' · '+subtitle);
   if(carrierStripTitle)carrierStripTitle.textContent=guild;
   if(carrierStripVessel)carrierStripVessel.textContent=subtitle;
  }else{
   bifrostCommanderPortrait(vessels.get(id).commander);
   bifrostArtName.textContent=bifrostBlipName.textContent=guild;
   bifrostArtVessel.textContent=bifrostBlipVessel.textContent=subtitle;
   bifrostPin.setAttribute('aria-label',guild+' · '+subtitle);
   if(companyLink)companyLink.textContent='View '+name+' in Guild Directory';
  }
  if(id===(picker?pickerTarget:quickCapital))syncCapitalShortcut();
  const option=Array.from(finder.options??[]).find(entry=>entry.value===id);
  if(option)option.textContent=guild+' · '+name;
  if(vesselAt(chosen)===id)updateDetail();
 }
 async function loadIdentity(id){
  const current=await identity?.load?.(id);
  if(current?.vessel.id!==id)return;
  vessels.set(id,current);
  paintIdentity(id);
 }

 function activatePin(pin,id){
  pin.addEventListener('click',e=>{if(!transit&&e.detail===0&&pointers.size===0)pick(id,true,true);});
  pin.addEventListener('keydown',e=>{
   if(!transit&&!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pick(id,true,true);}
  });
 }
 activatePin(cap,pegasusId);activatePin(bifrostPin,'bifrost');
 for(const [id,record] of Object.entries(tiles)){
  const group=make('g',{'data-tile':id},markers),pin=new Map();
  pinsByTile.set(id,{group,pin});
  for(const w of record.worlds){
   if(w===home)continue;
   const g=make('g',{class:'target'+(w===pirateHideout?' hideout-pin':w.resupplyFor?' resupply-pin':w.resourceWorld?' resource-pin':w.poi?' signal':w.big?' moon':''),'data-location':w.id,tabindex:0,role:'button','aria-label':w.name+', '+w.type,'aria-pressed':'false',transform:at(w.x,w.y)},group);
   const hit=make('circle',{class:'world-hit',r:34},g);
   make('circle',{class:'world-orbit',r:w.resourceWorld?67:w.big?42:28},g);
   if(w===pirateHideout){
    make('path',{d:'M-23-8-15-20 7-24 21-13 25 5 13 20-9 22-24 11Z',fill:'#553727',stroke:'#f4bb83','stroke-width':'2.4'},g);
    make('path',{d:'M-11 11V-2L0-11 11-2V11H4V3H-4V11Z',fill:'#261b21',stroke:'#ffd098','stroke-width':'1.5'},g);
    make('circle',{cx:0,cy:-4,r:2.2,fill:'#f8ba77'},g);
   }else if(w.poi){
    make('path',{d:'M0-23 24 0 0 23-24 0Z',fill:'#492d4d',stroke:'#f2b095','stroke-width':2},g);
    make('path',{d:'M-14 7l5-10 8-4 6 5 7-3 3 10-10 5zM-4-1l4 5 4-1',fill:'#a56275',stroke:'#ffb995','stroke-width':1.2},g);
    make('circle',{cx:9,cy:-12,r:2.5,fill:'#ffbd88'},g);
   }else if(w.resupplyFor){
    const station=make('g',{class:'station-marker-art','pointer-events':'none','aria-hidden':'true'},g);
    make('image',{href:'./resupply-station-map.webp?v=2',x:-49.7,y:-41.2,width:84,height:84},station);
    for(const [cx,cy] of [[-39.2,-2.1],[.1,-31.9],[22.8,21.4]])make('circle',{class:'station-beacon',cx,cy,r:1.65},station);
   }
   else if(w.resourceWorld)make('use',{href:'#'+w.art,x:-82,y:-82,width:164,height:164,'pointer-events':'none'},g);
   else make('use',{href:'#'+w.art,x:w.big?-52:-30,y:w.big?-47:-27,width:w.big?104:60,height:w.big?94:54,'pointer-events':'none'},g);
   make('text',{class:'target-name',y:w.resourceWorld?91:w.resupplyFor?42:w.big?60:47},g).textContent=w.name;
   pin.set(w.id,{g,hit});activatePin(g,w.id);
  }
 }
 let loaded=false;
 if(typeof window.Image==='function'){
  const image=new window.Image();image.onload=()=>{loaded=true;showPortrait(find(chosen));};image.src='./galaxy-planets.webp';
 }
 function showPortrait(w){
  portrait.hidden=!loaded||!frames[w?.art];
  if(!portrait.hidden){const [x,y]=frames[w.art];portrait.style.setProperty('--portrait-x',x+'%');portrait.style.setProperty('--portrait-y',y+'%');}
 }
 const manpowerPanel=get('location-manpower'),manpowerScore=get('location-manpower-score'),manpowerFactors=get('location-manpower-factors');
 const corvetteLoadout=get('location-corvette-loadout');
 const manpowerInputs=get('location-manpower-inputs'),manpowerCoverage=get('location-manpower-coverage');
 const armadas=new Map([
  [pegasusId,{value:{vesselCount:2,vessels:[
   {id:pegasusId,name:'Pegasus',vesselClass:'Pegasus-class carrier',role:'command',forward:0,lateral:0},
   {id:'RN:002',name:'002 Resolute Corvette',vesselClass:'Corvette',hullModel:'Resolute',captain:'Naomi Rook',multicrew:true,role:'escort',forward:-55,lateral:42}
  ]}}],
  [bifrostId,{value:{vesselCount:1,vessels:[{id:bifrostId,name:'Bifrost',vesselClass:'Bifrost-class carrier',role:'command',forward:0,lateral:0}]}}]
 ]);
 function decodeArmada(body,id){
  const armada=body?.armada,rawList=armada?.vessels;
  const list=Array.isArray(rawList)?rawList.map(v=>v?.id==='pegasus-corvette-escort'?{...v,id:'RN:002'}:v):rawList;
  if(body?.version!==1||body.vesselId!==id||!Array.isArray(list)||list.length<1||list.length>16||armada.vesselCount!==list.length)return null;
  if(new Set(list.map(v=>v?.id)).size!==list.length||
   list.filter(v=>v?.role==='command'&&v.id===id&&v.forward===0&&v.lateral===0).length!==1||
   !list.every(v=>typeof v?.id==='string'&&/^(?:[a-z0-9-]{1,64}|RN:[0-9]{3})$/.test(v.id)&&typeof v.name==='string'&&v.name.length>0&&v.name.length<=80&&
    typeof v.vesselClass==='string'&&v.vesselClass.length>0&&v.vesselClass.length<=80&&
    (v.id===id?v.role==='command':v.role==='escort'&&[v.forward,v.lateral].every(n=>Number.isFinite(n)&&Math.abs(n)<=1500))))return null;
  const ready=armada.launchReady;
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const validPower=armada.coverage==='verified-npc-only'&&ready&&
   [ready.weaponPower,ready.manpower,ready.fighters,ready.availableNpcPilots,ready.deployedNpcPilots,
    ready.recoveringNpcPilots,ready.npcCapacity,ready.heldSwift,ready.heldBison].every(count)&&
   ready.availableNpcPilots===armada.availableNpcPilots&&
   ready.manpower===ready.weaponPower*ready.availableNpcPilots&&
   ready.availableNpcPilots+ready.deployedNpcPilots+ready.recoveringNpcPilots===ready.npcCapacity&&
   (ready.fighters>0||ready.weaponPower===0);
  const manpower=validPower?{power:ready.weaponPower,pilots:ready.availableNpcPilots,score:ready.manpower,
   fighters:ready.fighters,deployed:ready.deployedNpcPilots,recovering:ready.recoveringNpcPilots,
   capacity:ready.npcCapacity,swift:ready.heldSwift,bison:ready.heldBison}:null;
  return {manpower,vesselCount:list.length,vessels:list.map(v=>({
   id:v.id,name:v.name,vesselClass:v.vesselClass,role:v.role,forward:v.forward,lateral:v.lateral,
   ...(v.role==='escort'&&v.multicrew===true?{multicrew:true}:{}),
   ...(typeof v.hullModel==='string'&&/^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/.test(v.hullModel)&&v.hullModel.trim()===v.hullModel?{hullModel:v.hullModel}:{}),
   ...(v.role==='escort'&&v.multicrew===true&&v.commanderTitle==='Captain'&&typeof v.commanderName==='string'&&
    v.commanderName.trim()===v.commanderName&&v.commanderName.length>0&&v.commanderName.length<=80?{captain:v.commanderName}:{})
  }))};
 }
 function paintArmadaStars(overview){
  for(const [id,pin] of [[pegasusId,cap],[bifrostId,bifrostPin]]){
   const count=escortRoster(id)?.vesselCount??0;
   const star=armadaStars.get(id);
   const active=!picker&&!transit&&count>1;
   if(active){
    const extra=count-1;
    if(star.getAttribute('data-members')!==String(extra)){
     star.replaceChildren();
     for(let i=0;i<extra;i++){
      const row=Math.floor(i/5),col=i%5,inRow=Math.min(5,extra-row*5);
      make('path',{d:'M0-7 2-2.2 7-2.2 3 1 4.4 6 0 3.1-4.4 6-3 1-7-2.2-2-2.2Z',
       transform:'translate('+((col-(inRow-1)/2)*15)+' '+(-row*15)+')',
       fill:'#ffdb6c',stroke:'#503719','stroke-width':1.15,'stroke-linejoin':'round'},star);
     }
     changed(star,'data-members',String(extra));
    }
    star.removeAttribute('display');
    changed(star,'transform','translate(0 '+(-(overview?15:28)/scale).toFixed(3)+') scale('+(1/scale).toFixed(4)+')');
   }else changed(star,'display','none');
   changed(pin,'aria-label',guildLabel(id)+' · '+vesselSubtitle(id)+(active?' · Armada of '+count+' vessels':''));
  }
 }
 const armadaRoster=get('location-armada-roster');
 const armadaArt=new Map([[pegasusId,'./carrier-capital.webp?v=133'],[bifrostId,'./bifrost-carrier.webp'],
  ['RN:002','./resolute-navy-ivory.webp']]);
 let rosterKey='';
 function paintArmadaRoster(id,formation){
  if(!armadaRoster)return;
  const list=formation?.vessels??[];
  armadaRoster.hidden=!list.length;
  const key=list.length?JSON.stringify([id,commanderLabel(id),list]):'';
  if(key===rosterKey)return;
  rosterKey=key;armadaRoster.replaceChildren();
  for(const vessel of [...list].sort((a,b)=>Number(b.role==='command')-Number(a.role==='command'))){
   const row=document.createElement('li'),source=armadaArt.get(vessel.id);
   const keel=vessel.id==='RN:002';
   let toggle=null;
   if(source){
    const expander=document.createElement('details');
    expander.setAttribute('class','armada-ship-preview');
    expander.setAttribute('name','armada-ship-preview');
    toggle=document.createElement('summary');toggle.setAttribute('class','armada-ship-summary');
    const picture=(big)=>{
     const frame=document.createElement('span'),inside=document.createElement('span'),img=document.createElement('img');
     frame.setAttribute('class',big?'armada-ship-large':'armada-ship-thumbnail');
     inside.setAttribute('class',keel?'armada-keel-crop':'armada-ship-contain');
     img.setAttribute('alt',big?(keel?'Top-down view of the Resolute-class corvette with four Size 4 Twin Turrets':'Top view of '+vessel.name):'');
     img.setAttribute('decoding','async');if(big)img.setAttribute('loading','lazy');
     img.addEventListener('error',()=>{inside.hidden=true;});img.setAttribute('src',source);
     inside.append(img);
     if(keel)for(const slot of ['port-forward','starboard-forward','port-aft','starboard-aft']){
      const turret=document.createElement('img');
      turret.setAttribute('class','armada-keel-turret');turret.setAttribute('data-socket',slot);
      turret.setAttribute('alt','');turret.setAttribute('aria-hidden','true');
      turret.setAttribute('decoding','async');if(big)turret.setAttribute('loading','lazy');
      turret.addEventListener('error',()=>{turret.hidden=true;});
      turret.setAttribute('src','./corvette-twin-s4.svg');
      inside.append(turret);
     }
     frame.append(inside);return frame;
    };
    toggle.append(picture(false));expander.append(toggle,picture(true));row.append(expander);
   }
   const copy=document.createElement('div'),name=document.createElement('strong'),desc=document.createElement('small');
   name.textContent=vessel.name;
   const lead=vessel.role==='command'?commanderLabel(id):vessel.captain?'Captain '+vessel.captain:null;
   desc.textContent=[vessel.hullModel?vessel.hullModel+'-class '+vessel.vesselClass.toLowerCase():vessel.vesselClass,lead].filter(Boolean).join(' · ');
   copy.append(name,desc);
   if(toggle){
    const hint=document.createElement('small');
    hint.setAttribute('class','armada-ship-hint');hint.textContent='Tap to expand';
    copy.append(hint);toggle.append(copy);
   }else row.append(copy);
   armadaRoster.append(row);
  }
 }
 function paintManpower(id){
  if(corvetteLoadout){
   const hasCorvette=!picker&&!transit&&(chosen===escortId||id&&escortRoster(id)?.vessels.some(v=>v.role==='escort'&&v.vesselClass.toLowerCase()==='corvette'));
   const hasFrigate=!picker&&!transit&&chosen===crosswind.id;
   corvetteLoadout.hidden=!hasCorvette&&!hasFrigate;
   corvetteLoadout.textContent=hasFrigate?'Inspect Frigate loadout':'Inspect Corvette loadout';
   if(hasFrigate)changed(corvetteLoadout,'href','./frigate-loadout.html');
   else if(hasCorvette)changed(corvetteLoadout,'href','./corvette-loadout.html');
   else corvetteLoadout.removeAttribute('href');
  }
  if(!manpowerPanel)return;
  manpowerPanel.hidden=!id||!!picker||!!transit;
  if(manpowerPanel.hidden){paintArmadaRoster(null,null);return;}
  const record=armadas.get(id),armada=escortRoster(id);
  paintArmadaRoster(id,armada);
  const verified=armada?.manpower;
  manpowerScore.closest('p').hidden=!verified;
  const format=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
  manpowerScore.textContent=verified?format(verified.score):record?.pending?'Loading…':'Unavailable';
  const breakdown=get('location-manpower-breakdown'),inventory=get('location-manpower-inventory'),readiness=get('location-manpower-readiness');
  if(breakdown){
   breakdown.hidden=!verified;
   if(breakdown.getAttribute('data-vessel')!==id){breakdown.removeAttribute('open');breakdown.setAttribute('data-vessel',id);}
  }
  if(manpowerInputs){
   manpowerInputs.hidden=!verified;
   if(verified)manpowerInputs.textContent=format(verified.power)+' launch-ready weapon power × '+format(verified.pilots)+' ready NPC pilot'+(verified.pilots===1?'':'s');
  }
  if(verified){
   if(inventory)inventory.textContent=verified.fighters+' Rift-3 ready to launch. Held in reserve: '+verified.swift+' Swift-2 and '+verified.bison+' Bison-2. These are not counted until they can launch.';
   if(readiness)readiness.textContent=verified.pilots+'/'+verified.capacity+' NPC pilots ready · '+verified.deployed+' deployed · '+verified.recovering+' recovering.';
   if(manpowerCoverage)manpowerCoverage.textContent='NPC-only. Player-owned fighters, human pilots, and capital ship weapons are not counted.';
  }
  if(armada){
   const escorts=armada.vessels.filter(v=>v.role==='escort');
   manpowerFactors.textContent='Armada Formation: '+armada.vesselCount+' (1 command carrier + '+escorts.length+' escort'+(escorts.length===1?'':'s')+')'+
    (escorts.length?' ('+escorts.map(v=>v.name+' · '+v.vesselClass+(v.multicrew?' · Multicrew':'')+(v.captain?' · Captain '+v.captain:'')).join(', ')+').':'.');
  }else manpowerFactors.textContent='Formation size unavailable.';
 }
 const portStatus=visit=>visit?(visit.secondsLeft>0?'Docked · Free resupply in '+Math.floor(visit.secondsLeft/60)+':'+String(visit.secondsLeft%60).padStart(2,'0'):'Docked · Resupply window open'):'';
 function updatePortStatus(){
  const ports=[['Pegasus',online?.sample()?.resupply],['Bifrost',bifrostSnapshot?.resupply]];
  if(find(chosen)?.resupplyFor)status.textContent=ports.filter(([,v])=>v?.stationId===chosen).map(([n,v])=>n+' · '+portStatus(v)).join(' / ')||'Open · Free carrier resupply · Five-minute minimum dock time';
  else if(chosen==='home'&&ports[0][1])status.textContent=portStatus(ports[0][1]);
  else if(chosen===bifrostId&&ports[1][1])status.textContent=portStatus(ports[1][1]);
 }
 const escortId='RN:002',escortName='002 Resolute Corvette';
 const escortParams=new URLSearchParams(search);
 const escortRide=window.parent!==window&&escortParams.get('escort-ride')==='1'&&!picker&&!transit&&!supplyStory;
 const escortOrigin=escortRide&&escortParams.get('vessel')===bifrostId?bifrostId:pegasusId;
 const escortCall=escortRide&&escortParams.get('escort-call')==='1';
 function travelLayer(art){
  const layer=document.createElementNS(ns,'svg');
  for(const [k,v] of Object.entries({class:'galaxy-travel-backdrop','aria-hidden':'true',
   viewBox:'0 0 2750 1810',preserveAspectRatio:'xMidYMid slice'}))layer.setAttribute(k,v);
  art.setAttribute('transform','scale('+chartExpansion+')');
  layer.append(art);chart.before(layer);return layer;
 }
 let travelNebula=null,travelStars=null,travelBackdropOrigin=null;
 if(escortRide){
  get('galaxy-atlas')?.setAttribute('data-escort-tracking','true');details.hidden=true;
  travelNebula=travelLayer(nebula);travelStars=travelLayer(sky);
 }
 // Global coordinates stay continuous at the sector seam. Limit drift to the
 // overscan, with the more distant nebula moving less than the stars.
 function travelBackdropOffset(dx,dy,width,height,depth){
  return [width*.16*Math.tanh(dx*depth/(width*.16)),height*.16*Math.tanh(dy*depth/(height*.16))];
 }
 function paintTravelBackdrop(){
  if(!escortDetached()||motion?.matches){
   for(const layer of [travelNebula,travelStars])if(layer.style.transform)layer.style.transform='';
   return;
  }
  const x=tiles[escort.sector].col*worldW+escort.x,y=escort.y;
  const origin=travelBackdropOrigin??= {x,y};
  for(const [layer,depth] of [[travelNebula,.055],[travelStars,.18]]){
   const [dx,dy]=travelBackdropOffset(origin.x-x,origin.y-y,width,height,depth);
   const transform='translate3d('+dx.toFixed(3)+'px, '+dy.toFixed(3)+'px, 0px)';
   if(layer.style.transform!==transform)layer.style.transform=transform;
  }
 }

 const escortDestination=escortOrigin===bifrostId?pegasusId:bifrostId;
 const escortTest=(escortRide||escortParams.get('escort-test')==='1')&&!picker&&!transit&&!supplyStory;
 const escortSpeed=44; // Galaxy transit only; the same pace drives the ETA.
 let escortRidePing=0,escortDisplayHeading=null,escortThrusting=false;
 const easeEscortHeading=(shown,target,dt)=>shown===null?target:
  shown+(((target-shown)%360+540)%360-180)*(-Math.expm1(-dt*10));
 const postEscortRide=(phase,seconds)=>{if(escortRide)window.parent.postMessage({type:'rift-resolute-passage',vessel:escortId,origin:escortOrigin,target:escortDestination,phase,seconds},window.location.origin);};
 const escortKey='rift-runner.escort-preview.rn002.v1';
 const escort={id:escortId,mode:'escorting',attachedTo:escortOrigin,x:0,y:0,sector:'reach',target:null,heading:0};
 const validEscortPoint=p=>p&&Object.hasOwn(tiles,p.sector)&&Number.isFinite(p.x)&&p.x>=0&&p.x<=worldW&&Number.isFinite(p.y)&&p.y>=north&&p.y<=south;
 function restoreEscort(value,detachedOnly=false){
  try{
   const a=JSON.parse(value);
   if(a?.id!==escortId||!['escorting','independent','returning'].includes(a.mode)||!validEscortPoint(a)||detachedOnly&&a.mode==='escorting'||
      !(Date.now()-a.savedAt>=0&&Date.now()-a.savedAt<3600000))return;
   Object.assign(escort,{mode:a.mode,attachedTo:a.mode==='escorting'?(a.attachedTo===bifrostId?bifrostId:pegasusId):null,sector:a.sector,x:a.x,y:a.y,heading:Number.isFinite(a.heading)?a.heading%360:0,target:validEscortPoint(a.target)&&typeof a.target.name==='string'?a.target:null});
   return true;
  }catch{}
 }
 let escortSavedAt=0;
 function saveEscort(){
  escortSavedAt=Date.now();
  try{window.localStorage.setItem(escortKey,JSON.stringify({...escort,savedAt:escortSavedAt}));}catch{}
 }
 let escortResumingCall=false;
 if(escortTest){
  if(!escortRide||escortCall)try{
   const restored=restoreEscort(window.localStorage.getItem(escortKey),escortCall);
   if(escortCall&&restored){escortResumingCall=true;escort.mode='returning';escort.target=null;}
  }catch{}
  if(!escortCall)saveEscort();
  window.addEventListener('storage',event=>{if(event.key===escortKey&&document.hidden)restoreEscort(event.newValue);});
 }
 function stepEscort(craft,carrier,dt){
  if(craft.mode==='escorting'||!Number.isFinite(dt)||dt<=0)return false;
  const target=craft.mode==='returning'?carrier:craft.target;
  if(!target)return false;
  const origin=tiles[craft.sector].col*worldW+craft.x,goal=tiles[target.sector].col*worldW+target.x;
  const dx=goal-origin,dy=target.y-craft.y,distance=Math.hypot(dx,dy);
  if(craft.mode==='returning'&&craft.sector===target.sector&&distance<=38){
   craft.mode='escorting';craft.attachedTo=escortDestination;craft.target=null;return true;
  }
  if(distance>0){
   craft.heading=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;
   const ratio=Math.min(1,dt*escortSpeed/distance),globalX=origin+dx*ratio;
   craft.sector=globalX>=worldW?'frontier':'reach';
   craft.x=globalX-tiles[craft.sector].col*worldW;craft.y+=dy*ratio;
  }
  if(craft.mode==='independent'&&distance<=dt*escortSpeed)craft.target=null;
  return false;
 }
 const escortPanel=get('escort-test-panel'),findEscort=get('escort-test-find'),escortNote=get('escort-test-status');
 let autoPatrolStarted=escortResumingCall||!escortRide&&(escort.mode!=='escorting'||escort.attachedTo===bifrostId),escortDepartureClock=0,escortPatrolClock=0;
 const escortPin=escortTest?make('g',{class:'target',display:'none','data-location':escortId,tabindex:0,role:'button',
  'aria-label':escortName+', independent corvette','aria-pressed':'false'},get('galaxy-carrier')):null;
 const escortInk=escortPin&&make('g',{'pointer-events':'none'},escortPin);
 let escortFace=null,escortChibi=null,escortTag=null,escortExhaust=null;
 function makeEscortExhaust(parent){
  const exhaust=make('g',{class:'resolute-exhaust','aria-hidden':'true',display:'none'},parent);
  for(const [engine,x] of [-4.08,4.08].entries()){
   make('path',{d:'M'+(x-1.2)+' 20.8h2.4l-.5 4.3h-1.4Z',fill:'#76e5ff',opacity:.85},exhaust);
   for(let i=0;i<5;i++){
    const width=i%3===0?1.65:1.05;
    const dx=((i*7+engine*3)%9-4)*.69,dy=7+i*1.8;
    make('rect',{class:'resolute-exhaust-particle',x:x-width/2,y:23,width,height:width,
     fill:['#d0fbff','#81e9ff','#548cff'][i%3],
     style:'--jet-delay:'+(-i*.15-engine*.075)+'s;--jet-dx:'+dx+'px;--jet-length:'+dy+'px'},exhaust);
   }
  }
  return exhaust;
 }
 if(escortInk){
  make('circle',{class:'world-hit',r:40},escortPin);
  escortFace=make('g',{transform:'scale(.64)'},escortInk);
  admiralMedallion(escortFace,'#dfbd77')({id:'rook',name:'Naomi Rook'});
  escortExhaust=makeEscortExhaust(escortInk);
  escortChibi=make('image',{x:-19,y:-23,width:38,height:46,href:'./resolute-galaxy-chibi.webp?v=pixel-1',display:'none','aria-hidden':'true',style:'image-rendering:pixelated'},escortInk);
  escortTag=make('text',{class:'target-name',y:24},escortInk);escortTag.textContent=escortName;activatePin(escortPin,escortId);
 }
 const escortCarrier=(id=pegasusId)=>{const a=id===bifrostId?chartBifrost():online?.sample();return livePose(a)?a:null;};
 const escortDetached=()=>escortTest&&escort.mode!=='escorting';
 const escortRoster=id=>{
  const a=armadas.get(id)?.value;
  if(!a||!escortTest)return a;
  const vessels=a.vessels.filter(v=>v.id!==escortId);
  if(escort.mode==='escorting'&&escort.attachedTo===id)vessels.push({id:escortId,name:escortName,vesselClass:'Corvette',hullModel:'Resolute',captain:'Naomi Rook',multicrew:true,role:'escort',forward:-55,lateral:42});
  return {...a,vessels,vesselCount:vessels.length};
 };
 function escortControls(){
  if(!escortTest||!escortPanel)return;
  const d=escortDetached();
  escortPanel.hidden=!(chosen==='home'||chosen===bifrostId||chosen===escortId);
  findEscort.hidden=!d||chosen===escortId;
  const copy=d?(escort.mode==='returning'?'Rendezvous with '+vesselName(escortDestination):escort.target?'Heading to '+escort.target.name:'On patrol')+' · '+tiles[escort.sector].name:escort.attachedTo===escortDestination?'Escorting '+vesselName(escortDestination)+' · Transfer complete':'Escorting '+vesselName(escortOrigin)+' · Transfer about to depart';
  if(escortNote.textContent!==copy)escortNote.textContent=copy;
 }
 if(escortTest)findEscort.addEventListener('click',()=>pick(escortId,true,true));
 function escortDepartureLeg(p){
  const side=p.x>worldW-480?-1:1;
  return {sector:p.sector,x:clamp(p.x+side*68,6,worldW-6),y:clamp(p.y+44,north+10,south-10),
   target:{sector:p.sector,x:clamp(p.x+side*420,6,worldW-6),y:clamp(p.y-150,north+10,south-10),name:'patrol point'}};
 }
 function escortLegDistance(a,b){
  return Math.hypot((tiles[b.sector].col-tiles[a.sector].col)*worldW+b.x-a.x,b.y-a.y);
 }
 function escortRideEstimate(){
  const dest=escortCarrier(escortDestination);
  if(!dest)return null;
  const approach=start=>Math.max(0,escortLegDistance(start,dest)-38)/escortSpeed;
  if(escort.mode==='returning')return approach(escort);
  if(escort.mode==='independent')return escort.target?escortLegDistance(escort,escort.target)/escortSpeed+.5+approach(escort.target):Math.max(0,.5-escortPatrolClock)+approach(escort);
  const from=escortCarrier(escortOrigin);
  if(!from)return null;
  if(escortCall)return Math.max(0,2-escortDepartureClock)+approach(from);
  const leg=escortDepartureLeg(from);
  return Math.max(0,5-escortDepartureClock)+escortLegDistance(leg,leg.target)/escortSpeed+.5+approach(leg.target);
 }
 function advanceEscortPatrol(dt){
  if(!autoPatrolStarted&&escort.mode==='escorting'){
   const p=escortCarrier(escortOrigin);if(!p||!escortCarrier(escortDestination))return;
   escortDepartureClock+=dt;
   if(escortDepartureClock<(escortCall?2:5))return;
   autoPatrolStarted=true;
   if(escortCall)Object.assign(escort,{mode:'returning',attachedTo:null,sector:p.sector,x:p.x,y:p.y,target:null});
   else Object.assign(escort,{mode:'independent',attachedTo:null},escortDepartureLeg(p));
   saveEscort();
   if(chosen==='home'&&!details.hidden)pick(escortId,true,true);
  }else if(escort.mode==='independent'&&!escort.target){
   escortPatrolClock+=dt;
   if(escortPatrolClock>=(escortRide?.5:6)){escort.mode='returning';saveEscort();}
  }
 }
 function updateDetail(){
  const w=find(chosen),scanned=surveyed.has(chosen),id=vesselAt(chosen);
  const pirate=chosen===pirateId&&cross,engagement=chosen===crossId&&cross,bifrostView=chartBifrost();
  label.textContent=engagement?'Corsair':pirate?'Blackwake':id?guildLabel(id):w?.name??tile().name;
  kind.textContent=engagement?'Bifrost vs Blackwake':pirate?'Pirate multicrew vessel':id?vesselSubtitle(id):w?.type??'Uncharted tile';
  const free=chosen===crosswind.id;
  if(free){label.textContent=crosswind.name;kind.textContent=crosswind.affiliation+' · '+crosswind.type;}
  if(commanderDetail){commanderDetail.hidden=!id&&!free;commanderDetail.textContent=free?crosswind.captain:id?commanderLabel(id):'';}
  sector.textContent=(pirate||engagement)?tiles[cross.location.sector].name:chosen==='bifrost'?(bifrostView?.sector?tiles[bifrostView.sector].name:'Signal pending'):w?.code??tileCode(tile());
  description.textContent=engagement?'Intercept from your own approach, reinforce Bifrost from its side, or watch the battle.':pirate?'Bifrost has intercepted this pirate vessel. Join the Corsair encounter from your own approach.':id===bifrostId?(cross?'Bifrost is engaging Blackwake. Reinforcements join Bifrost’s side and approach.':'This vessel follows an independent patrol.'):id===pegasusId?'The carrier crew pilots this ship independently.':w===pirateHideout?w.copy+(!picker&&privateMirror?' Opens in the public game.':''):scanned?w.survey:w?.copy??'No charted destinations yet. Your carrier can still fly through.';
  const message=w===pirateHideout?'Fixed landmark':(pirate||engagement)?'Corsair encounter active.':chosen==='bifrost'?(cross?'Engaged with Blackwake · position held':bifrostReadout):scanned?'Survey recorded by the carrier crew.':w?.poi?'Awaiting a nearby crew survey.':readout;
  if(status.textContent!==message)status.textContent=message;
  if(free){
   sector.textContent=tiles[crosswind.sector].name;
   description.textContent='The Free People run Crosswind independently of any armada. Route: '+crosswindPorts.map(w=>w.name).join(' → ')+' → '+crosswindPorts[0]?.name+'.';
  }
  updatePortStatus();
  const publicPort=get('serein-open-port');if(publicPort)publicPort.hidden=!!picker||!!transit||supplyStory||w?.id!=='serein-resupply';
  paintEventAge();
  if(companyLink)companyLink.hidden=!!picker||chosen!=='bifrost';
  if(visitVessel){
   visitVessel.hidden=!!picker||!id;
   if(id&&!picker){changed(visitVessel,'href','./carrier.html?vessel='+id);visitVessel.textContent='Visit '+vesselName(id);}
  }
  if(chosen===escortId&&escortDetached()){
   label.textContent=escortName;kind.textContent='Sol Republic Navy · Resolute-class';sector.textContent=tiles[escort.sector].name;
   if(commanderDetail){commanderDetail.hidden=false;commanderDetail.textContent='Captain Naomi Rook';}
   description.textContent='RN:002 is flying independently of Pegasus.';status.textContent='Independent corvette';
  }
  showPortrait(w);showContactImages(id);paintManpower(id);updateFlightLink(id);updateCrossAction();escortControls();
 }
 function pick(id,recenter=false,reveal=false){
  if(escortRide){reveal=false;details.hidden=true;}
  if(id===pegasusId)id='home';
  const pirate=(id===pirateId||id===crossId)&&cross;
  if(id===pirateHideout.id&&recenter&&!transit&&tileId!=='reach')enterTile('reach');
  const free=id===crosswind.id&&crosswindRouteAt(localAge());
  if(id===crosswind.id&&(picker||transit))return;
  const solo=id===escortId&&escortDetached();
  const w=find(id);if(!solo&&!free&&!pirate&&!w&&!vesselAt(id))return;
  if(solo&&recenter){if(tileId!==escort.sector)enterTile(escort.sector);cameraX=escort.x;cameraY=escort.y;}
  if(free&&recenter){
   if(tileId!==crosswind.sector)enterTile(crosswind.sector);
   cameraX=free.x;cameraY=free.y;
  }
  if(pirate&&recenter){
   if(tileId!==cross.location.sector)enterTile(cross.location.sector);
   const point=id===pirateId?cross.pirate:cross.location;cameraX=point.x;cameraY=point.y;
  }
  if(id!=='home'&&reveal)pendingPegasusLocate=false;
  if(id==='bifrost'&&recenter){
   bifrostSelected=true;
   const b=chartBifrost();
   if(b?.sector){
    pendingBifrostLocate=false;
    if(tileId!==b.sector)enterTile(b.sector);
    cameraX=b.x;cameraY=b.y;
   }else pendingBifrostLocate=true;
  }
  else if(id!=='bifrost'&&reveal)pendingBifrostLocate=false;
  const {pin}=pinsByTile.get(tileId);
  pin.get(chosen)?.g.setAttribute('aria-pressed','false');
  chosen=id;pin.get(id)?.g.setAttribute('aria-pressed','true');cap.setAttribute('aria-pressed',String(id==='home'));
  crosswindPin.setAttribute('aria-pressed',String(id===crosswind.id));
  escortPin?.setAttribute('aria-pressed',String(id===escortId));
  piratePin.setAttribute('aria-pressed',String(id===pirateId));
  crossPin.setAttribute('aria-pressed',String(id===crossId));
  bifrostPin.setAttribute('aria-pressed',String(id==='bifrost'));
  syncCapitalShortcut();
  updateDetail();
  if(reveal){details.hidden=false;if(free)updateCrosswindStatus(free);}
  if(recenter){if(id==='home'){locate();return;}if(id!=='bifrost'&&!free&&!pirate&&!solo){cameraX=w.x;cameraY=w.y;}render();}
 }
 function paintEventAge(){
  if(!eventAge)return;
  const local=cross&&[crossId,pirateId,bifrostId].includes(chosen);
  const ms=local&&Number.isSafeInteger(cross.startsAt)?Date.now()-cross.startsAt:null;
  eventAge.hidden=ms===null;
  if(ms===null)return;
  const format=secs=>{
   const hours=Math.floor(secs/3600);
   return (hours?hours+':':'')+String(Math.floor(secs/60)%60).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');
  };
  const copy='Elapsed '+format(Math.floor(Math.max(0,ms)/1000));
  if(eventAge.textContent!==copy)eventAge.textContent=copy;
 }
 // Map widths in world units. Keep Ship tightly framed and Local wide enough
 // to read the route and nearby contacts, without changing either far view.
 const fixedViewSpan={ship:230,local:970,region:1250,sector:worldW+36};
 const nearShipArt={ship:1.45,local:.83};
 const fixedScale=mode=>{
  const wide=width/project(fixedViewSpan[mode]??fixedViewSpan.sector);
  return mode==='sector'?Math.min(wide,height/project(worldH+48)):wide;
 };
 const overviewCards=new Map();
 if(galaxyOverview)for(const [id,record] of Object.entries(tiles)){
  const b=document.createElement('button');b.type='button';b.className='galaxy-sector-cell';
  const title=document.createElement('strong'),subtitle=document.createElement('span'),chartMini=document.createElement('span');
  title.textContent=record.name;subtitle.textContent='Sector '+String(record.number).padStart(2,'0');chartMini.className='galaxy-mini-chart';
  for(const p of record.worlds){
   const dot=document.createElement('i');dot.className='galaxy-mini-world';
   dot.style.left=clamp(p.x/worldW*100,4,96)+'%';dot.style.top=clamp(p.y/worldH*100,8,92)+'%';chartMini.append(dot);
  }
  const contacts={};
  for(const [key,label] of [['pegasus','Pegasus'],['bifrost','Bifrost'],['resolute','Resolute']]){
   const dot=document.createElement('span');dot.className='galaxy-mini-contact '+key;dot.hidden=true;
   const portrait=document.createElement('img');portrait.alt='';portrait.loading='lazy';portrait.src=commanderArt.get({pegasus:'bishop',bifrost:'adaline',resolute:'rook'}[key]);
   const name=document.createElement('span');name.textContent=label;dot.append(portrait,name);
   chartMini.append(dot);contacts[key]=dot;
  }
  b.append(subtitle,title,chartMini);galaxyOverview.append(b);overviewCards.set(id,contacts);
  b.addEventListener('click',()=>{
   enterTile(id);cameraX=worldW/2;cameraY=worldH/2;chooseFixedView('region');
   viewButtons.find(c=>c.dataset.galaxyView==='region')?.focus({preventScroll:true});
  });
 }
 function activeMapShip(){
  if(escortRide&&escortDetached())return escort;
  const vessel=picker??transit?.from??(bifrostRequested?bifrostId:pegasusId);
  if(vessel===bifrostId)return chartBifrost();
  return shipKnown?{sector:shipSector,x:ship.x,y:ship.y}:null;
 }
 function centerActiveMapShip(){
  const target=activeMapShip();
  if(!target?.sector||!Object.hasOwn(tiles,target.sector))return false;
  if(tileId!==target.sector)enterTile(target.sector);
  cameraX=target.x;cameraY=target.y;return true;
 }
 function chooseFixedView(mode){
  if(mode!=='galaxy'&&!Object.hasOwn(fixedViewSpan,mode))return;
  viewMode=mode;centerShipPending=mode==='ship'&&!centerActiveMapShip();
  if(mode==='galaxy'){details.hidden=true;}
  if(mode==='sector'){cameraX=worldW/2;cameraY=worldH/2;}
  view.setAttribute('data-fixed-view',mode);
  if(galaxyOverview)galaxyOverview.hidden=mode!=='galaxy';
  for(const button of viewButtons)button.setAttribute('aria-pressed',String(button.dataset.galaxyView===mode));
  scale=fixedScale(mode);render();
 }
 function paintGalaxyOverview(){
  if(viewMode!=='galaxy')return;
  const contacts={pegasus:shipKnown?{sector:shipSector,x:ship.x,y:ship.y}:null,bifrost:chartBifrost(),resolute:escortDetached()?escort:null};
  for(const [sector,dots] of overviewCards)for(const [key,dot] of Object.entries(dots)){
   const pose=contacts[key];dot.hidden=pose?.sector!==sector;
   if(!dot.hidden){
    dot.style.left=clamp(pose.x/worldW*100,10,90).toFixed(2)+'%';
    dot.style.top=clamp(pose.y/worldH*100,12,88).toFixed(2)+'%';
   }
  }
 }
 function canLocate(){return shipKnown&&(helmMode||!['connecting','unavailable','stale'].includes(flightPhase));}
 function renderLocate(){
  const ready=canLocate(),away=ready&&shipSector!==tileId;
  const text=away?'Go to Carrier':'⌖';
  if(center.textContent!==text)center.textContent=text;
  if(center.disabled!==!ready)center.disabled=!ready;
  changed(center,'aria-label',away?'Go to Carrier':'Locate carrier');
  changed(center,'title',away?'View the carrier in '+tiles[shipSector].name:ready?'Center the chart on the carrier':'Carrier signal unavailable');
  changed(view,'data-carrier-away',String(away));
  const copy=helmMode?'HELM TEST · TAP SPACE TO STEER':away?'CARRIER OFF THIS CHART':'DRAG · TAP TO INSPECT';
  if(hint.textContent!==copy)hint.textContent=copy;
 }
 function render(){
  if(centerShipPending&&centerActiveMapShip())centerShipPending=false;
  paintGalaxyOverview();renderLocate();
  const w=width/worldToScreen(),h=height/worldToScreen();
  cameraX=w>=worldW?worldW/2:clamp(cameraX,w/2,worldW-w/2);
  cameraY=h>=south-north?(north+south)/2:clamp(cameraY,north+h/2,south-h/2);
  changed(chart,'viewBox',[cameraX-w/2,cameraY-h/2,w,h].map(n=>project(n).toFixed(3)).join(' '));
  if(escortRide)paintTravelBackdrop();
  else{
   const px=motion?.matches?0:cameraX-worldW/2,py=motion?.matches?0:cameraY-(north+south)/2;
   changed(nebula,'transform','translate('+point(px*.27,py*.21)+') scale('+chartExpansion+')');
   changed(sky,'transform','translate('+point(px*.12,py*.09)+') scale('+chartExpansion+')');
  }
  const hit=Math.max(29,22/scale).toFixed(2),sizeKey=tileId+':'+hit;
  if(sized!==sizeKey){
   sized=sizeKey;capHit.setAttribute('r',hit);bifrostHit.setAttribute('r',hit);
   for(const {hit:circle} of pinsByTile.get(tileId).pin.values())circle.setAttribute('r',hit);
  }
  const showPirate=cross&&cross.location.sector===tileId&&!transit&&!picker;
  if(showPirate){
   piratePin.removeAttribute('display');
   changed(piratePin,'transform',at(cross.pirate.x,cross.pirate.y));
   changed(crossPin,'transform',at(cross.location.x,cross.location.y));
   changed(crossArt,'transform','scale('+(1/scale).toFixed(4)+')');
   crossPin.removeAttribute('display');
   changed(pirateHit,'r',hit);
  }else{changed(piratePin,'display','none');changed(crossPin,'display','none');}
  const free=tileId===crosswind.sector&&!picker&&!transit?crosswindRouteAt(localAge()):null;
  if(free){
   crosswindPin.removeAttribute('display');
   changed(crosswindPin,'transform',at(free.x,free.y));
   changed(crosswindInk,'transform','scale('+(1/scale).toFixed(4)+')');
   changed(crosswindHull,'transform','rotate('+free.heading.toFixed(1)+')');
   updateCrosswindStatus(free);
  }else changed(crosswindPin,'display','none');
  changed(cap,'transform',at(ship.x,ship.y));
  const overview=project(w)>1550,nearView=viewMode==='ship'||viewMode==='local',look=viewMode+':'+scale.toFixed(5);
  if(figure!==look){
   figure=look;
   changed(blip,'display','none');changed(bifrostBlip,'display','none');
   carrierArt.removeAttribute('display');bifrostArt.removeAttribute('display');
   const scaleFactor=(nearShipArt[viewMode]??.71)/scale;
   const transform='scale('+scaleFactor.toFixed(3)+')';
   changed(carrierArt,'transform',transform);changed(bifrostArt,'transform',transform);
   for(const face of [carrierFace,bifrostFace,escortFace])if(face)changed(face,'display',nearView?'none':'inline');
   for(const sprite of [pegasusChibi,bifrostChibi,escortChibi])if(sprite)changed(sprite,'display',nearView?'inline':'none');
   if(escortTag)changed(escortTag,'y',nearView?32:24);
  }
  const shownBifrost=chartBifrost();
  if(shownBifrost?.sector===tileId){
   if(bifrostPin.getAttribute('display')==='none')bifrostPin.removeAttribute('display');
   changed(bifrostPin,'transform',at(shownBifrost.x,shownBifrost.y));
  }else changed(bifrostPin,'display','none');
  const onScreen=shipKnown&&shipSector===tileId;
  if(onScreen){if(cap.getAttribute('display')==='none')cap.removeAttribute('display');}
  else changed(cap,'display','none');
  if(escortPin){
   const visible=escortDetached()&&tileId===escort.sector;
   changed(escortPin,'display',visible?'inline':'none');
   if(visible){
    changed(escortPin,'transform',at(escort.x,escort.y));changed(escortInk,'transform','scale('+((nearShipArt[viewMode]??1)/scale).toFixed(3)+')');
    if(nearView){
     const rotation='rotate('+(escortDisplayHeading??escort.heading).toFixed(1)+')';
     changed(escortChibi,'transform',rotation);changed(escortExhaust,'transform',rotation);
    }
   }
   changed(escortExhaust,'display',visible&&nearView&&escortThrusting?'inline':'none');
  }
  paintArmadaStars(overview);
  const next=helmMode?travel:planPoint;
  if(onScreen&&next&&Math.hypot(next.x-ship.x,next.y-ship.y)>8){
   if(course.getAttribute('display')==='none')course.removeAttribute('display');
   changed(course,'d','M'+point(ship.x,ship.y)+'L'+point(next.x,next.y));
  }else changed(course,'display','none');
  if(supplyCourse){
   const visible=shipKnown&&supplyTarget&&tileId==='reach'&&['pan','ready'].includes(supplyScene?.phase);
   changed(supplyCourse,'display',visible?'inline':'none');
   if(visible){const origin=supplyPose();if(origin)changed(supplyCourse,'d','M'+point(origin.sector==='reach'?origin.x:worldW-12,origin.y)+'L'+point(supplyTarget.x,supplyTarget.y));}
  }
  if(scaleShown!==scale){
   scaleShown=scale;
   const unit=[20,50,100,200,500,1000].find(n=>n*worldToScreen()>=43)??1000;
   scaleLabel.textContent=unit+' u';scaleLine.style.setProperty('width',Math.round(unit*worldToScreen())+'px');
  }
 }
 function updateCarrierStrip(){
  const motion=helmMode?'helm':flightPhase,speed=shipKnown?String(Math.round(ship.speed)):'—';
  const text={transit:'Sector transit',cruising:'Underway',holding:'Holding position',helm:'Local helm test',
   connecting:'Connecting…',unavailable:'Signal unavailable',stale:'Last known position'}[motion];
  if(stripMotion&&stripMotion.textContent!==text){
   stripMotion.textContent=text;stripMotion.setAttribute('data-motion',motion);
  }
  if(stripSpeed&&stripSpeed.textContent!==speed)stripSpeed.textContent=speed;
  if(stripSector){const sector=shipKnown?tiles[shipSector].name:'Private chart';if(stripSector.textContent!==sector)stripSector.textContent=sector;}
  if(stripDestination){
   const to=!helmMode&&destination&&(flightPhase==='cruising'||flightPhase==='transit')?'To '+destination:'';
   if(stripDestination.hidden!==!to)stripDestination.hidden=!to;
   if(stripDestination.textContent!==to)stripDestination.textContent=to;
  }
 }
 function fit(){
  const rect=view.getBoundingClientRect();if(!rect.width||!rect.height)return;
  width=rect.width;height=rect.height;
  scale=fixedScale(viewMode);hasFitted=true;render();
 }
 const tileCode=w=>String(w.col).padStart(2,'0')+' · '+String(w.row).padStart(2,'0');
 function enterTile(id,arrival=false){
  tileId=id;const record=tile();chosen=null;details.hidden=true;
  for(const [name,{group,pin}] of pinsByTile){
   for(const {g} of pin.values())g.setAttribute('aria-pressed','false');
   if(name===id)group.removeAttribute('display');else group.setAttribute('display','none');
  }
  for(const name of ['galaxy-atlas-art','galaxy-sector-labels']){
   const el=get(name);if(record.worlds.length||escortRide&&name==='galaxy-atlas-art')el.removeAttribute('display');else el.setAttribute('display','none');
  }
  get('galaxy-sector-title').textContent=record.name;get('galaxy-sector-coordinate').textContent='TILE '+tileCode(record);
  get('galaxy-sector-number').textContent='Sector '+String(record.number).padStart(2,'0');
  for(const style of ['reach','frontier']){
   const group=get('galaxy-backdrop-'+style);
   if((escortRide?'reach':record.backdrop)===style)group.removeAttribute('display');else group.setAttribute('display','none');
  }
  finder.replaceChildren();
  const placeholder=document.createElement('option');
  placeholder.value='';placeholder.disabled=true;placeholder.textContent='Choose a location';finder.append(placeholder);
  for(const id of vessels.keys()){
   const option=document.createElement('option');option.value=id;option.textContent=guildLabel(id)+' · '+vesselName(id);finder.append(option);
  }
  if(!picker&&!transit){
   const option=document.createElement('option');option.value=crosswind.id;option.textContent='Free People · Crosswind';finder.append(option);
  }
  const choices=record.worlds.filter(w=>w!==home);
  if(!transit&&!choices.includes(pirateHideout))choices.push(pirateHideout);
  for(const w of choices){
   const option=document.createElement('option');option.value=w.id;option.textContent=w.name;finder.append(option);
  }
  pirateOption=engagementOption=null;if(cross&&!transit&&!picker)paintPirateOption();
  finder.value='';
  if(arrival){cameraX=ship.x;cameraY=ship.y;}
  else [cameraX,cameraY]=record.origin;
  pick('home');updateCarrierStrip();render();
 }
 function announce(message){
  readout=message;
  if(chosen!==crosswind.id&&chosen!=='bifrost'&&chosen!==pirateId&&chosen!==crossId&&find(chosen)!==pirateHideout&&!find(chosen)?.poi&&status.textContent!==message)status.textContent=message;
 }
 function updateAngle(angle,dt){
  const delta=((angle-ship.aim+540)%360)-180;
  const turn=clamp(delta*(1-Math.exp(-dt*3.2)),-94*dt,94*dt);
  ship.aim=(ship.aim+turn+360)%360;
 }
 function localFlight(dt){
  if(!travel)return;
  const dx=travel.x-ship.x,dy=travel.y-ship.y,gap=Math.hypot(dx,dy);
  const goal=(450+Math.atan2(dy,dx)*180/Math.PI)%360;
  const delta=((goal-ship.aim+540)%360)-180;
  ship.aim=(ship.aim+clamp(delta,-42*dt/helmTimeScale,42*dt/helmTimeScale)+360)%360;
  const along=Math.max(0,Math.cos(delta*Math.PI/180));
  const desired=Math.min(cruise,Math.sqrt(2*brake*gap))*along**2;
  const prior=ship.speed;ship.speed=prior+clamp(desired-prior,-brake*dt,throttle*dt);
  const step=Math.min(gap,(prior+ship.speed)*.5*dt),heading=ship.aim*Math.PI/180;
  ship.x=clamp(ship.x+Math.sin(heading)*step,42,worldW-42);
  ship.y=clamp(ship.y-Math.cos(heading)*step,north+42,south-42);
  if(gap<5){ship.speed=0;travel=null;}
 }
 const phaseText={cruising:'Carrier cruising under crew control.',holding:'Carrier holding position before its next course.',
  transit:'The carrier is crossing into the next sector.',connecting:'Loading your private chart.',
  unavailable:'The local carrier position is unavailable.',stale:'Signal lost. Showing the last known position.'};
 function syncSurvey(snapshot){
  if(!snapshot?.corsairSurveyed||surveyed.has(corsair.id))return;
  surveyed.add(corsair.id);
  pinsByTile.get('reach').pin.get(corsair.id).g.setAttribute('data-surveyed','');
  if(chosen===corsair.id)updateDetail();
 }
 function useShared(snapshot,dt,snap=false){
  const phase=snapshot?.phase??'unavailable';
  if(flightPhase!==phase||snap){flightPhase=phase;announce(phaseText[phase]??phaseText.unavailable);}
  if(!snapshot?.sector||!tiles[snapshot.sector])return;
  const first=!shipKnown,crossed=shipSector!==snapshot.sector;
  shipKnown=true;shipSector=snapshot.sector;destination=snapshot.destination??null;planPoint=snapshot.next??null;
  ship.x=snapshot.x;ship.y=snapshot.y;ship.speed=snapshot.speed;
  if(first||snap||crossed)ship.aim=snapshot.heading;else updateAngle(snapshot.heading,dt);
  if(first&&!bifrostSelected&&snapshot.sector!==tileId)enterTile(snapshot.sector);
  if(pendingPegasusLocate&&canLocate()){pendingPegasusLocate=false;pick('home',true,true);}
 }
 function useBifrost(snapshot){
  const current=snapshot?.id==='bifrost'&&Object.hasOwn(tiles,snapshot.sector)?snapshot:null;
  const prior=bifrostSnapshot;
  bifrostSnapshot=current;
  const phase=current?.phase??(snapshot?.phase==='connecting'?'connecting':'unavailable');
  const text={
   connecting:'Waiting for Bifrost’s signal.',
   unavailable:'Bifrost’s live signal is unavailable.',
   stale:'Signal lost. Showing Bifrost’s last known position.',
   transit:'Bifrost is crossing to the next sector.',
   holding:'Bifrost is holding position.',
   cruising:'Bifrost is underway.'
  };
  const message=(text[phase]??text.unavailable)+(current?.destination&&phase==='cruising'?' Destination: '+current.destination+'.':'');
  if(message!==bifrostReadout||prior?.sector!==current?.sector){
   bifrostReadout=message;
   if(chosen==='bifrost')updateDetail();
  }
  if(current&&pendingBifrostLocate)pick('bifrost',true,true);
 }
 let recallInBackground=false;
 if(escortRide&&escortCall)window.addEventListener('message',event=>{
  const data=event.data;
  if(event.source!==window.parent||event.origin!==window.location.origin||
    data?.type!=='rift-resolute-recall-clock'||typeof data.background!=='boolean')return;
  recallInBackground=data.background;
  if(recallInBackground)advanceFrame(performance.now(),true);
 });
 function advance(now){
  window.requestAnimationFrame(advance);
  if(!recallInBackground)advanceFrame(now,false);
 }
 function advanceFrame(now,background){
  if(document.hidden){last=null;return;}
  const dt=last===null?0:Math.min(.18,Math.max(0,(now-last)/1000));last=now;
  const snapshot=online?.sample(now);
  syncSurvey(snapshot);
  const disabled=!helmMode&&(!snapshot?.sector||snapshot.phase==='stale');
  if(helm.disabled!==disabled)helm.disabled=disabled;
  if(helmMode){const count=Math.max(1,Math.ceil(dt/.032));for(let n=0;n<count;n++)localFlight(dt/count);}
  else useShared(snapshot,Math.min(dt,.05));
  useBifrost(bifrostOnline?.sample(now));
  if(escortTest){
   advanceEscortPatrol(dt);
   const previousSector=escort.sector,previousX=escort.x,previousY=escort.y;
   const rejoined=stepEscort(escort,escort.mode==='returning'?escortCarrier(escortDestination):null,dt);
   if(dt>0)escortThrusting=escortDetached()&&(previousSector!==escort.sector||previousX!==escort.x||previousY!==escort.y);
   if(rejoined||escortDetached()&&Date.now()-escortSavedAt>=2000)saveEscort();
   escortDisplayHeading=escortDetached()?easeEscortHeading(escortDisplayHeading,escort.heading,dt):null;
   if(escortRide&&escortDetached()){
    if(chosen!==escortId||tileId!==escort.sector)pick(escortId,true,false);
    const f=-Math.expm1(-dt*5);
    cameraX+=(escort.x-cameraX)*f;cameraY+=(escort.y-cameraY)*f;
   }
   if(escortRide&&now>=escortRidePing){
    escortRidePing=now+350;
    const phase=escort.mode==='returning'?'rendezvous':escort.mode==='independent'?'departed':escort.attachedTo===escortDestination?'arrived':'waiting';
    postEscortRide(phase,phase==='arrived'?0:escortRideEstimate());
   }
   if(rejoined&&(chosen===escortId||chosen==='home'||chosen===bifrostId))pick(escortDestination===pegasusId?'home':escortDestination,chosen===escortId,true);
   else if(chosen===escortId&&previousSector!==escort.sector)updateDetail();
   escortControls();
  }
  if(background)return;
  const supply=supplyOrder();
  if(supply?.stationId&&!supply.voyage)window.RiftMissions.ensureSupplyVoyage?.();
  advanceSupply(now,supply);
  paintSupplyAction();
  if(now>=nextRangeRefresh){
   nextRangeRefresh=now+500;
   updateFlightLink(vesselAt(chosen));updateCrossAction();paintEventAge();
   if(!details.hidden&&(find(chosen)?.resupplyFor||chosen==='home'||chosen===bifrostId))updatePortStatus();
  }
  paintTransit(snapshot);updateCarrierStrip();render();
 }
 function steer(x,y){
  if(!helmMode)return;
  travel={x:clamp(x,42,worldW-42),y:clamp(y,north+42,south-42)};
  details.hidden=true;
 }
 helm.addEventListener('click',()=>{
  if(picker||transit)return;
  const snapshot=online?.sample();
  if(!helmMode&&(!snapshot?.sector||snapshot.phase==='stale'))return;
  helmMode=!helmMode;travel=null;
  helm.setAttribute('aria-pressed',String(helmMode));
  helm.textContent=helmMode?'Release Helm':'Take Helm';
  if(helmMode){ship.speed=0;locate();announce('Helm practice. Release Helm to return to the carrier’s patrol.');}
  else{useShared(snapshot,0,true);if(!snapshot?.sector){shipKnown=false;cap.setAttribute('display','none');}}
  updateCarrierStrip();render();
 });
 function locate(){if(!canLocate())return;if(tileId!==shipSector)enterTile(shipSector);cameraX=ship.x;cameraY=ship.y;render();}

 const supplyRead=get('supply-chart-listen'),supplyReadControls=get('supply-chart-controls'),supplySkip=get('supply-chart-continue'),speech=window.speechSynthesis;
 const chapter=window.RiftStoryBook?.chapters?.supply;
 const canSpeak=!!speech&&typeof SpeechSynthesisUtterance==='function';
 let callAudio=null,callSpeech=null,closeSupplyWake=null;
 function stopSupplyCall(){
  if(callAudio){callAudio.pause();callAudio=null;}
  if(callSpeech){callSpeech=null;speech.cancel();}
  supplyBrief?.removeAttribute('data-speaking');
 }
 function speakSupply(){
  stopSupplyCall();
  const scene=supplyScene;
  const start=()=>{
   if(supplyScene!==scene)return;
   scene.voiceState='playing';scene.lastMediaMove=performance.now();
   if(supplyRead)supplyRead.hidden=true;
   if(supplySkip)supplySkip.hidden=true;
  };
  const finish=()=>{
   if(supplyScene!==scene)return;
   if(supplyRead){supplyRead.textContent='Replay briefing';supplyRead.hidden=false;}
  };
  const unavailable=()=>{
   if(supplyScene!==scene)return;
   scene.voiceState='blocked';
   if(supplyRead){supplyRead.textContent='Play Bishop’s briefing';supplyRead.hidden=false;}
   if(supplySkip)supplySkip.hidden=false;
  };
  if(!scene)return;
  scene.voiceState='loading';scene.voiceRequestedAt=performance.now();
  if(supplyRead)supplyRead.hidden=true;
  if(chapter?.chartAudio){
   const audio=new Audio(chapter.chartAudio);callAudio=audio;
   const fail=()=>{if(callAudio===audio){callAudio=null;unavailable();}};
   audio.addEventListener('playing',()=>{if(callAudio===audio)start();});
   audio.addEventListener('ended',()=>{if(callAudio===audio){scene.voiceState='finished';finish();}},{once:true});
   audio.addEventListener('error',fail,{once:true});
   try{audio.play().catch(fail);}catch{fail();}
  }else if(canSpeak&&chapter?.chart&&supplyTarget){
   const voice=new SpeechSynthesisUtterance(chapter.chart.replace('{station}',supplyTarget.name));
   callSpeech=voice;voice.lang='en';voice.rate=.96;
   voice.onstart=()=>{if(callSpeech===voice)start();};
   voice.onend=()=>{if(callSpeech===voice){callSpeech=null;scene.voiceState='finished';finish();}};
   voice.onerror=()=>{if(callSpeech===voice){callSpeech=null;unavailable();}};
   try{speech.speak(voice);}catch{callSpeech=null;unavailable();}
  }else unavailable();
 }
 function supplyPanDue(scene,now){
  if(scene.skipAudio||scene.voiceState==='finished')return true;
  const cue=chapter?.chartPanAt??8;
  if(adalineSupply())return now-scene.at>=cue*1000;
  if(scene.voiceState==='loading'){
   if(now-scene.voiceRequestedAt>=3500){if(supplyRead)supplyRead.hidden=false;if(supplySkip)supplySkip.hidden=false;}
   return false;
  }
  if(scene.voiceState!=='playing')return false;
  if(!chapter?.chartAudio)return now-scene.lastMediaMove>=cue*1000;
  const time=callAudio?.currentTime??0;
  if(time>=cue)return true;
  if(scene.mediaTime!==time){scene.mediaTime=time;scene.lastMediaMove=now;}
  if(now-scene.lastMediaMove>=3000){if(supplyRead)supplyRead.hidden=false;if(supplySkip)supplySkip.hidden=false;}
  return false;
 }
 function paintSupplyAction(){
  if(!supplyAction||supplyScene?.phase!=='ready')return;
  const inCard=!details.hidden,forMission=chosen===supplyTarget?.id;
  const host=inCard&&forMission?details:view;
  if(supplyAction.parentElement!==host)host.append(supplyAction);
  supplyAction.toggleAttribute('data-in-card',inCard&&forMission);
  supplyAction.hidden=inCard&&!forMission;
  if(sereinReplot)sereinReplot.hidden=!window.RiftMissions?.canReplotSerein?.(supplyOrder());
 }
 function advanceSupply(now,mission){
  if(!mission||mission.victoryAt){
   if(supplyScene){closeSupplyWake?.();closeSupplyWake=null;stopSupplyCall();supplyScene=null;supplyTarget=null;supplyBrief.hidden=true;supplyAction.hidden=true;}
   return;
  }
  const origin=supplyPose();
  if(!origin?.sector||!Object.hasOwn(tiles,origin.sector))return;
  if(!supplyScene&&hasFitted){
   const ports=data.filter(w=>w.resupplyFor);
   supplyTarget=mission.stationId?ports.find(w=>w.id===mission.stationId):
    !adalineSupply()?ports.find(w=>w.id==='serein-resupply'):
    ports.sort((a,b)=>Math.hypot(a.x-origin.x-tiles[origin.sector].col*worldW,a.y-origin.y)-Math.hypot(b.x-origin.x-tiles[origin.sector].col*worldW,b.y-origin.y))[0];
   if(!supplyTarget)return;
   details.hidden=true;
   supplyScene={phase:'carrier',at:now};
  }
  if(!supplyScene)return;
  const scene=supplyScene;
  if(scene.phase==='carrier'||scene.phase==='call'){
   if(tileId!==origin.sector)enterTile(origin.sector);
   cameraX=origin.x;cameraY=origin.y;
   if(scene.phase==='carrier'&&now-scene.at>=1200){
    scene.phase='call';scene.at=now;
    supplyBrief.removeAttribute('data-fade');supplyBrief.inert=false;supplyBrief.hidden=false;
    const bishop=!adalineSupply();
    supplyBrief.toggleAttribute('data-bishop',bishop);
    if(supplyRead){supplyReadControls.append(supplyRead);supplyReadControls.append(supplySkip);supplyRead.hidden=true;supplySkip.hidden=true;}
    if(supplyChartText){
     supplyChartText.hidden=false;
     supplyChartText.textContent=bishop?'Bishop: Plot a course for '+supplyTarget.name+'. Once Pegasus arrives, take the Civ-Freighter in for metal and He-3.':
      'Admiral Adaline: Set course for '+supplyTarget.name+'. Once Bifrost is on station, take the freighter in and bring our supplies home.';
    }
    if(bishop){
     const proceed=()=>{if(supplyScene===scene){scene.skipAudio=true;stopSupplyCall();}};
     closeSupplyWake=window.RiftStoryWake?.({
      title:'Briefing from Admiral Bishop',detail:'Tap once to start the Galaxy Map briefing.',
      wake:()=>{if(supplyScene===scene)speakSupply();},skip:proceed
     });
     if(!closeSupplyWake){scene.voiceState='blocked';supplyRead.hidden=false;supplySkip.hidden=false;}
    }
   }else if(scene.phase==='call'&&supplyPanDue(scene,now)){
    const x=cameraX,y=cameraY;
    scene.phase='pan';scene.at=now;
    supplyBrief.setAttribute('data-fade','');supplyBrief.inert=true;
    if(tileId!=='reach'){enterTile('reach');scene.x=worldW;scene.y=y;}
    else{scene.x=x;scene.y=y;}
   }
  }
  if(scene.phase==='pan'){
   const t=motion?.matches?1:clamp((now-scene.at)/2300,0,1),ease=t*t*(3-2*t);
   if(tileId!=='reach')enterTile('reach');
   cameraX=interpolate(scene.x,supplyTarget.x,ease);
   cameraY=interpolate(scene.y,supplyTarget.y,ease);
   if(t===1){
    scene.phase='ready';supplyBrief.hidden=true;
    if(supplyRead&&!adalineSupply()){supplyGo.after(supplyRead);supplyRead.textContent='Replay briefing';supplyRead.hidden=false;}
    pick(supplyTarget.id);paintSupplyAction();
   }
  }
 }
 supplyRead?.addEventListener('click',()=>{if(supplyScene&&supplyOrder())speakSupply();});
 supplySkip?.addEventListener('click',()=>{
  if(supplyScene?.phase!=='call')return;
  supplyScene.skipAudio=true;stopSupplyCall();supplySkip.hidden=true;
 });
 window.addEventListener('pagehide',()=>{if(supplyStory){closeSupplyWake?.();closeSupplyWake=null;stopSupplyCall();}});
 window.addEventListener('pageshow',event=>{
  if(!event.persisted||supplyScene?.phase!=='call'||adalineSupply())return;
  supplyScene.voiceState='blocked';
  if(supplyRead)supplyRead.hidden=false;
  if(supplySkip)supplySkip.hidden=false;
 });
 sereinReplot?.addEventListener('click',event=>{
  if(!event.isTrusted||supplyScene?.phase!=='ready')return;
  const mission=supplyOrder(),origin=supplyPose(),api=window.RiftMissions;
  if(!mission||!origin||!api?.replotSupplySerein?.(api.generation(),mission.acceptedAt,origin)){
   if(supplyError)supplyError.hidden=false;return;
  }
  stopSupplyCall();
  supplyScene=null;supplyAction.hidden=true;
 });
 supplyGo?.addEventListener('click',()=>{
  const mission=supplyOrder(),target=supplyTarget;
  const origin=supplyPose();
  if(!mission||mission.victoryAt||!target||supplyScene?.phase!=='ready'||!origin?.sector)return;
  if(supplyError)supplyError.hidden=true;
  const dx=target.x-origin.x-tiles[origin.sector].col*worldW,dy=target.y-origin.y;
  const edge=!adalineSupply()&&target.id==='serein-resupply'?'north':Math.abs(dx)>=Math.abs(dy)?(dx>=0?'east':'west'):(dy>=0?'south':'north');
  if(!window.RiftMissions.plotSupply(window.RiftMissions.generation(),target.id,edge,origin)){
   if(supplyError)supplyError.hidden=false;return;
  }
  window.location.assign('./index.html?hangar=carrier&vessel='+(adalineSupply()?'bifrost':'rift-carrier'));
 });
 for(const button of viewButtons)button.addEventListener('click',()=>chooseFixedView(button.dataset.galaxyView));
 center.addEventListener('click',locate);bifrostButton?.addEventListener('click',()=>pick(picker?pickerTarget:quickCapital,true,true));
 if(capitalNext&&!picker&&!transit){
  capitalNext.hidden=false;
  capitalNext.addEventListener('click',()=>{
   quickCapital=capitalCycle[(capitalCycle.indexOf(quickCapital)+1)%capitalCycle.length];
   syncCapitalShortcut();
  });
 }
 updatePickerLabel();
 const finderMenu=get('galaxy-location-finder'),finderToggle=get('galaxy-finder-toggle');
 const closeFinder=()=>{
  if(!finderMenu?.open)return;
  finderMenu.open=false;finderToggle?.focus({preventScroll:true});
 };
 finder.addEventListener('change',()=>{
  const id=finder.value;if(!id)return;
  finder.value='';pick(id,true,true);closeFinder();
 });
 finderMenu?.addEventListener('keydown',e=>{if(e.key==='Escape'&&finderMenu.open){e.preventDefault();closeFinder();}});
 const clearDetails=()=>{details.hidden=true;chart.focus({preventScroll:true});};
 closeDetail.addEventListener('click',clearDetails);
 details.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();clearDetails();}});
 chart.addEventListener('keydown',e=>{
  if(transit||e.target!==chart||e.altKey||e.ctrlKey||e.metaKey)return;
  const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(moves[e.key]){const [x,y]=moves[e.key];cameraX+=86*x/worldToScreen();cameraY+=86*y/worldToScreen();render();e.preventDefault();}
  else if(e.key==='Home'){locate();e.preventDefault();}
  else if(e.key==='Enter'&&helmMode){steer(cameraX,cameraY);e.preventDefault();}
 });
 function offset(x,y){
  const rect=view.getBoundingClientRect();
  return {x:x-rect.left-width/2,y:y-rect.top-height/2};
 }
 function rebase(moved=false){
  const [a]=pointers.values();if(!a){gesture=null;return;}
  gesture={type:'drag',x:a.x,y:a.y,cameraX,cameraY,moved};
 }
 chart.addEventListener('pointerdown',e=>{
  if(transit||escortRide||viewMode==='galaxy'||e.button!==0)return;
  if(pointers.size){if(gesture)gesture.moved=true;return;}
  const id=e.target?.closest?.('[data-location]')?.getAttribute('data-location');
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,id});
  try{chart.setPointerCapture(e.pointerId);}catch{}
  rebase();
 });
 const move=e=>{
  const finger=pointers.get(e.pointerId);if(!finger||!gesture||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
  finger.x=e.clientX;finger.y=e.clientY;
  const x=finger.x-gesture.x,y=finger.y-gesture.y;
  if(!gesture.moved&&Math.hypot(x,y)<6)return;
  gesture.moved=true;view.classList.add('dragging');
  cameraX=gesture.cameraX-x/worldToScreen();cameraY=gesture.cameraY-y/worldToScreen();
  render();
 };
 const release=e=>{
  const finger=pointers.get(e.pointerId);if(!finger)return;
  if(e.type==='pointerup')move(e);
  const previous=gesture;pointers.delete(e.pointerId);rebase(true);
  if(pointers.size)return;
  view.classList.remove('dragging');
  if(e.type!=='pointerup'||previous?.type!=='drag'||previous.moved)return;
  if(finger.id)pick(finger.id,false,true);
  else if(helmMode){const point=offset(finger.x,finger.y);steer(cameraX+point.x/worldToScreen(),cameraY+point.y/worldToScreen());}
 };
 // Capture normally keeps all events on the chart; window also catches a
 // release if touch capture is interrupted by the browser or device.
 for(const [event,fn] of [['pointermove',move],['pointerup',release],['pointercancel',release]])window.addEventListener(event,fn);
 chart.addEventListener('lostpointercapture',release);
 window.addEventListener('blur',()=>{pointers.clear();rebase();view.classList.remove('dragging');});
 if(window.ResizeObserver){const observer=new window.ResizeObserver(fit);observer.observe(view);}
 else window.addEventListener('resize',fit);
 function refreshCaptainAlert(){
  if(!captainAlert)return;
  const fresh=[...(window.RiftMissions?.getNewBriefings?.()??[])];
  const rendezvous=window.RiftRendezvous;
  if(rendezvous&&rendezvous.generation()!==undefined&&!rendezvous.get())
   fresh.push({id:'rendezvous',title:'Wing Rendezvous'});
  captainAlert.hidden=fresh.length===0;
  if(fresh.length){
   const names=fresh.map(item=>item.title).join(', ');
   captainAlert.setAttribute('title','Available briefings: '+names);
   captainAlert.setAttribute('aria-label','Admiral Bishop: new mission available. '+names+'. Go to the Bridge.');
  }else{
   captainAlert.removeAttribute('title');captainAlert.removeAttribute('aria-label');
  }
 }
 for(const event of ['pageshow','storage','rift:walletchange'])window.addEventListener(event,refreshCaptainAlert);
 refreshCaptainAlert();
 motion?.addEventListener?.('change',render);
 fit();enterTile('reach');useShared(online?.sample(),0);useBifrost(bifrostOnline?.sample());updateCarrierStrip();render();refreshParking();window.requestAnimationFrame(advance);
 for(const id of vessels.keys()){paintIdentity(id);loadIdentity(id).then(updatePickerLabel).catch(()=>{});}
})();
