/* Sound identity of the app: everything is synthesised here, no audio files.
   One key (D major pentatonic), three materials: felt mallet (done, chimes), touch (taps, ticks), warm chord (big moments).
   Signal path: voices -> dry + shared room -> gentle low shelf -> compressor -> out. */
(()=>{
const N=n=>146.83*2**(n/12);                       /* semitones above D3 */
const PENTA=[0,2,4,7,9,12,14,16,19,21,24,26,28];
function rig(c,level){                              /* c may be an OfflineAudioContext (tests) */
 const out=c.createGain(),comp=c.createDynamicsCompressor(),shelf=c.createBiquadFilter(),dry=c.createGain(),send=c.createGain(),room=c.createConvolver(),wet=c.createGain(),hp=c.createBiquadFilter();
 out.gain.value=level*1.6;comp.threshold.value=-16;comp.knee.value=18;comp.ratio.value=3.5;comp.attack.value=.004;comp.release.value=.16;
 shelf.type='highshelf';shelf.frequency.value=7000;shelf.gain.value=-3;hp.type='highpass';hp.frequency.value=260;wet.gain.value=.55;
 const len=Math.floor(c.sampleRate*1.7),b=c.createBuffer(2,len,c.sampleRate);
 for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let lp=0;for(let i=0;i<len;i++){const t=i/len,a=.55-.42*t;lp+=a*((Math.random()*2-1)-lp);d[i]=lp*(1-t)**3.2*(i<260?i/260:1)}}
 room.buffer=b;dry.connect(shelf);send.connect(hp);hp.connect(room);room.connect(wet);wet.connect(shelf);shelf.connect(comp);comp.connect(out);out.connect(c.destination);
 const nl=c.sampleRate,nb=c.createBuffer(1,nl,c.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nl;i++)nd[i]=Math.random()*2-1;
 return{c,dry,send,out,noise:nb}}
const env=(g,t,a,p,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
function port(r,pan,wet){const p=r.c.createStereoPanner?r.c.createStereoPanner():r.c.createGain();if(p.pan)p.pan.value=pan||0;p.connect(r.dry);const s=r.c.createGain();s.gain.value=wet;p.connect(s);s.connect(r.send);return p}
/* felt: a warm mallet, like a kalimba on felt. Pure partials only, so nothing rings metallic */
function felt(r,t,f,v=.2,d=.9,pan=0,wet=.4){const c=r.c,o=port(r,pan,wet),lp=c.createBiquadFilter();lp.type='lowpass';lp.Q.value=.3;lp.frequency.setValueAtTime(Math.min(5200,f*6),t);lp.frequency.exponentialRampToValueAtTime(Math.max(500,f*1.8),t+d*.6);lp.connect(o);
 [[1,1,1,-3],[1,.55,1,3],[2,.16,.45,0],[4,.05,.12,0]].forEach(([m,a,k,dt])=>{const x=c.createOscillator(),g=c.createGain();x.frequency.value=f*m;x.detune.value=dt;env(g,t,.007,v*a*.75,d*k);x.connect(g);g.connect(lp);x.start(t);x.stop(t+d*k+.05)})}
/* touch: a round, short drop, like a fingertip on a wooden box */
function touch(r,t,f,v=.3,pan=0){const c=r.c,o=port(r,pan,.06),x=c.createOscillator(),g=c.createGain();x.frequency.setValueAtTime(f*1.35,t);x.frequency.exponentialRampToValueAtTime(f,t+.03);env(g,t,.003,v,.07);x.connect(g);g.connect(o);x.start(t);x.stop(t+.1)}
/* breath: very soft low air, felt more than heard */
function breath(r,t,f0,f1,d,v=.03){const c=r.c,o=port(r,0,.3),n=c.createBufferSource(),lp=c.createBiquadFilter(),g=c.createGain();n.buffer=r.noise;n.loop=true;lp.type='lowpass';lp.Q.value=.2;lp.frequency.setValueAtTime(f0,t);lp.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+d*.5);g.gain.linearRampToValueAtTime(.0001,t+d);n.connect(lp);lp.connect(g);g.connect(o);n.start(t,Math.random()*.4);n.stop(t+d+.02)}
/* warm: slow chord underneath the big moments */
function warm(r,t,ns,v=.05,d=2){const c=r.c;ns.forEach((n,i)=>[-4,4].forEach(k=>{const o=port(r,(i/(ns.length-1||1)-.5)*.7,.5),x=c.createOscillator(),lp=c.createBiquadFilter(),g=c.createGain();x.type='triangle';x.frequency.value=N(n);x.detune.value=k;lp.type='lowpass';lp.frequency.value=1100;lp.Q.value=.2;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+d*.3);g.gain.setTargetAtTime(.0001,t+d*.35,d*.17);x.connect(lp);lp.connect(g);g.connect(o);x.start(t);x.stop(t+d*1.35)}))}
/* a short phrase: [delay, semitone, volume] */
const phrase=(r,t,a,d=.9,wet=.45)=>a.forEach(([w,n,v],i)=>felt(r,t+w,N(n),v,d+i*.08,(i%2?1:-1)*.12,wet));
const S={
 tap:(r,t)=>touch(r,t,330,.34),
 tab:(r,t,i=0)=>{touch(r,t,300,.26);felt(r,t+.015,N(PENTA[i%5]+12),.11,.32,.24-i*.12,.25)},
 tick:(r,t,i=0)=>touch(r,t,300+i*16,.3,Math.max(-.35,.27-i*.09)),
 chip:(r,t)=>touch(r,t,392,.32),
 open:(r,t)=>{breath(r,t,300,900,.26,.05);felt(r,t+.03,N(12),.1,.35,0,.3)},
 close:(r,t)=>{breath(r,t,800,260,.22,.045);touch(r,t+.04,247,.26)},
 done:(r,t)=>phrase(r,t,[[0,12,.24],[.11,19,.27]],.85),
 undone:(r,t)=>phrase(r,t,[[0,19,.14],[.1,12,.15]],.35,.25),
 allDone:(r,t)=>{warm(r,t,[0,7,12,16],.045,2.4);phrase(r,t,[[0,12,.2],[.13,16,.2],[.26,19,.21],[.39,24,.24],[.66,28,.17]],1.25,.55)},
 add:(r,t)=>phrase(r,t,[[0,16,.18],[.09,19,.2]],.5,.35),
 save:(r,t)=>{felt(r,t,N(12),.17,.8,-.1,.4);felt(r,t+.02,N(16),.13,.8,.1,.4);felt(r,t+.04,N(19),.13,.9,0,.45)},
 move:(r,t)=>{breath(r,t,350,1000,.3,.045);phrase(r,t+.04,[[0,14,.16],[.12,21,.17]],.6,.4)},
 remove:(r,t)=>{breath(r,t,700,220,.25,.05);phrase(r,t,[[0,12,.17],[.1,7,.18]],.35,.2)},
 undo:(r,t)=>phrase(r,t,[[0,14,.16],[.1,16,.17]],.5,.35),
 error:(r,t)=>phrase(r,t,[[0,9,.2],[.13,9,.17]],.2,.12),
 rate:(r,t,n=5)=>felt(r,t,N(PENTA[n-1]+4),.24,.6+n*.04,(n-5.5)*.05,.35),
 review:(r,t)=>{warm(r,t,[-5,2,11],.045,2.4);phrase(r,t+.05,[[0,19,.16],[.24,14,.16],[.48,11,.17]],1.2,.6)},
 now:(r,t)=>phrase(r,t,[[0,12,.25],[.2,16,.24],[.4,19,.26]],1.4,.55),
 start:(r,t)=>phrase(r,t,[[0,7,.2],[.1,12,.22],[.2,19,.24]],.7,.4),
 mode:(r,t)=>{warm(r,t,[0,7,16],.035,1.2);phrase(r,t,[[0,12,.15],[.12,16,.17]],.7,.45)},
 unlock:(r,t)=>{warm(r,t,[-5,0,7,14,16],.055,3);phrase(r,t+.05,[[0,0,.26],[.14,7,.18],[.28,12,.18],[.42,16,.18],[.6,19,.2]],1.6,.65)}};
