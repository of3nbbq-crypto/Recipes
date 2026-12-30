/* Sound identity of the app: everything is synthesised here, no audio files.
   One key (D major pentatonic), three materials: glass (done, chimes), wood (taps, ticks), air (moves, screens).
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
/* glass: a soft FM bell with its own partials */
function glass(r,t,f,v=.2,d=.9,pan=0,wet=.5,hard=1){const c=r.c,o=port(r,pan,wet);
 [[1,1,1],[2.004,.32,.55],[3.01,.1,.3]].forEach(([m,a,k])=>{const x=c.createOscillator(),g=c.createGain();x.frequency.value=f*m;env(g,t,.003,v*a,d*k);x.connect(g);g.connect(o);
  if(m===1){const q=c.createOscillator(),i=c.createGain();q.frequency.value=f*3.5;i.gain.setValueAtTime(f*1.1*hard,t);i.gain.exponentialRampToValueAtTime(.01,t+.09);q.connect(i);i.connect(x.frequency);q.start(t);q.stop(t+.12)}
  x.start(t);x.stop(t+d*k+.05)})}
/* wood: a tiny pitched knock with a breath of noise */
function wood(r,t,f,v=.2,pan=0){const c=r.c,o=port(r,pan,.1),x=c.createOscillator(),g=c.createGain();x.type='triangle';x.frequency.setValueAtTime(f*1.9,t);x.frequency.exponentialRampToValueAtTime(f,t+.012);env(g,t,.001,v,.045);x.connect(g);g.connect(o);x.start(t);x.stop(t+.07);
 const n=c.createBufferSource(),bp=c.createBiquadFilter(),h=c.createGain();n.buffer=r.noise;bp.type='bandpass';bp.frequency.value=f*4.5;bp.Q.value=1.4;env(h,t,.0008,v*.5,.014);n.connect(bp);bp.connect(h);h.connect(o);n.start(t,Math.random()*.8,.04)}
/* air: filtered noise that sweeps */
function air(r,t,f0,f1,d,v=.09,p0=0,p1=0,wet=.35){const c=r.c,o=port(r,p0,wet),n=c.createBufferSource(),bp=c.createBiquadFilter(),g=c.createGain();if(o.pan){o.pan.setValueAtTime(p0,t);o.pan.linearRampToValueAtTime(p1,t+d)}
 n.buffer=r.noise;n.loop=true;bp.type='bandpass';bp.Q.value=1.1;bp.frequency.setValueAtTime(f0,t);bp.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+d*.45);g.gain.exponentialRampToValueAtTime(.0001,t+d);n.connect(bp);bp.connect(g);g.connect(o);n.start(t,Math.random()*.4);n.stop(t+d+.02)}
