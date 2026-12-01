'use strict';
const missionPanel=document.querySelector('[data-collection-id]');
const collection=window.SereinAssets.collections[missionPanel.dataset.collectionId];
const {props,variants:forkViews,art,generated:[landingGear]}=collection;
function show(parent,p){const fork=p.id==='forklift',node=document.createElement(fork?'button':'article'),im=new Image(),h=document.createElement('strong'),id=document.createElement('code'),kind=document.createElement('small'),variant=document.createElement('code');let i=2;if(fork)node.type='button';
 const update=()=>{const v=fork?forkViews[i]:p;im.src=v.path;im.alt=v.name;h.textContent=p.name;id.textContent=p.assetId;kind.textContent=p.behavior??'';variant.textContent=fork?v.assetId:'';node.dataset.assetId=p.assetId;};
 node.append(im,h,id,kind,variant);parent.append(node);update();if(fork)node.onclick=()=>{i=(i+1)%forkViews.length;update();};}
props.forEach(p=>show(document.querySelector('#props'),p));art.forEach(p=>show(document.querySelector('#art'),p));
const freighter=props.find(p=>p.assetId===landingGear.fromAssetId),source=new Image();
source.src=freighter.path;
source.decode().then(()=>{
 const f=window.SereinAssets.makeFreighterLayers(source);if(!f)return;
 const c=document.createElement('canvas');c.width=355;c.height=76;
 const ctx=c.getContext('2d');
 f.gear.forEach(({sprite,x})=>ctx.drawImage(sprite,x-87,11));
 show(document.querySelector('#art'),{...landingGear,path:c.toDataURL()});
}).catch(()=>{});
document.querySelector('#play').addEventListener('toggle',e=>{const c=document.querySelector('#floor');if(e.target.open&&!c.firstChild){const f=document.createElement('iframe');f.title='Shared Serein Dock Test';f.src='./serein-dock-concept.html?storage=1';c.append(f);}});
// The old page URL still opens the cargo assets; the hash is a shareable direct tab link.
const assetTabs=[...document.querySelectorAll('[role="tab"]')];
function selectAssetTab(tab,{focus=false,updateUrl=true}={}){
 if(!tab)return;
 for(const entry of assetTabs){
  const selected=entry===tab;
  entry.setAttribute('aria-selected',String(selected));entry.tabIndex=selected?0:-1;
  document.getElementById(entry.getAttribute('aria-controls')).hidden=!selected;
 }
 if(updateUrl){const next='#'+tab.getAttribute('aria-controls');if(location.hash!==next)history.replaceState(null,'',next);}
 if(focus)tab.focus();
}
for(const tab of assetTabs){
 tab.addEventListener('click',()=>selectAssetTab(tab));
 tab.addEventListener('keydown',event=>{
  const i=assetTabs.indexOf(tab),n=assetTabs.length;
  const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[event.key];
  if(typeof next==='number'){event.preventDefault();selectAssetTab(assetTabs[next],{focus:true});}
 });
}
function syncAssetTabHash(){selectAssetTab(assetTabs.find(tab=>'#'+tab.getAttribute('aria-controls')===location.hash)??document.getElementById('tab-mission'),{updateUrl:false});}
document.getElementById('open-mission').addEventListener('click',event=>{event.preventDefault();selectAssetTab(document.getElementById('tab-mission'),{focus:true});});
window.addEventListener('hashchange',syncAssetTabHash);syncAssetTabHash();

const arcadeRepair=window.RiftShipModuleCatalogue?.arcadeRepairPod,arcadeProps=document.getElementById('arcade-props');
if(arcadeRepair&&arcadeProps)show(arcadeProps,arcadeRepair);
