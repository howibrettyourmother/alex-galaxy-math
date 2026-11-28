/*KFX-BEGIN*/
/* kfx.js v1 - recorded sound effects for the Wilson kids' games.
   One AAC sprite (audio/fx/fx.m4a + fx.json) of CC0 recordings (Kenney, OpenGameArt, Freesound CC0; see CREDITS-AUDIO.md).
   KFX.init({ctx:()=>AudioContext, out:()=>node, base:'audio/fx/', v:'ver', muted:()=>bool, duck:(depth,ms)=>{}})
   KFX.play('coin',{vol,rate})   KFX.bind(SFX,{gameName:'bankName'|['bankName',{opts}]|fn(args)->spec},{ok:fn})
   Keeps polyphony low (global + per-sound caps), gaps repeated triggers, varies pitch a little and never repeats the same take twice. */
(function(W){'use strict';
var K=W.KFX={stats:{play:0,drop:0,steal:0,decoded:0,err:0},ready:false};
var cfg={max:6},C=null,bus=null,ab=null,buf=null,idx=null,idxP=null,fetching=false,decoding=false,live=[],tlast={},lastI={},unlockedOnce=false;
var TONAL={chime:1,bell:1,star:1,correct:1,sparkle:1,magic:1,gem:1,coin:1,coins:1,pickup:1,power:1,shield:1,drip:1};
var JING={win:1,fanfare:1,levelup:1,sting:1,sad:1,fail:1,cheer:1,wow:1,airhorn:1,boom:1,roar:1,firework:1,rumble:1,stomp:1};
function prof(n){
  if(JING[n])return{gap:350,conc:1,jit:n==='boom'||n==='roar'||n==='stomp'?0.04:0,duck:n==='boom'||n==='stomp'||n==='rumble'?0.55:0.45,pri:3};
  if(TONAL[n])return{gap:70,conc:n==='coin'?3:2,jit:0.025,pri:2};
  if(n==='click'||n==='tap'||n==='tick'||n==='back'||n==='toggle'||n==='swipe'||n==='pop'||n==='squeak'||n==='pat'||n==='rustle')return{gap:55,conc:2,jit:0.06,pri:1};
  return{gap:80,conc:2,jit:0.05,pri:2};
}
function getC(){var c=null;try{c=cfg.ctx&&cfg.ctx()}catch(e){}if(c!==C){C=c;bus=null}return C}
function mkBus(){
  if(bus||!C)return bus;
  try{
    bus=C.createGain();bus.gain.value=cfg.gain==null?0.9:cfg.gain;
    var comp=C.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=8;comp.ratio.value=6;comp.attack.value=0.003;comp.release.value=0.14;
    bus.connect(comp);var o=typeof cfg.out==='function'?cfg.out():cfg.out;comp.connect(o||C.destination);
  }catch(e){bus=null}
  return bus;
}
function fetchSprite(){
  if(fetching||!cfg.base)return;fetching=true;var q=cfg.v?('?v='+cfg.v):'';
  try{
    fetch(cfg.base+'fx.json'+q).then(function(r){return r.json()}).then(function(j){idx=j}).catch(function(){K.stats.err++});
    fetch(cfg.base+'fx.m4a'+q).then(function(r){return r.arrayBuffer()}).then(function(a){ab=a;K.warm()}).catch(function(){K.stats.err++});
  }catch(e){K.stats.err++}
}
K.warm=function(){
  getC();if(!C||buf||decoding||!ab)return;decoding=true;
  var done=function(b){decoding=false;if(b){buf=b;K.ready=true;K.stats.decoded=1}else K.stats.err++};
  try{var p=C.decodeAudioData(ab.slice(0),done,function(){done(null)});if(p&&p.catch)p.catch(function(){})}catch(e){decoding=false}
};
K.init=function(o){
  for(var k in o)cfg[k]=o[k];
  fetchSprite();
  if(!unlockedOnce){unlockedOnce=true;
    ['pointerdown','touchend','click','keydown'].forEach(function(ev){W.addEventListener(ev,K.kick,{capture:true,passive:true})});
    document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(K.kick,60)});
    W.addEventListener('pageshow',function(){setTimeout(K.kick,60)});
  }
};
/* gesture/visibility: make sure the context is running and the sprite is decoded (iOS needs resume() inside a tap) */
K.kick=function(){getC();if(!C)return;try{if(C.state!=='running'&&!document.hidden){var p=C.resume();p&&p.catch&&p.catch(function(){})}}catch(e){}K.warm()};
function pick(n,len){
  if(len<2)return 0;var i,t=0;do{i=(Math.random()*len)|0}while(i===lastI[n]&&++t<6);lastI[n]=i;return i}
