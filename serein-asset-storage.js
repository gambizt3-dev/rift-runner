'use strict';const {props,forkViews,art}=window.SereinAssets;
function show(parent,p){const fork=p.id==='forklift',node=document.createElement(fork?'button':'article'),im=new Image(),h=document.createElement('strong'),id=document.createElement('code'),kind=document.createElement('small'),variant=document.createElement('code');let i=2;if(fork)node.type='button';
 const update=()=>{const v=fork?forkViews[i]:p;im.src=v.path;im.alt=v.name;h.textContent=p.name;id.textContent=p.assetId;kind.textContent=p.behavior??'';variant.textContent=fork?v.assetId:'';node.dataset.assetId=p.assetId;};
 node.append(im,h,id,kind,variant);parent.append(node);update();if(fork)node.onclick=()=>{i=(i+1)%forkViews.length;update();};}
props.forEach(p=>show(document.querySelector('#props'),p));art.forEach(p=>show(document.querySelector('#art'),p));
const freighter=props.find(p=>p.id==='freighter'),source=new Image();
source.src=freighter.path;
source.decode().then(()=>{
 const f=window.SereinAssets.makeFreighterLayers(source);if(!f)return;
 const c=document.createElement('canvas');c.width=355;c.height=76;
 const ctx=c.getContext('2d');
 f.gear.forEach(({sprite,x})=>ctx.drawImage(sprite,x-87,11));
 show(document.querySelector('#art'),{assetId:'serein.freighter.landing-gear',name:'Civ-Freighter · Landing gear',path:c.toDataURL(),behavior:'Separate retractable sprite layer'});
}).catch(()=>{});
document.querySelector('#play').addEventListener('toggle',e=>{const c=document.querySelector('#floor');if(e.target.open&&!c.firstChild){const f=document.createElement('iframe');f.title='Shared Serein Dock Test';f.src='./serein-dock-concept.html?storage=1';c.append(f);}});