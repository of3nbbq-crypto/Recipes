// Runs Stockfish.js (GPLv3, see engine/COPYING.txt) in a worker inside the viewer's browser.
const SF={
  w:null,ready:null,chain:Promise.resolve(),kind:'',note:()=>{},
  async load(){
    return SF.ready||(SF.ready=(async()=>{
      SF.note('يجري تحميل المحرك لأول مرة…');
      try{
        const [js,wasm]=await Promise.all([fetch('engine/sf.js').then(r=>{if(!r.ok)throw 0;return r.text()}),fetch('engine/sf-wasm.json').then(r=>{if(!r.ok)throw 0;return r.json()})]);
        const pre=`{const s=atob("${wasm.b64}"),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);self.fetch=async()=>new Response(u,{headers:{"content-type":"application/wasm"}})}\n`;
        await SF.boot(URL.createObjectURL(new Blob([pre,js],{type:'text/javascript'})),25000);SF.kind='wasm'
      }catch(e){
        SF.w?.terminate();
        const js=await fetch('engine/sf-asm.js').then(r=>{if(!r.ok)throw new Error('engine');return r.text()});
        await SF.boot(URL.createObjectURL(new Blob([js],{type:'text/javascript'})),60000);SF.kind='asm'
      }
      SF.note('')
    })().catch(e=>{SF.ready=null;SF.note('');throw e}))},
  boot(url,ms){return new Promise((ok,no)=>{
    const w=SF.w=new Worker(url),t=setTimeout(()=>no(new Error('timeout')),ms);
    w.onerror=e=>{clearTimeout(t);no(e)};
    w.onmessage=e=>{if(e.data==='uciok'){clearTimeout(t);w.onmessage=null;w.onerror=null;w.postMessage('setoption name Hash value 16');ok()}};
    w.postMessage('uci')})},
  // Resolves to [{cp,mate,pv}], best first, from the side to move.
  go(fen,{nodes=40000,multi=1}={}){
    const run=async()=>{await SF.load();return new Promise((ok,no)=>{
      const L=[],w=SF.w,t=setTimeout(()=>{w.postMessage('stop')},30000),dead=setTimeout(()=>{SF.ready=null;w.terminate();no(new Error('engine timeout'))},45000);
      w.onmessage=e=>{const s=String(e.data);
        if(s.startsWith('info ')&&s.includes(' pv ')&&!s.includes('bound')){
          const k=+(s.match(/ multipv (\d+)/)?.[1]||1),c=s.match(/ score (cp|mate) (-?\d+)/);
          if(c)L[k-1]={mate:c[1]==='mate'?+c[2]:null,cp:c[1]==='cp'?+c[2]:(+c[2]>0?10000-+c[2]:-10000-+c[2]),pv:s.split(' pv ')[1].trim().split(' ')}}
        else if(s.startsWith('bestmove')){clearTimeout(t);clearTimeout(dead);w.onmessage=null;ok(L.filter(Boolean))}};
      w.postMessage('setoption name MultiPV value '+multi);w.postMessage('position fen '+fen);w.postMessage('go nodes '+nodes)})};
    const r=SF.chain.then(run,run);SF.chain=r.catch(()=>{});return r}
};
// Sounds are made in the browser, so there are no audio files. iPhones only allow audio to
// start from the END of a touch, and mute pages in silent mode unless they ask for "playback".
const SND={
  c:null,on:true,vol:.8,out:null,wet:null,stuck:0,
  up(){
    if(!SND.on)return;
    try{
      if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch{}
    try{
      if(SND.c&&SND.c.state!=='running'&&++SND.stuck>6){SND.c.close().catch(()=>{});SND.c=null}
      if(!SND.c){
        SND.stuck=0;const c=SND.c=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
        const m=SND.out=c.createGain(),k=c.createDynamicsCompressor();m.gain.value=SND.vol;k.threshold.value=-14;k.ratio.value=5;k.release.value=.12;m.connect(k).connect(c.destination);
        const n=c.sampleRate*.7|0,ir=c.createBuffer(2,n,c.sampleRate);for(let h=0;h<2;h++){const d=ir.getChannelData(h);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.6)}
        const v=c.createConvolver(),g=c.createGain();v.buffer=ir;g.gain.value=.55;(SND.wet=c.createGain()).gain.value=1;SND.wet.connect(v).connect(g).connect(m)}
      if(SND.c.state!=='running')SND.c.resume().then(()=>{SND.stuck=0}).catch(()=>{})
    }catch{}},
  setVol(v){SND.vol=v;if(SND.out)SND.out.gain.value=v},
  tone(f,{t=0,d=.2,g=.2,type='sine',to=0,wet=.25,a=.006}={}){const c=SND.c,o=c.createOscillator(),e=c.createGain(),s=c.currentTime+t+.005;o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);e.gain.setValueAtTime(.0001,s);e.gain.exponentialRampToValueAtTime(g,s+a);e.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(e).connect(SND.out);if(wet){const w=c.createGain();w.gain.value=wet;e.connect(w).connect(SND.wet)}o.start(s);o.stop(s+d+.03)},
  // A bell: a few inharmonic partials with shorter tails the higher they are.
  bell(f,t=0,g=.16,d=.7){[[1,1,1],[2.01,.35,.6],[3.02,.14,.4],[5.4,.05,.2]].forEach(([k,a,l])=>SND.tone(f*k,{t,d:d*l,g:g*a,wet:.5,a:.003}))},
  // Wood on wood: a short noise strike plus the resonances of a small block.
  wood(t=0,g=1,f=330){const c=SND.c,n=c.sampleRate*.035|0,b=c.createBuffer(1,n,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/n,5);
    const s=c.createBufferSource(),q=c.createBiquadFilter(),a=c.createGain(),w=c.createGain();s.buffer=b;q.type='lowpass';q.frequency.value=3400;a.gain.value=.55*g;w.gain.value=.22;s.connect(q).connect(a).connect(SND.out);a.connect(w).connect(SND.wet);s.start(c.currentTime+t+.005);
    const j=1+(Math.random()-.5)*.05;[[1,.42,.11],[2.57,.2,.06],[4.9,.09,.035]].forEach(([k,v,d])=>SND.tone(f*j*k,{t,d,g:v*g,wet:.12,a:.002}))},
  play(k,x=0){if(!SND.on||!SND.c)return;const W=SND.wood,T=SND.tone,B=SND.bell;try{({
    nav(){const f=[392,440,523.3,587.3,659.3][x]||523.3;T(f,{d:.18,g:.28,type:'triangle',wet:.45});T(f*2,{t:.025,d:.12,g:.09,wet:.5})},
    tap(){T(880,{d:.05,g:.15,to:620,wet:.12})},lift(){W(0,.35,520)},pick(){T(740,{d:.07,g:.18,to:880,wet:.2})},
    move(){W(0,1,300)},cap(){W(0,1.1,420);W(.045,.9,235)},castle(){W(0,.9,300);W(.13,1,265)},
    check(){W(0,1,330);B(740,.05,.12,.45);B(988,.14,.12,.6)},promo(){W(0,1,300);[523,659,784,1047].forEach((f,i)=>B(f,.05+i*.06,.1,.5))},
    good(){const r=Math.pow(2,Math.min(x,7)/12);[523.3,659.3,784].forEach((f,i)=>B(f*r,i*.075,.25,.6))},
    bad(){T(196,{d:.26,g:.22,type:'triangle',to:147});T(208,{d:.26,g:.12,type:'triangle',to:156})},
    stop(){T(330,{d:.18,g:.32,type:'triangle'});T(247,{t:.17,d:.32,g:.34,type:'triangle'})},
    win(){[523.3,659.3,784,1046.5,1318.5].forEach((f,i)=>B(f,i*.1,.26,1));[261.6,329.6,392].forEach(f=>T(f,{t:.4,d:1.1,g:.07,wet:.6,a:.05}))},
    lose(){[392,349.2,293.7].forEach((f,i)=>T(f,{t:i*.17,d:.4,g:.28,type:'triangle',wet:.5}))},
    up(){[392,523.3,659.3,784,1046.5,1318.5].forEach((f,i)=>B(f,i*.06,.22,.8))}
  })[k]?.()}catch{}}
};