/* deep: the weight under the big moments */
function deep(r,t,f,v=.4,d=.5){const c=r.c,o=port(r,0,.08),x=c.createOscillator(),y=c.createOscillator(),g=c.createGain(),h=c.createGain();x.frequency.setValueAtTime(f*2.4,t);x.frequency.exponentialRampToValueAtTime(f,t+.07);env(g,t,.004,v,d);y.type='triangle';y.frequency.value=f*2;env(h,t,.004,v*.3,d*.5);x.connect(g);y.connect(h);g.connect(o);h.connect(o);x.start(t);y.start(t);x.stop(t+d+.05);y.stop(t+d+.05)}
function pad(r,t,ns,v=.05,d=1.8){const c=r.c;ns.forEach((n,i)=>{[-5,5].forEach(k=>{const o=port(r,(i/(ns.length-1||1)-.5)*.9,.6),x=c.createOscillator(),lp=c.createBiquadFilter(),g=c.createGain();x.type='sawtooth';x.frequency.value=N(n);x.detune.value=k;lp.type='lowpass';lp.Q.value=.4;lp.frequency.setValueAtTime(400,t);lp.frequency.linearRampToValueAtTime(1700,t+d*.35);lp.frequency.exponentialRampToValueAtTime(300,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+d*.25);g.gain.exponentialRampToValueAtTime(.0001,t+d);x.connect(lp);lp.connect(g);g.connect(o);x.start(t);x.stop(t+d+.05)})})}
const S={
 tap:(r,t)=>wood(r,t,640,.42),
 tab:(r,t,i=0)=>{wood(r,t,480,.36);glass(r,t+.012,N(PENTA[i%5]+24),.085,.28,.35-i*.175,.35,.4)},
 tick:(r,t,i=0)=>wood(r,t,540+i*42,.4,Math.max(-.5,.36-i*.12)),
 chip:(r,t)=>{wood(r,t,780,.36);glass(r,t+.01,N(31),.06,.16,0,.2,.3)},
 open:(r,t)=>{air(r,t,380,2400,.24,.16,0,0);glass(r,t+.06,N(19),.085,.4,0,.5,.4)},
 close:(r,t)=>{air(r,t,1900,340,.2,.13);wood(r,t+.11,400,.24)},
 done:(r,t)=>{wood(r,t,700,.14);glass(r,t+.01,N(24),.17,.6,-.12,.45);glass(r,t+.095,N(31),.2,1,.14,.6);glass(r,t+.18,N(43),.035,.8,.3,.9,.3)},
 undone:(r,t)=>{glass(r,t,N(31),.12,.22,0,.25,.5);glass(r,t+.075,N(24),.13,.3,0,.3,.5)},
 allDone:(r,t)=>{deep(r,t,73.4,.36,.7);[12,16,19,24,28,31].forEach((n,i)=>glass(r,t+i*.075,N(n+12),.13+i*.008,1.2+i*.12,(i%2?1:-1)*(.1+i*.07),.65));pad(r,t+.1,[0,7,16,23],.03,2.3);glass(r,t+.62,N(48),.05,1.6,.2,1,.3);air(r,t+.3,2500,7500,.9,.02,-.6,.6,.8)},
 add:(r,t)=>{air(r,t,500,1900,.12,.045);glass(r,t+.05,N(19),.13,.35,0,.35,.7);glass(r,t+.13,N(28),.13,.6,0,.5,.7)},
 save:(r,t)=>{wood(r,t,480,.14);glass(r,t+.02,N(16),.1,.5,-.15,.45,.6);glass(r,t+.03,N(23),.09,.6,.15,.5,.6);glass(r,t+.04,N(28),.09,.75,0,.55,.6)},
 move:(r,t)=>{air(r,t,700,2600,.3,.085,.7,-.7);glass(r,t+.2,N(26),.1,.55,-.35,.5,.6)},
 remove:(r,t)=>{air(r,t,1600,300,.26,.17);deep(r,t+.05,110,.24,.18);wood(r,t+.16,280,.22)},
 undo:(r,t)=>{air(r,t,500,1700,.2,.05,-.6,.6);glass(r,t+.1,N(21),.09,.25,0,.3,.6);glass(r,t+.17,N(26),.1,.5,0,.45,.6)},
 error:(r,t)=>{glass(r,t,N(12),.13,.16,0,.15,.5);glass(r,t+.12,N(8),.15,.26,0,.2,.5);wood(r,t,300,.25)},
 rate:(r,t,n=5)=>{const k=PENTA[n-1];wood(r,t,560,.1);glass(r,t+.008,N(k+12),.17,.55+n*.05,(n-5.5)*.07,.4+n*.02);if(n>=8)glass(r,t+.09,N(k+19),.08,.8,.2,.7,.5)},
 review:(r,t)=>{pad(r,t,[-5,2,11,14],.032,2.4);[19,23,26].forEach((n,i)=>glass(r,t+.06+i*.16,N(n),.1,1.3,(i-1)*.3,.7,.5))},
 now:(r,t)=>{[[0,24],[.17,31],[.34,28],[.62,36]].forEach(([d,n],i)=>glass(r,t+d,N(n),.2-i*.018,1.5,(i%2?.25:-.25),.65));deep(r,t,73.4,.14,.5)},
 start:(r,t)=>{deep(r,t,73.4,.26,.32);air(r,t,400,3400,.32,.07,-.4,.4);glass(r,t+.14,N(26),.14,.5,-.1,.45);glass(r,t+.23,N(33),.15,.9,.1,.6)},
 mode:(r,t)=>{pad(r,t,[-5,4,11],.032,1.1);glass(r,t+.05,N(16),.1,.6,-.2,.5,.6);glass(r,t+.16,N(23),.11,.9,.2,.6,.6)},
 unlock:(r,t)=>{deep(r,t,55,.55,1.1);deep(r,t+.03,110,.16,.4);air(r,t,900,6500,.7,.06,-.7,.7,.9);pad(r,t+.04,[-12,0,7,14,16],.034,2.8);[24,31,36,40].forEach((n,i)=>glass(r,t+.12+i*.07,N(n),.1,1.6,(i-1.5)*.3,.8,.6))}};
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
 if(!hold){const g=c.createGain(),lp=c.createBiquadFilter(),o=port(r,0,.4);g.gain.value=0;lp.type='lowpass';lp.Q.value=3;lp.frequency.value=180;g.connect(lp);lp.connect(o);const x=[[73.4,'sawtooth',-6],[73.4,'sawtooth',6],[110,'triangle',0]].map(([f,y,d])=>{const q=c.createOscillator();q.type=y;q.frequency.value=f;q.detune.value=d;q.connect(g);q.start();return q});hold={g,lp,x,n:0}}
 hold.g.gain.setTargetAtTime(.03+.07*v,t,.04);hold.lp.frequency.setTargetAtTime(180+2600*v*v,t,.04);hold.x.forEach(q=>q.detune.setTargetAtTime(q.type==='triangle'?700*v:(q===hold.x[0]?-6:6)+500*v,t,.05));
 const k=Math.floor(v*9);if(k>hold.n){hold.n=k;glass(r,t,N(PENTA[k]+12),.05+.006*k,.4,(k%2?1:-1)*.3,.6,.4)}}
for(const e of['pointerdown','touchend','click','keydown'])addEventListener(e,()=>{if(L&&(R||e==='click'||e==='touchend'))wake()},{capture:true,passive:true});
self.SFX={play,door,names:Object.keys(S),get level(){return L},set level(v){L=v;try{localStorage.setItem('jadwal-snd',String(v))}catch(e){}if(R)R.out.gain.setTargetAtTime(v*1.6,R.c.currentTime,.02)},
 render:(n,a,sec=3)=>{const c=new OfflineAudioContext(2,44100*sec,44100);S[n](rig(c,1),.01,a);return c.startRendering()}};
})();
