'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const html=read('index.html');
const menu=html.slice(html.indexOf('<section id="main-menu"'),html.indexOf('<div id="arena-screen"'));
const entry=name=>menu.match(new RegExp('data-menu-panel="'+name+'"[^>]*>([\\s\\S]*?)</(?:nav|section)>'))?.[1];
test('one viewport and only the intended three main destinations',()=>{
 assert.match(html,/height:100dvh;max-height:none/);
 assert.match(html,/body:has\(#main-menu\.menu-v2:not\(\[hidden\]\)\)\{overflow:hidden/);
 for(const option of ['arcade','story','options'])assert.match(entry('root'),new RegExp('data-menu-open="'+option+'"'));
 assert.equal([...entry('root').matchAll(/<button /g)].length,3);
 assert.match(entry('root'),/id="main-menu-carrier" hidden>Continue/);
 assert.match(menu,/class="menu-top"><button[^>]+>Account/);
 assert.match(entry('account'),/>Login<\/a>.*>Create<\/a>/);
 assert.match(entry('arcade'),/data-rift="arcade">The Silent Wing/);
 assert.match(entry('arcade'),/id="hangar-red-grin-simulator"[^>]*>Red Grin/);
 assert.equal([...entry('story').matchAll(/<a /g)].length,1);
 assert.match(entry('options'),/>Game Assets<\/button>.*>Concept &amp; Test<\/button>/);
 assert.match(entry('assets'),/href=".\/audio-room.html">Audio Room/);
 assert.match(entry('concept'),/href=".\/director-mode.html">Director Mode/);
});
test('saved pilot swaps Story for Continue without writing storage',()=>{
 let value=null;
 const handlers={};
 const node=()=>({hidden:false,setAttribute(){},addEventListener(){}});
 const ids={};
 const panel=document=>({dataset:{menuPanel:document},hidden:document!=='root'});
 const panels=['root','story','account','options','arcade'].map(panel);
 const screen={...node(),dataset:{},querySelector:()=>node(),querySelectorAll:()=>panels};
 ids['main-menu']=screen;
 const document={getElementById:id=>ids[id]??=node(),addEventListener(){}};
 const ctx={document,location:{search:''},localStorage:{getItem:()=>value,setItem:()=>assert.fail('menu must not alter saves')},MutationObserver:class{observe(){}},
 window:{addEventListener(name,handler){handlers[name]=handler}}};
 vm.runInNewContext(menu.match(/<script>([\s\S]*?)<\/script>/)[1],ctx);
 assert(ids['main-menu-carrier'].hidden);
 assert(!ids['menu-story'].hidden);
 assert.equal(ids['menu-login'].href,'./pilot-transfer.html');
 value=JSON.stringify({version:2,callsign:'Mock Pilot',salt:'a'.repeat(32),verifier:'b'.repeat(64),iterations:310000});
 handlers.storage({key:'rift-runner.pilot-profile.v1'});
 assert(!ids['main-menu-carrier'].hidden);
 assert(ids['menu-story'].hidden);
 assert.equal(ids['menu-login'].href,'./pilot-profile.html');
 value=JSON.stringify({version:2,callsign:'Invalid'});
 handlers.pageshow();
 assert(ids['main-menu-carrier'].hidden);
});
test('music and art are registered, and menu music loops independently of gameplay audio',()=>{
 const bundle=JSON.parse(read('server/live-release-manifest.json'));
 assert.equal(bundle.files['/rift-main-menu.webp'].type,'image/webp');
 assert.equal(bundle.files['/rift-main-menu.m4a'].type,'audio/mp4');
 assert.match(read('audio-room-catalog.js'),/"id": "AUD-140", "file": "rift-main-menu.m4a"/);
 assert.match(menu,/source\.loop=true/);
 assert.match(menu,/gain\.gain\.setTargetAtTime\(0/);
 assert.match(menu,/if\(screen\.hidden\)\{wasHidden=true;fade\(\)/);
 assert.match(menu,/rift-runner\.sound\.v1/);
});
test('Arcade, Story and Options pan right, nested Options retains the view, and Back resets it',()=>{
 const nodes={},listeners={};
 const panelNames=['root','story','options','assets','concept','account','arcade'];
 const panels=panelNames.map(name=>({dataset:{menuPanel:name},querySelector:()=>null}));
 const node=()=>({hidden:false,setAttribute(){},addEventListener(){}});
 const screen={...node(),dataset:{},querySelector:()=>node(),querySelectorAll:()=>panels,
  addEventListener(name,fn,capture){listeners[name+(capture?':capture':'')]=fn;}};
 nodes['main-menu']=screen;
 let next=null,delay=null;
 const location={search:'',origin:'https://game.test',assign(href){next=href;}};
 const window={addEventListener(){},matchMedia:()=>({matches:false})};
 const ctx={document:{getElementById:id=>nodes[id]??=node(),addEventListener(){}},
  location,window,localStorage:{getItem:()=>null},MutationObserver:class{observe(){}},
  setTimeout(fn,ms){delay=ms;fn();}};
 vm.runInNewContext(menu.match(/<script>([\s\S]*?)<\/script>/)[1],ctx);
 const click=name=>listeners.click({target:{closest:()=>({dataset:{menuOpen:name}})}});
 assert.equal(screen.dataset.menuCamera,'home');
 for(const name of ['arcade','story','options','assets','concept']){
  click(name);assert.equal(screen.dataset.menuCamera,'pegasus');
  assert.equal(panels.find(p=>!p.hidden).dataset.menuPanel,name);
 }
 click('root');assert.equal(screen.dataset.menuCamera,'home');
 click('account');assert.equal(screen.dataset.menuCamera,'home');
 click('root');
 const carrier=nodes['main-menu-carrier'];
 Object.assign(carrier,{origin:location.origin,href:'https://game.test/carrier.html'});
 let prevented=false;
 listeners['click:capture']({isTrusted:true,ctrlKey:true,target:{closest:()=>carrier},preventDefault(){prevented=true;}});
 assert.equal(prevented,false);
 listeners['click:capture']({isTrusted:true,target:{closest:()=>carrier},preventDefault(){prevented=true;}});
 assert.equal(prevented,true);assert.equal(delay,570);
 assert.equal(next,carrier.href);assert.equal(screen.dataset.menuCamera,'pegasus');
});