let R=null,L=1,hold=null,last={},big=0;
try{const v=localStorage.getItem('jadwal-snd');if(v!==null&&isFinite(+v))L=Math.max(0,Math.min(1,+v))}catch(e){}
const AC=self.AudioContext||self.webkitAudioContext;
function wake(){if(!L||!AC)return null;if(!R){try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}R=rig(new AC({latencyHint:'interactive'}),L)}if(R.c.state!=='running')R.c.resume().catch(()=>{});return R}
/* small sounds step aside when a bigger one has just played */
const SMALL={tap:1,tab:1,tick:1,chip:1,open:1,close:1};
function play(n,a){if(!L||!S[n]||document.hidden)return;const w=performance.now();if(w-(last[n]||-99)<(n==='tick'?45:70)||SMALL[n]&&w-big<260)return;const r=wake();if(!r)return;last[n]=w;if(!SMALL[n])big=w;
 const go=()=>S[n](r,r.c.currentTime+.006,a);if(r.c.state==='running')go();else r.c.resume().then(()=>{if(performance.now()-w<400)go()}).catch(()=>{})}
/* the door: a drone that climbs with the ring */
function door(v){const r=v===null?R:wake();if(!r)return;const c=r.c,t=c.currentTime;
 if(v===null){if(hold){const h=hold;hold=null;h.g.gain.cancelScheduledValues(t);h.g.gain.setTargetAtTime(0,t,.05);h.x.forEach(o=>o.stop(t+.4))}return}
 if(!hold){const g=c.createGain(),o=port(r,0,.45);g.gain.value=0;g.connect(o);const x=[0,7,12].map((n,k)=>{const q=c.createOscillator(),a=c.createGain();q.type='triangle';q.frequency.value=N(n);a.gain.value=[1,.6,.35][k];q.connect(a);a.connect(g);q.start();return q});hold={g,x,n:0}}
 hold.g.gain.setTargetAtTime(.03+.07*v,t,.08);
 const k=Math.floor(v*6);if(k>hold.n){hold.n=k;felt(r,t,N(PENTA[k]+7),.1+.008*k,.6,(k%2?1:-1)*.15,.5)}}
for(const e of['pointerdown','touchend','click','keydown'])addEventListener(e,()=>{if(L&&(R||e==='click'||e==='touchend'))wake()},{capture:true,passive:true});
self.SFX={play,door,names:Object.keys(S),get level(){return L},set level(v){L=v;try{localStorage.setItem('jadwal-snd',String(v))}catch(e){}if(R)R.out.gain.setTargetAtTime(v*1.6,R.c.currentTime,.02)},
 render:(n,a,sec=3)=>{const c=new OfflineAudioContext(2,44100*sec,44100);S[n](rig(c,1),.01,a);return c.startRendering()}};
})();