K.play=function(name,o){
  o=o||{};getC();
  if(!C||C.state!=='running'||document.hidden)return false;
  if(cfg.muted&&cfg.muted())return false;
  if(!buf||!idx){K.warm();return false}
  var v=idx[name];if(!v||!v.length){K.stats.miss=(K.stats.miss||0)+1;return false}
  mkBus();if(!bus)return false;
  var P=prof(name),t=C.currentTime;
  if(t-(tlast[name]||-9)<P.gap/1000){K.stats.drop++;return false}
  live=live.filter(function(x){return x.end>t});
  var same=live.filter(function(x){return x.name===name});
  if(same.length>=P.conc)steal(same[0],t);
  if(live.length>=(cfg.max||6)){var lo=live[0];for(var i=1;i<live.length;i++)if(live[i].pri<lo.pri||(live[i].pri===lo.pri&&live[i].t0<lo.t0))lo=live[i];
    if(lo.pri>P.pri){K.stats.drop++;return false}steal(lo,t)}
  var seg=v[pick(name,v.length)],rate=(o.rate||1)*(1+(Math.random()*2-1)*(o.jit==null?P.jit:o.jit));
  var s=C.createBufferSource(),g=C.createGain();s.buffer=buf;s.playbackRate.value=rate;
  g.gain.value=(o.vol==null?1:o.vol);s.connect(g);g.connect(bus);
  try{s.start(t,seg[0],seg[1])}catch(e){return false}
  var rec={name:name,s:s,g:g,t0:t,end:t+seg[1]/rate+0.03,pri:P.pri};live.push(rec);
  s.onended=function(){try{g.disconnect()}catch(e){}};
  tlast[name]=t;K.stats.play++;
  if(P.duck&&cfg.duck&&!o.noduck){try{cfg.duck(P.duck,seg[1]/rate*1000)}catch(e){}}
  return true;
};
function steal(x,t){try{x.g.gain.cancelScheduledValues(t);x.g.gain.setTargetAtTime(0,t,0.008);x.s.stop(t+0.05)}catch(e){}x.end=t;K.stats.steal++}
/* bind(SFX, MAP, {ok}) - replace the game's synth effects with recordings; unmapped names keep their old behavior */
K.bind=function(SFX,MAP,opt){
  opt=opt||{};var bound=[];
  Object.keys(MAP).forEach(function(k){
    if(!(k in SFX))return;var m=MAP[k];
    SFX[k]=function(){
      try{
        if(opt.ok&&!opt.ok())return;
        var spec=typeof m==='function'?m.apply(null,arguments):m;if(!spec)return;
        if(typeof spec==='string')K.play(spec);
        else if(spec instanceof Array)K.play(spec[0],spec[1]);
        else if(spec.n)K.play(spec.n,spec);
      }catch(e){}
    };bound.push(k);
  });
  K.bound=(K.bound||[]).concat(bound);return bound;
};
})(window);

