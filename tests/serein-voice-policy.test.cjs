const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('Serein mission has no browser generated voice fallback',()=>{
 for(const file of ['game.js','galaxy-map.js','bishop-supply-wait-call.js'])a.doesNotMatch(read(file),/speechSynthesis|SpeechSynthesisUtterance/);
});
test('muted, blocked, paused or finished recordings leave captions visible',()=>{
 const src=read('game.js'),start=src.indexOf('const isAudibleRecording='),end=src.indexOf('const landingRequestClips=',start);
 a.ok(start>=0&&end>start);
 const c=vm.createContext({soundOn:true,document:{hidden:false}});
 vm.runInContext(src.slice(start,end)+'globalThis.audible=isAudibleRecording;',c);
 a.equal(c.audible(null),false);a.equal(c.audible({paused:false,ended:false,readyState:4,currentTime:0}),false);
 a.equal(c.audible({paused:false,ended:false,readyState:4,currentTime:1}),true);
 a.equal(c.audible({paused:false,ended:false,context:{state:'suspended'}}),false);
 a.equal(c.audible({paused:false,ended:false,context:{state:'running'}}),true);
 c.soundOn=false;a.equal(c.audible({paused:false,ended:false}),false);
});