/*KFX-END*/
'use strict';
(function(){
var $=function(i){return document.getElementById(i)};
var KEY='alexGalaxyMath.v1';
function fresh(){return{L:3,maxL:3,at:0,streak:0,best:0,total:0,correct:0,blasts:0,back:0,tp:{},recent:[],log:[],badges:[],sessions:[],blitzBest:0,deepBest:0,start:3}}
var S;try{S=JSON.parse(localStorage.getItem(KEY))||fresh()}catch(e){S=fresh()}
var F=fresh();for(var k in F)if(S[k]===undefined)S[k]=F[k];
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
// ---------- audio: WebAudio buffers, per-sound cooldown, max 3 voices, same sound cuts itself ----------
// mute (remembered on this iPad) silences sounds, spoken questions and music; pause freezes Blitz and silences everything
var muted=(function(){try{return localStorage.getItem('agm_muted')==='1'}catch(e){return false}})(),paused=false;window.__agmMuted=muted;
var AC=null,BUF={},VO=[],LAST={},CD={tap:70,zap:110,boom:220,miss:400,levelup:800,firework:140,ding:300};
function OUT(){if(!AC)return null;if(!AC._out){try{var lim=AC.createDynamicsCompressor();lim.threshold.value=-2;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.12;lim.connect(AC.destination);AC._out=lim}catch(e){AC._out=AC.destination}}return AC._out}
function initAudio(){if(AC)return;var C=window.AudioContext||window.webkitAudioContext;if(!C)return;AC=new C();try{KFX.init({ctx:function(){return AC},out:function(){return OUT()},muted:function(){return muted||paused},base:'audio/fx/',v:'20261128audio',gain:1.0,duck:function(d,ms){try{if(window.BGM&&BGM.duck)BGM.duck(d,ms)}catch(e){}}})}catch(e){}try{AC.addEventListener('statechange',function(){if(AC.state==='interrupted')setTimeout(wake,300)})}catch(e){}
 Object.keys(CD).forEach(function(n){var x=new XMLHttpRequest();x.open('GET','sfx/'+n+'.mp3');x.responseType='arraybuffer';x.onload=function(){try{AC.decodeAudioData(x.response,function(b){BUF[n]=b},function(){})}catch(e){}};x.send()})}
function unlock(){initAudio();if(AC&&AC.state!=='running'&&AC.state!=='closed'){try{var p=AC.resume();if(p&&p.catch)p.catch(function(){})}catch(e){}}}
// iOS: touchend/click also count as a user gesture; resume after an 'interrupted' state (call, Siri, background) on any touch or when the page comes back
['touchstart','touchend','pointerdown','click','keydown'].forEach(function(e){document.addEventListener(e,unlock,{passive:true,capture:true})});
function wake(){if(AC&&!document.hidden&&AC.state!=='running'&&AC.state!=='closed'){try{var p=AC.resume();if(p&&p.catch)p.catch(function(){})}catch(e){}}}
addEventListener('pageshow',wake);addEventListener('focus',wake);document.addEventListener('visibilitychange',function(){if(!document.hidden)wake()});
function sfx(n,vol){if(!AC||!BUF[n]||muted||paused)return;var now=performance.now();if(LAST[n]&&now-LAST[n]<CD[n])return;LAST[n]=now;
 VO=VO.filter(function(v){if(v.n===n){try{v.s.stop()}catch(e){}return false}return v.end>AC.currentTime});
 while(VO.length>=3){var o=VO.shift();try{o.s.stop()}catch(e){}}
 var s=AC.createBufferSource(),g=AC.createGain();g.gain.value=vol||0.8;s.buffer=BUF[n];s.connect(g);g.connect(OUT());s.start();VO.push({n:n,s:s,end:AC.currentTime+BUF[n].duration})}
// glow-up synth layers (WebAudio, no files)
function syn(kind,i){if(!AC||muted||paused||AC.state==='closed')return;try{
 if(kind==='pop')KFX.play('pop',{vol:.8});else if(kind==='boing')KFX.play('boing',{vol:.8});
 else if(kind==='star')KFX.play('star',{rate:[1,1.12,1.26,1.5][Math.min(3,i||0)],jit:0});
 else if(kind==='chime')KFX.play('chime');else if(kind==='whoosh')KFX.play('whoosh',{vol:.7})}catch(e){}}
// ---------- spoken questions: ElevenLabs clips (audio/voice/{kid}/*.mp3) chained in order ----------
var VB={},vGen=0,vSrc=[];
function voiceKid(){try{if(window.KVX&&KVX.kid)return KVX.kid;var q=new URLSearchParams(location.search),k=q.get('kid')||q.get('mode');if(!k){try{k=localStorage.kidsHub}catch(e){}}if(k==='zoe')return'zoe'}catch(e){}return'alex'}
function vLoad(k){var id=voiceKid()+'/'+k;if(VB[id])return VB[id];VB[id]=new Promise(function(res){if(!AC)return res(null);var x=new XMLHttpRequest();x.open('GET','audio/voice/'+id+'.mp3?v=20261120el2');x.responseType='arraybuffer';
 x.onload=function(){try{AC.decodeAudioData(x.response,res,function(){res(null)})}catch(e){res(null)}};x.onerror=function(){res(null)};x.send()}).then(function(b){if(!b)delete VB[id];return b});return VB[id]}
var vEnd=0;window.__vSpk=function(){return !!AC&&AC.currentTime<vEnd};  // music ducks while a question is spoken (bgm poll)
function hush(){vGen++;vEnd=0;vSrc.forEach(function(s){try{s.stop()}catch(e){}});vSrc=[]}
function speakQ(q){if(!AC||!window.QV||muted)return;hush();var g=vGen,ks=QV.parts(q);Promise.all(ks.map(vLoad)).then(function(bs){if(g!==vGen)return;var t=AC.currentTime+.05;
 bs.forEach(function(b){if(!b)return;var s=AC.createBufferSource(),gn=AC.createGain();gn.gain.value=1;s.buffer=b;s.connect(gn);gn.connect(AC.destination);s.start(t);vSrc.push(s);t+=b.duration+.06});vEnd=t})}
// ---------- helpers ----------
function lvl(){return Math.floor(S.L)}
function rank(l){var r=RANKS[0][1];RANKS.forEach(function(x){if(l>=x[0])r=x[1]});return r}
function destIdx(l){var i=0;DEST.forEach(function(d,j){if(l>=d.lv)i=j});return i}
var PA={moon:'pl_moon',mars:'pl_mars',jupiter:'pl_jupiter',saturn:'pl_saturn',io:'pl_io',europa:'pl_europa',pluto:'pl_pluto',dino:'pl_dino',lava:'pl_lava',tankworld:'pl_tank',volcanoX:'pl_volcanox',kuiper:'pl_kuiper'},SA={sun:'st_sun',proxima:'st_proxima',betelgeuse:'st_betelgeuse'},NB={orion:['bg_neb','15%'],crab:['bg_neb','55%'],andromeda:['bg_neb','90%'],jetworld:['bg_neb','35%'],edge:['bg_neb','0%']};
function planet(d,sz){var id=d.id,glow=d.glow?'0 0 '+(sz*.3|0)+'px '+d.glow:'0 3px '+(sz*.1|0)+'px rgba(0,0,0,.45)';
 if(id==='sgra')return '<div class="pl" style="width:'+sz+'px;height:'+sz+'px;background:radial-gradient(circle,#000 40%,#ff9a2a 50%,#ffd27a 56%,rgba(255,120,0,.35) 64%,rgba(0,0,0,0) 72%);box-shadow:0 0 '+(sz*.25|0)+'px #ff8a00"></div>';
 if(id==='saturn')return '<div class="pl art satw" style="width:'+sz+'px;height:'+sz+'px"><img class="sat" alt="" src="art/pl_saturn.webp"></div>';
 if(PA[id])return '<div class="pl art rnd" style="width:'+sz+'px;height:'+sz+'px;box-shadow:'+glow+'"><img alt="" src="art/'+PA[id]+'.webp"></div>';
 if(SA[id])return '<div class="pl art rnd star" style="width:'+sz+'px;height:'+sz+'px;box-shadow:'+glow+'"><img alt="" src="art/'+SA[id]+'.webp"></div>';
 if(id==='belt')return '<div class="pl art" style="width:'+sz+'px;height:'+sz+'px"><img class="rk" alt="" src="art/sp_rock.webp"></div>';
 if(NB[id])return '<div class="pl art rnd" style="width:'+sz+'px;height:'+sz+'px;box-shadow:'+glow+';background:#050816 url(art/'+NB[id][0]+'.webp) '+NB[id][1]+' 50%/auto 180% no-repeat"></div>';
 var bg='radial-gradient(circle at 35% 30%,'+d.c1+','+d.c2+' 75%)';
 return '<div class="pl" style="width:'+sz+'px;height:'+sz+'px;background:'+bg+';box-shadow:'+glow+'"></div>'}
function show(id){$(id).classList.remove('hide')}function hide(id){$(id).classList.add('hide')}
function tap(el,fn){var last=0;function go(e){e.preventDefault();var n=Date.now();if(n-last<250)return;last=n;fn(e)}el.addEventListener('click',go)}
// ---------- topic stats ----------
function T(n){if(!S.tp[n])S.tp[n]={n:0,c:0,last:[],hi:0};return S.tp[n]}
function tStatus(t){if(!t||t.n===0)return'new';var l=t.last.slice(-10),a=l.filter(Boolean).length/l.length;if(t.n>=8&&l.length>=8&&a>=.8)return'mastered';if(l.length>=5&&a<.6)return'struggling';return'working'}
// ---------- adaptive engine ----------
var cur=null,curSk=null,lastSk=null,ease=false,missRow=0,qStart=0,typed='',busy=false,blitz=false,deep=false,dDepth=0,dStart=1,bEnd=0,bScore=0,sess=null;
function deepL(){return Math.min(50,dStart+Math.floor(dDepth/2))}
function pickSkill(){var L=deep?deepL():lvl(),pool=SK.filter(function(s){return s.lv<=L});
 if(ease){var e=pool.filter(function(s){return s.lv<=Math.max(1,L-2)});if(e.length)pool=e}
 var w=pool.map(function(s){var d=L-s.lv,x=d<=1?5:d<=3?3:d<=6?1.2:.4;if(tStatus(S.tp[s.tp])==='struggling')x*=1.6;if(s===lastSk)x*=.25;return x});
 var tot=w.reduce(function(a,b){return a+b},0),r=Math.random()*tot;for(var i=0;i<pool.length;i++){r-=w[i];if(r<=0)return pool[i]}return pool[pool.length-1]}
function grade(ok,ms){var s=curSk,t=T(s.tp),before=lvl(),fast=ms<s.t*1000;S.total++;t.n++;t.last.push(ok?1:0);if(t.last.length>20)t.last.shift();
 S.recent.push({ok:ok?1:0,ms:Math.round(ms),lv:s.lv,tp:s.tp,d:Date.now()});if(S.recent.length>100)S.recent.shift();
 if(sess){sess.n++;if(ok)sess.c++;sess.end=lvl()}
 if(ok){S.correct++;t.c++;if(s.lv>t.hi)t.hi=s.lv;S.streak++;if(S.streak>S.best)S.best=S.streak;if(missRow>0){S.back++}missRow=0;ease=false;
  S.L+=0.35+(fast?0.3:0)+(S.streak>=3?0.2:0)+(S.streak>=8?0.15:0);if(S.streak>0&&S.streak%5===0)S.L=Math.floor(S.L)+1.05;if(S.streak>0&&S.streak%10===0)S.L=Math.floor(S.L)+1.2;// 5 in a row = warp jump up a level
  if(deep){dDepth++;if(dDepth>S.deepBest)S.deepBest=dDepth}}
 else{S.streak=0;missRow++;S.L-=0.3+(missRow>=2?0.25:0);ease=missRow>=2}
 S.L=Math.max(1,Math.min(50.99,S.L));if(lvl()>S.maxL)S.maxL=lvl();if(sess)sess.end=lvl();
 badgeCheck();save();return lvl()-before}
function newQ(){curSk=pickSkill();lastSk=curSk;cur=curSk.g();typed='';qStart=performance.now();busy=false;renderQ()}
// ---------- question UI ----------
function renderQ(){var c=cur;$('qtop').textContent=curSk.tp+' \u2022 Level '+lvl();var q=$('qtext');q.innerHTML=String(c.q).replace(/\n/g,'<br>');q.className=String(c.q).length>34?'long':'';
 $('qvis').innerHTML=c.vis||'';[$('qtext'),$('qvis')].forEach(function(e){e.style.animation='none';void e.offsetWidth;e.style.animation=''});var sp=$('qsay');if(!sp){sp=document.createElement('button');sp.id='qsay';sp.setAttribute('aria-label','Read it to me');sp.textContent='\ud83d\udd0a';$('card').appendChild(sp);tap(sp,function(){unlock();speakQ(cur.q)})}
 hush();// read only when 🔊 is tapped
 var pad=$('pad');pad.innerHTML='';hide('fb');$('card').className='';
 if(c.ch){hide('ansBox');c.ch.forEach(function(v){var b=document.createElement('button');b.className='k mc'+(c.em?' em':'');b.textContent=v;tap(b,function(){if(busy)return;sfx('tap',.5);answer(v===String(c.a))});pad.appendChild(b)})}
 else{show('ansBox');$('ansBox').textContent='';['1','2','3','4','5','6','7','8','9','\u232b','0','GO'].forEach(function(v){var b=document.createElement('button');b.className='k'+(v==='GO'?' go':v==='\u232b'?' del':'');b.textContent=v;
  b.addEventListener('pointerdown',function(e){e.preventDefault();if(busy)return;b.classList.add('pr');setTimeout(function(){b.classList.remove('pr')},120);key(v)});pad.appendChild(b)})}}
function key(v){if(v==='GO'){if(!typed)return;answer(parseInt(typed,10)===cur.a);return}sfx('tap',.45);if(v==='\u232b')typed=typed.slice(0,-1);else if(typed.length<5)typed=(typed==='0'?'':typed)+v;$('ansBox').textContent=fmtT(typed)}
function fmtT(t){return t.length>3?fmt(t):t}
document.addEventListener('keydown',function(e){if($('game').classList.contains('hide')||busy||!cur||cur.ch)return;if(/^[0-9]$/.test(e.key))key(e.key);else if(e.key==='Backspace')key('\u232b');else if(e.key==='Enter')key('GO')});
function answer(ok){if(busy)return;busy=true;hush();var ms=performance.now()-qStart,up=grade(ok,ms);
 if(ok){$('card').className='good';FX.shoot();syn('pop');if(S.streak>=3&&S.streak%3===0&&FX.jet)FX.jet();sfx('zap');if(blitz)bScore++;
  var fe=[5,10,15,20,25,30,40,50];if(fe.indexOf(S.streak)>=0){setTimeout(function(){FX.fireworks(S.streak>=10?10:6);sfx('firework');banner(S.streak+' IN A ROW!',S.streak>=10?'SUPERNOVA!':'Hot streak!')},500)}
  if(up>0){setTimeout(function(){sfx('levelup');syn('chime');banner((up>1||S.streak%5===0?'WARP JUMP! ':'')+'LEVEL '+lvl()+'!',rank(lvl()));FX.fireworks(4)},S.streak%5===0?1500:400)}
  if(deep&&dDepth%10===0)setTimeout(function(){banner('DEPTH '+dDepth+'!',dDepth>=S.deepBest?'New record!':'Deeper!')},900);
  hud();setTimeout(function(){if(!FX.warping)newQ()},650)}
 else{sfx('miss');syn('boing');FX.enemyShot();hud();var fb=$('fb');show('fb');
  fb.innerHTML='<h2>'+P(['Almost!','So close!','Nice try, pilot!','Shields up!'])+'</h2><p>The answer is <span style="color:#7dffb0">'+(typeof cur.a==='number'?fmt(cur.a):cur.a)+'</span></p><p class="hint">'+(cur.h||'')+'</p><button class="big blue" id="fbGo">Keep flying \u2794</button>';
  tap($('fbGo'),function(){sfx('tap',.5);newQ()})}}
// ---------- HUD / banner ----------
function hud(){if(deep){$('timer').textContent='\ud83c\udf0c Depth '+dDepth+' \u2022 Best '+S.deepBest}$('rank').textContent=rank(lvl())+' \u2022 Lv '+lvl();$('fuel').style.width=(FX.fuel/5*100)+'%';$('streak').textContent='\ud83d\udd25 '+S.streak;$('streak').style.visibility=S.streak>=2?'visible':'hidden'}
var bT=0;function banner(a,b){var el=$('banner');el.innerHTML=a+(b?'<small>'+b+'</small>':'');el.classList.add('on');clearTimeout(bT);bT=setTimeout(function(){el.classList.remove('on')},1800)}
// ---------- badges ----------
function give(id){if(S.badges.indexOf(id)>=0)return;S.badges.push(id);var b=BADGES.filter(function(x){return x[0]===id})[0];setTimeout(function(){banner(b[1]+' '+b[2],'New badge!');sfx('ding')},1100)}
function badgeCheck(){if(S.correct>=1)give('first');if(S.best>=5)give('s5');if(S.best>=10)give('s10');if(S.best>=20)give('s20');
 [5,10,15,20,24,30,40,50].forEach(function(l){if(S.maxL>=l)give('lv'+l)});if(S.blasts>=25)give('blast25');if(S.blasts>=100)give('blast100');if(S.back>=5)give('back5');
 if(S.log.length>=8)give('facts8');if(S.log.length>=DEST.length)give('factsAll');if(S.blitzBest>=15)give('blitz15');if(S.deepBest>=25)give('deep25');if(S.deepBest>=60)give('deep60');
 if(TOPICS.filter(function(t){return tStatus(S.tp[t])==='mastered'}).length>=3)give('master3')}
// ---------- arrivals / fact cards ----------
function logDest(i){var id=DEST[i].id;if(S.log.indexOf(id)<0){S.log.push(id);badgeCheck();save();return true}return false}
function factCard(i,isNew,then){var d=DEST[i];$('factCard').innerHTML=planet(d,140)+'<div><h2>'+d.name+'</h2>'+(d.real?'<span class="tag real">\u2714 Real Fact</span>':'<span class="tag leg">\u2728 Space Legend</span>')+
 (isNew?' <span class="tag" style="background:#7a5a00;color:#ffe9a8">New logbook card!</span>':'')+'<ul>'+d.facts.map(function(f){return'<li>'+f+'</li>'}).join('')+'</ul>'+(d.real?'<div class="src">Source: '+d.src+'</div>':'')+
 '<div class="row" style="justify-content:flex-start"><button class="big green" id="fcGo">'+(then?'Blast off! \ud83d\ude80':'Cool!')+'</button></div></div>';
 show('fact');sfx('ding');tap($('fcGo'),function(){sfx('tap',.5);hide('fact');if(then)then()})}
function onWarpDone(){var tgt=destIdx(lvl());if(tgt>S.at){S.at++;FX.setDest(S.at);var n=logDest(S.at);save();banner('ARRIVED!',DEST[S.at].name);setTimeout(function(){factCard(S.at,n,function(){newQ()})},900)}else{FX.setDest(S.at);newQ()}}
// ---------- screens ----------
function start(b,dp){blitz=!!b;deep=!!dp;dDepth=0;dStart=Math.max(1,lvl()-1);unlock();hide('title');show('game');show('hud');sess={d:Date.now(),n:0,c:0,startL:lvl(),end:lvl(),blitz:b?1:0};S.sessions.push(sess);if(S.sessions.length>30)S.sessions.shift();
 FX.setDest(S.at);hud();if(b){bEnd=Date.now()+90000;bScore=0;show('timer');tick()}else if(deep){show('timer')}else hide('timer');
 if(S.log.indexOf(DEST[S.at].id)<0){logDest(S.at);factCard(S.at,true,newQ)}else newQ()}
function tick(){if(!blitz||paused)return;var r=Math.max(0,Math.ceil((bEnd-Date.now())/1000));$('timer').textContent='\u23f1 '+r;if(r<=0){endBlitz();return}setTimeout(tick,250)}
function burst(el){var r=el.getBoundingClientRect();for(var i=0;i<10;i++){var d=document.createElement('i');d.className='bst';d.textContent=i%2?'\u2726':'\u2605';d.style.cssText='left:'+(r.left+r.width/2)+'px;top:'+(r.top+r.height/2)+'px;color:'+['#fff','#ffe066','#ff9bf0','#7fe8ff'][i%4];document.body.appendChild(d);var a=i/10*6.283+Math.random()*.4,v=50+Math.random()*50;try{var an=d.animate([{transform:'translate(-50%,-50%) scale(.3)',opacity:1},{transform:'translate(calc(-50% + '+Math.cos(a)*v+'px),calc(-50% + '+Math.sin(a)*v+'px)) scale(1.2) rotate(200deg)',opacity:0}],{duration:650,easing:'cubic-bezier(.2,.8,.3,1)'});an.onfinish=function(){d.remove()}}catch(e){d.remove()}}}
function endBlitz(){blitz=false;busy=true;var prev=S.blitzBest||0,nbest=bScore>prev;if(bScore>S.blitzBest)S.blitzBest=bScore;badgeCheck();save();hide('timer');FX.fireworks(8);sfx('firework');
 var stars=bScore<=0?1:(bScore>=Math.max(1,prev)?3:(bScore>=Math.ceil(prev*.6)?2:1));
 var fb=$('fb');show('fb');fb.innerHTML='<h2 class="rh">\u26a1 Blitz over!</h2><div class="rstars">'+[0,1,2].map(function(k){return '<span class="rs'+(k<stars?' on':'')+'" style="animation-delay:'+(.35+k*.45)+'s">\u2605</span>'}).join('')+'</div><p class="rbig"><b id="rcnt">0</b> blasted!</p>'+(nbest&&prev>0?'<p class="rnew">\ud83c\udfc6 New best!</p>':'')+'<p class="hint">Best: '+S.blitzBest+'</p><button class="big green" id="fbGo">Keep exploring</button>';tap($('fbGo'),function(){newQ()});
 var ce=$('rcnt'),n0=Date.now();(function cnt(){var k=Math.min(1,(Date.now()-n0)/700);ce.textContent=Math.round(bScore*(1-Math.pow(1-k,3)));if(k<1)setTimeout(cnt,30)})();
 for(var k=0;k<stars;k++)(function(k){setTimeout(function(){syn('star',k);var e=fb.querySelectorAll('.rs')[k];if(e)burst(e)},(.35+k*.45)*1000+120)})(k)}
function toTitle(){hide('game');hide('hud');show('title');blitz=false;deep=false;ladder();$('tlv').textContent=rank(lvl())+' \u2022 Level '+lvl()+' \u2022 '+DEST[S.at].name}
// map
function openMap(){show('map');var box=$('mapBox'),W=box.clientWidth,H=box.clientHeight,por=H>W,cols=por?2:4,rows=Math.ceil(DEST.length/cols),pts=[];
 var html='';DEST.forEach(function(d,i){var r=Math.floor(i/cols),c=i%cols;if(r%2)c=cols-1-c;var x=(c+.5)/cols*W,y=(r+.5)/rows*H;pts.push(x+','+y);
  var lock=i>destIdx(S.maxL),sz=Math.max(34,Math.min(64,H/rows-34));
  html+='<button class="node'+(lock?' lock':'')+'" data-i="'+i+'" style="left:'+x+'px;top:'+y+'px">'+(i===S.at?'<span class="you">\ud83d\ude80</span>':'')+planet(d,sz)+(lock?'\ud83d\udd12 Lv '+d.lv:d.name)+'</button>'});
 box.innerHTML='<svg viewBox="0 0 '+W+' '+H+'"><polyline points="'+pts.join(' ')+'" fill="none" stroke="rgba(140,180,255,.5)" stroke-width="4" stroke-dasharray="4 10" stroke-linecap="round"/></svg>'+html;
 Array.prototype.forEach.call(box.querySelectorAll('.node'),function(n){tap(n,function(){var i=+n.getAttribute('data-i');sfx('tap',.5);if(i>destIdx(S.maxL)){banner('\ud83d\udd12 Locked','Reach level '+DEST[i].lv+' to fly here!');return}factCard(i,false,null)})})}
function openLog(){show('logbook');$('logList').innerHTML='<p style="color:#b8ccff;margin:0 0 10px">'+S.log.length+' of '+DEST.length+' cards collected</p>'+DEST.map(function(d,i){var got=S.log.indexOf(d.id)>=0;
 return got?'<div class="le">'+planet(d,64)+'<div><b>'+d.name+'</b> '+(d.real?'<span class="tag real">\u2714 Real Fact</span>':'<span class="tag leg">\u2728 Space Legend</span>')+'<br>'+d.facts.join(' ')+'</div></div>':'<div class="le" style="opacity:.4"><div class="pl" style="width:64px;height:64px;background:#222a55;margin-right:14px;text-align:center;line-height:64px;font-size:28px">?</div><div><b>???</b><br>Reach level '+d.lv+' to discover.</div></div>'}).join('')}
function openBadges(){show('badges');$('badgeList').innerHTML=BADGES.map(function(b){return'<div class="bd'+(S.badges.indexOf(b[0])<0?' off':'')+'"><i>'+b[1]+'</i>'+b[2]+'<br><span style="font-weight:500;color:#b8ccff">'+b[3]+'</span></div>'}).join('')}
// ---------- parent view (hold gear 1.5s) ----------
var gT=0,gS=0;function gateDown(e){e.preventDefault();show('gate');gS=Date.now();(function f(){var p=(Date.now()-gS)/1500;$('gateBar').firstChild.style.width=Math.min(100,p*100)+'%';if(p>=1){hide('gate');openParent();return}gT=requestAnimationFrame(f)})()}
function gateUp(){cancelAnimationFrame(gT);hide('gate')}
['gear','gear2'].forEach(function(id){var g=$(id);g.addEventListener('pointerdown',gateDown);g.addEventListener('pointerup',gateUp);g.addEventListener('pointerleave',gateUp);g.addEventListener('pointercancel',gateUp)});
function pct(a){return a.length?Math.round(a.filter(function(x){return x.ok}).length/a.length*100)+'%':'\u2014'}
function openParent(){show('parent');var r20=S.recent.slice(-20),r100=S.recent,avg=r20.length?(r20.reduce(function(a,b){return a+b.ms},0)/r20.length/1000).toFixed(1)+'s':'\u2014';
 var rows=TOPICS.map(function(n){var t=S.tp[n],st=tStatus(t),l=t?t.last.slice(-10):[];return'<tr><td>'+n+'</td><td>'+(t?t.n:0)+'</td><td>'+(l.length?Math.round(l.filter(Boolean).length/l.length*100)+'%':'\u2014')+'</td><td>'+(t&&t.hi?'Lv '+t.hi:'\u2014')+'</td><td>'+({mastered:'\u2705 Mastered',struggling:'\u26a0\ufe0f Needs practice',working:'\ud83d\udd04 Working on it','new':'\u2014 Not yet'})[st]+'</td></tr>'}).join('');
 var ses=S.sessions.slice(-8).reverse().map(function(s){var d=new Date(s.d);return'<tr><td>'+(d.getMonth()+1)+'/'+d.getDate()+' '+d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+(s.blitz?' \u26a1':'')+'</td><td>'+s.n+'</td><td>'+(s.n?Math.round(s.c/s.n*100)+'%':'\u2014')+'</td><td>'+s.startL+' \u2192 '+s.end+'</td></tr>'}).join('');
 var m=TOPICS.filter(function(t){return tStatus(S.tp[t])==='mastered'}),sg=TOPICS.filter(function(t){return tStatus(S.tp[t])==='struggling'});
 $('parentBody').innerHTML='<div><span class="stat">Level now<b>'+lvl()+' <small style="font-size:13px">('+S.L.toFixed(1)+')</small></b></span><span class="stat">Highest level<b>'+S.maxL+'</b></span><span class="stat">Rank<b style="font-size:16px">'+rank(lvl())+'</b></span><span class="stat">Last 20 accuracy<b>'+pct(r20)+'</b></span><span class="stat">Last 100<b>'+pct(r100)+'</b></span><span class="stat">Avg time (last 20)<b>'+avg+'</b></span><span class="stat">Problems total<b>'+S.total+'</b></span><span class="stat">Best streak<b>'+S.best+'</b></span><span class="stat">Blitz best<b>'+S.blitzBest+'</b></span></div>'+
 '<p><b>Mastered:</b> '+(m.join(', ')||'none yet')+'<br><b>Needs practice:</b> '+(sg.join(', ')||'nothing flagged')+'</p>'+
 '<p style="color:#556">Level guide: 1\u20133 facts to 20 \u2022 4\u20139 place value, 2-digit +/\u2212 with regrouping, coins, clocks, skip counting \u2022 10\u201314 3-digit +/\u2212, early \u00d7/\u00f7, fractions, logic \u2022 15\u201319 \u00d7/\u00f7 facts, change, elapsed time, 2-digit\u00d71-digit \u2022 20\u201324 4-digit, remainders, equivalent fractions, order of operations \u2022 25\u201340 subtracting across zeros, missing numbers (\u25a1), \u00f7 to 12, multi-step word problems, rounding & place value, adding fractions, number patterns, 2-digit\u00d72-digit, long division, two-step \u25a1 equations, 4-digit subtraction, 3-digit\u00d71-digit, comparing fractions, boss mix. 5 right in a row jumps a level; misses ease off gently. Deep Space is endless and keeps a best depth. 1st grade \u2248 levels 1\u20136.</p>'+
 '<h3>Topics</h3><table><tr><th>Topic</th><th>Tries</th><th>Last 10</th><th>Hardest</th><th>Status</th></tr>'+rows+'</table>'+
 '<h3>Recent sessions</h3><table><tr><th>When</th><th>Problems</th><th>Accuracy</th><th>Level</th></tr>'+(ses||'<tr><td colspan=4>None yet</td></tr>')+'</table>'+
 '<h3>Settings</h3><div>Set level: <button class="pb" id="pDn">\u2212</button> <b id="pLv">'+lvl()+'</b> <button class="pb" id="pUp">+</button> <button class="pb red" id="pReset">Reset all progress</button></div><p style="color:#778;font-size:12px">Saved on this device only (localStorage). Adaptation: +level for right answers (more if quick), gentle step back and easier review after a miss. No timers except optional Blitz.</p>';
 function setL(v){S.L=Math.max(1,Math.min(50,v));if(lvl()>S.maxL)S.maxL=lvl();S.at=Math.min(S.at,destIdx(lvl()));if(destIdx(lvl())>S.at)S.at=destIdx(lvl());FX.setDest(S.at);save();openParent();hud()}
 tap($('pDn'),function(){setL(lvl()-1)});tap($('pUp'),function(){setL(lvl()+1)});tap($('pReset'),function(){if(confirm('Reset all of Alex\u2019s progress?')){S=fresh();save();openParent();hud()}})}
// ---------- wire up ----------
tap($('bPlay'),function(){sfx('tap');start(false)});tap($('bBlitz'),function(){sfx('tap');start(true)});tap($('bDeep'),function(){sfx('tap');start(false,true)});
tap($('bMap'),function(){sfx('tap',.5);openMap()});tap($('bLog'),function(){sfx('tap',.5);openLog()});tap($('bBadge'),function(){sfx('tap',.5);openBadges()});
tap($('hMap'),function(){sfx('tap',.5);openMap()});tap($('hLog'),function(){sfx('tap',.5);openLog()});tap($('hBack'),function(){sfx('tap',.5);pauseGame()});tap($('hMute'),function(){setMuted(!muted)});tap($('pMute'),function(){setMuted(!muted)});
tap($('pRes'),function(){resumeGame();sfx('tap',.5)});tap($('pMenu'),function(){resumeGame();sfx('tap',.5);toTitle()});
function paintMute(){$('hMute').textContent=muted?'\ud83d\udd07':'\ud83d\udd0a';$('pMute').textContent=muted?'\ud83d\udd07 Sound off':'\ud83d\udd0a Sound on'}
function setMuted(m){muted=m;window.__agmMuted=m;try{localStorage.setItem('agm_muted',m?'1':'0')}catch(e){}if(m){hush();VO.forEach(function(v){try{v.s.stop()}catch(e){}});VO=[]}paintMute();if(!m)sfx('tap',.5)}
var pT0=0,bLeft=0;function pauseGame(){if(paused)return;paused=true;window.__agmPaused=true;pT0=performance.now();hush();if(blitz)bLeft=bEnd-Date.now();show('pauseOv');hubSave()}
function resumeGame(){if(!paused)return;paused=false;window.__agmPaused=false;qStart+=performance.now()-pT0;if(blitz){bEnd=Date.now()+bLeft;tick()}hide('pauseOv')}
paintMute();
Array.prototype.forEach.call(document.querySelectorAll('.x'),function(x){tap(x,function(){sfx('tap',.4);hide(x.getAttribute('data-c'))})});
addEventListener('resize',function(){if(!$('map').classList.contains('hide'))openMap()});
var FX=window.makeFX($('sky'),{onBlast:function(){S.blasts++;badgeCheck();save()},onWarp:onWarpDone,onFuelFull:function(){sfx('levelup',.5);banner('WARP SPEED!','')},sfx:sfx});
try{if(S.fuel>0&&S.fuel<5)FX.fuel=S.fuel}catch(e){}
function hubSave(){try{S.fuel=FX.fuel||0}catch(e){}save()}window.hubSave=hubSave;addEventListener('hubsave',hubSave);addEventListener('pagehide',hubSave);document.addEventListener('visibilitychange',function(){if(document.hidden)hubSave()});
FX.setDest(S.at);toTitle();
window.__M={endBlitz:endBlitz,S:function(){return S},grade:function(ok,ms){if(!curSk)curSk=pickSkill();var r=grade(ok,ms);curSk=pickSkill();return{L:S.L,lvl:lvl(),skill:curSk.id,skLv:curSk.lv}},newQ:newQ,cur:function(){return{q:cur.q,a:cur.a,sk:curSk.id,lv:curSk.lv}},answer:answer,openParent:openParent,openMap:openMap,openLog:openLog,openBadges:openBadges,factCard:factCard,start:start,FX:FX,reset:function(){S=fresh();save()},speakQ:speakQ,vLoad:vLoad,voiceKid:voiceKid,ac:function(){return AC}};
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(function(){});

// challenge ladder on the title screen: every rank, current one lit
function ladder(){var el=$('ladder');if(!el)return;var L=lvl();el.innerHTML=RANKS.map(function(r,i){var nx=RANKS[i+1],on=L>=r[0]&&(!nx||L<nx[0]),got=L>=r[0];return'<span class="rk'+(on?' on':got?' got':'')+'">'+r[1]+'<small>Lv '+r[0]+'</small></span>'}).join('')+(S.deepBest?'<div class="db">\ud83c\udf0c Deep Space best: '+S.deepBest+'</div>':'')}
ladder();
window.__gm={ok:function(){answer(true)},st:function(){return[dDepth,S.deepBest,S.L.toFixed(2),deepL(),lvl()]}};// test hook
})();
