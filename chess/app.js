{
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const L=s=>`<bdi class="n" dir="ltr">${esc(s)}</bdi>`;
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays=(k,n)=>{const [y,m,d]=k.split('-').map(Number);return day(new Date(y,m-1,d+n))};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const app=$('#app'),still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- Saved state ----------
const KEY=DATA.key,GAP=[1,3,7,16,35,70];
const blank=()=>({v:1,t:0,cards:{},mine:[],reps:[],days:{},xp:0,rating:[],conv:{},open:{},set:{snd:true,vol:80,lock:true,name:DATA.me},plan:false,seenFile:''});
let S=blank(),store=null,saveT=0;
const fix=x=>{const b=blank();if(!x||typeof x!=='object')return b;for(const k in b)if(typeof x[k]===typeof b[k]&&Array.isArray(x[k])===Array.isArray(b[k])&&x[k]!==null)b[k]=x[k];b.set={...blank().set,...b.set};return b};
// Two devices can hold different progress: keep the newest record of each item.
function merge(a,b){
  const n=a.t>=b.t?a:b,o=n===a?b:a,m=fix(JSON.parse(JSON.stringify(n)));
  for(const k in o.cards)if(!m.cards[k]||o.cards[k].t>m.cards[k].t)m.cards[k]=o.cards[k];
  for(const f of['mine','reps']){const ids=new Set(m[f].map(x=>x.id));m[f].push(...o[f].filter(x=>!ids.has(x.id)))}
  for(const d in o.days){const x=m.days[d]||(m.days[d]={});for(const k in o.days[d])x[k]=Math.max(x[k]||0,o.days[d][k])}
  const r=new Map([...o.rating,...m.rating].map(x=>[x[0],x]));m.rating=[...r.values()].sort((x,y)=>x[0]<y[0]?-1:1);
  for(const f of['conv','open'])m[f]={...o[f],...m[f]};
  m.xp=Math.max(a.xp,b.xp);return m}
try{S=fix(JSON.parse(localStorage.getItem(KEY)))}catch{}
function save(){
  S.t=Date.now();S.mine=S.mine.slice(-250);S.reps=S.reps.slice(-80);
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}
  if(store){clearTimeout(saveT);saveT=setTimeout(()=>push(),1200)}}
let pushing=false,again=false;
async function push(){
  if(!store)return;if(pushing){again=true;return}pushing=true;
  try{await store.set({json:JSON.stringify(S),t:S.t})}catch{}
  pushing=false;if(again){again=false;push()}}
async function connect(){
  try{
    const [db,user]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);if(!db||!user)return;
    const id=await user.id();if(!id)return;
    const ref=db.collection('data/users/'+id).doc('progress'),snap=await ref.get();
    if(!snap.exists&&snap.metadata?.fromCache)return;
    if(snap.exists)S=merge(S,fix(JSON.parse(snap.data().json)));
    store=ref;SND.on=S.set.snd;SND.setVol(S.set.vol/100);try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}push();
    if(tab==='today'||(tab==='road'))render()
  }catch{}}
const today=()=>S.days[day()]||(S.days[day()]={});
const RANK=[[0,'بيدق'],[300,'حصان'],[900,'فيل'],[2000,'قلعة'],[4000,'وزير'],[8000,'ملك']],rank=x=>RANK.filter(r=>x>=r[0]).pop();
function bump(k,n=1,xp=0){
  const d=today(),was=doneCount(),r=rank(S.xp)[1];d[k]=(d[k]||0)+n;S.xp+=xp;d.xp=(d.xp||0)+xp;save();
  if(rank(S.xp)[1]!==r){SND.play('up');toast(`ترقية! صرت ${rank(S.xp)[1]}`)}
  else if(doneCount()>was&&doneCount()===4){SND.play('win');toast('أكملت تدريب اليوم كاملًا')}}
let toastT;function toast(s){$('.toast')?.remove();const e=document.createElement('div');e.className='toast';e.setAttribute('role','status');e.textContent=s;document.body.append(e);clearTimeout(toastT);toastT=setTimeout(()=>e.remove(),3200)}
function ask(html,btns){return new Promise(ok=>{
  const d=$('#dlg');d.innerHTML=html+`<div class="row">${btns.map((b,i)=>`<button data-i="${i}" class="${b[1]||''}">${b[0]}</button>`).join('')}</div>`;
  let done=false;const end=v=>{if(done)return;done=true;d.close();ok(v)};
  d.onclick=e=>{const b=e.target.closest('[data-i]');if(b)end(+b.dataset.i)};d.oncancel=e=>{e.preventDefault();end(-1)};d.showModal()})}

// ---------- Tasks ----------
const GOAL={puz:12,scan:10,open:1,game:1};
const doneCount=()=>Object.keys(GOAL).filter(k=>(today()[k]||0)>=GOAL[k]).length;
function streak(){let n=0,k=day();const ok=d=>{const x=S.days[d];return x&&(x.xp||0)>=40};if(!ok(k))k=addDays(k,-1);let rest=1,run=0;for(;;){if(ok(k)){n++;if(++run%7===0)rest=1}else if(rest&&n&&ok(addDays(k,-1)))rest=0;else break;k=addDays(k,-1)}return n}

// ---------- Board ----------
const ART={
p:'<path d="M22.5 7a6 6 0 0 1 4 10.500l2.500 2-2.500 2.500c.500 6 3 9.500 6.500 12.500v5.500h-21v-5.500c3.500-3 6-6.500 6.500-12.500L16 19.500l2.500-2a6 6 0 0 1 4-10.500z"/>',
r:'<path d="M11 7h5.500v4h3.500V7h5v4h3.500V7H34v9.500l-4 3V31l4 4v5H11v-5l4-4V19.500l-4-3z"/><path class="n" d="M15 19.500h15M15 31h15"/>',
n:'<path d="M12 40c0-9 9-11 9-18.500-3 .500-5 4-8.500 5-3 .500-5.500-2.500-4.500-5.500L13.500 12l.500-6 5 3.500C30 9 36 18 35 40z"/><path class="n" d="M25 14c5 4 6 11 5.500 21"/><circle class="e" cx="17" cy="15.500" r="1.500"/>',
b:'<path d="M22.500 9.500c6 4 9 9 9 14 0 4-2 6-4 7.500l1.500 4h6v5H10v-5h6l1.500-4c-2-1.500-4-3.500-4-7.500 0-5 3-10 9-14z"/><circle cx="22.500" cy="7" r="2.800"/><path class="n" d="M22.500 16v9M18.500 20h8M17.500 31h10"/>',
q:'<path d="M8.500 13l6 9 1.500-13 6.500 12L29 9l1.500 13 6-9L33 32l1 3.500V40H11v-4.500l1-3.500z"/><circle cx="8.500" cy="12" r="2.300"/><circle cx="16" cy="8" r="2.300"/><circle cx="29" cy="8" r="2.300"/><circle cx="36.500" cy="12" r="2.300"/><path class="n" d="M12.500 32h20"/>',
k:'<path d="M21 3h3v3h3v3h-3v5h-3V9h-3V6h3z"/><path d="M22.500 16c5-5 13.500-3 12.500 4.500-.500 5-4 7.500-4.500 11.500l1.500 3v5H13v-5l1.500-3c-.500-4-4-6.500-4.500-11.500C9 13 17.500 11 22.500 16z"/><path class="n" d="M22.500 16v12M14.500 32h16"/>'};
const pic=c=>{const w=isW(c),l=w?'#0a100d':'#dcebe1';return `<svg viewBox="0 0 45 45" aria-hidden="true" fill="${w?'#fff':'#0a100d'}" stroke="${w?'#0a100d':'#dcebe1'}" stroke-width="${w?1.7:1.1}" stroke-linejoin="round" stroke-linecap="round">${ART[c.toLowerCase()].replaceAll('class="n"',`fill="none" stroke="${l}"`).replaceAll('class="e"',`fill="${l}" stroke="none"`)}</svg>`};
class Board{
  constructor(el,o={}){
    Object.assign(this,{flip:false,free:false,pick:null,onMove:null,sel:-1,ms:[],last:null,cls:{},arrows:[]},o);this.p=newPos();
    el.innerHTML='<div class="bw"><div class="frame"><div class="bd" role="group" aria-label="رقعة الشطرنج">'+'<button class="sq" type="button"></button>'.repeat(64)+'</div><svg class="arr" viewBox="0 0 8 8" aria-hidden="true"></svg></div></div>';
    this.el=el;this.c=$$('.sq',el);const bd=$('.bd',el);let drag=null,fresh=-1;
    const at=e=>{const c=e.target.closest?.('.sq');return c?this.at(this.c.indexOf(c)):-1};
    bd.addEventListener('click',e=>{const s=at(e);if(s<0)return;if(fresh===s){fresh=-1;return}fresh=-1;this.tap(s)});
    bd.addEventListener('pointerdown',e=>{fresh=-1;if(e.pointerType!=='mouse'||e.button||!this.free||this.pick)return;const s=at(e);if(s<0||!mine(this.p.b[s],this.p.w))return;if(this.sel!==s){this.tap(s);fresh=s}const c=this.c[this.at(s)];drag={c,s,x:e.clientX,y:e.clientY};bd.setPointerCapture?.(e.pointerId)});
    bd.addEventListener('pointermove',e=>{if(!drag)return;const g=$('svg',drag.c);if(g){g.style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px)`;drag.c.style.zIndex=5}});
    const drop=e=>{if(!drag)return;const d=drag;drag=null;d.c.style.zIndex='';const g=$('svg',d.c);if(g)g.style.transform='';const c=e.type==='pointerup'&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq'),i=c?this.c.indexOf(c):-1,s=i<0?-1:this.at(i);
      if(s===d.s){if(fresh<0)return;fresh=-1;this.skip=true;setTimeout(()=>this.skip=false,0)}else{fresh=-1;this.skip=true;setTimeout(()=>this.skip=false,0);if(this.ms.some(m=>m.t===s)){this.dropped=true;this.tap(s,true);setTimeout(()=>this.dropped=false,60)}}};
    bd.addEventListener('pointerup',drop);bd.addEventListener('pointercancel',drop);this.draw()}
  at(i){return this.flip?63-i:i}
  set(p,o={}){this.p=p;this.sel=-1;this.ms=[];this.last=null;this.cls={};this.arrows=[];Object.assign(this,o);this.draw();if(this.last&&!this.dropped&&!still())this.slide(this.last);this.dropped=false}
  slide(m){const go=(f,t)=>{const g=$('svg',this.c[this.at(t)]);if(!g||!g.animate)return;const a=this.at(f),b=this.at(t),n=100/.92;this.c[b].style.zIndex=4;const k=g.animate([{transform:`translate(${((a&7)-(b&7))*n}%,${((a>>3)-(b>>3))*n}%)`},{transform:'none'}],{duration:170,easing:'cubic-bezier(.2,.8,.3,1)'});k.onfinish=k.oncancel=()=>{this.c[b].style.zIndex=''}};
    if(this.p.b[m.t]==='.')return;go(m.f,m.t);if(m.cs)go(m.cs==='k'?m.t+1:m.t-2,m.cs==='k'?m.t-1:m.t+1)}
  async tap(s,force){
    if(this.skip&&!force)return;if(this.pick){this.pick(s);return}if(!this.free)return;
    const ms=this.ms.filter(m=>m.t===s);
    if(ms.length){let m=ms[0];if(m.pr){const i=await ask('<h3>إلى ماذا يترقى البيدق؟</h3>',ms.map(x=>[pic(this.p.w?x.pr.toUpperCase():x.pr)]));if(i<0)return;m=ms[i]}this.sel=-1;this.ms=[];this.onMove?.(m);return}
    if(mine(this.p.b[s],this.p.w)&&s!==this.sel){this.sel=s;this.ms=legal(this.p).filter(m=>m.f===s);SND.play('lift')}else{this.sel=-1;this.ms=[]}this.draw()}
  draw(){
    const p=this.p,ks=check(p)?p.b.indexOf(p.w?'K':'k'):-1;
    this.c.forEach((c,i)=>{const s=this.at(i),z=p.b[s],g=this.ms.find(m=>m.t===s);
      c.className='sq'+(((s>>3)+s)&1?' d':'')+(this.last&&(this.last.f===s||this.last.t===s)?' last':'')+(s===ks?' chk':'')+(s===this.sel?' sel':'')+(this.cls[s]?' '+this.cls[s]:'')+(g?' can'+(g.cap?' cap':''):'');
      c.innerHTML=(z==='.'?'':pic(z))+(i%8===0?`<i class="r">${sqn(s)[1]}</i>`:'')+(i>55?`<i class="f">${sqn(s)[0]}</i>`:'');
      c.setAttribute('aria-label',sqn(s)+(z==='.'?'':' '+AR[z.toLowerCase()][0]+(isW(z)?' أبيض':' أسود')))});
    const xy=s=>{const i=this.flip?63-s:s;return[(i&7)+.5,(i>>3)+.5]};
    $('.arr',this.el).innerHTML=this.arrows.map(([f,t,c])=>{const [a,b]=xy(f),[x,y]=xy(t),d=Math.hypot(x-a,y-b),u=(x-a)/d,v=(y-b)/d,X=x-u*.3,Y=y-v*.3;return `<path d="M${a} ${b}L${X} ${Y}" stroke="${c}" stroke-width=".16" opacity=".85"/><path d="M${x} ${y}L${X-v*.22} ${Y+u*.22}L${X+v*.22} ${Y-u*.22}z" fill="${c}" opacity=".9"/>`}).join('')}
  sound(p,m){const q=make(p,m);SND.play(m.pr?'promo':check(q)?'check':m.cap?'cap':m.cs?'castle':'move')}
  async run(p,sans,{ms=750}={}){ // plays a line; a newer run or set cancels it
    const id=this.rid=(this.rid||0)+1;this.set(p);for(const s of sans){await new Promise(r=>setTimeout(r,ms));if(this.rid!==id||!this.el.isConnected)return false;const m=bySan(this.p,s);if(!m)return false;this.sound(this.p,m);const q=make(this.p,m);this.set(q,{last:m})}return true}
}
const lineHtml=(p,sans,n=1)=>{let o='',w=p.w,k=n;for(const [i,s] of sans.entries()){o+=`<span>${w?k+'. ':i===0?k+'… ':''}${esc(s)}</span>`;if(!w)k++;w=!w}return `<div class="line">${o}</div>`};
const feel=(cp)=>{const a=Math.abs(cp),g=cp>0;if(a>=9000)return g?'كش مات قسري لك':'كش مات قسري عليك';if(a>=500)return g?'أنت فائز بوضوح':'أنت خاسر بوضوح';if(a>=200)return g?'تفوق كبير لك':'تفوق كبير للخصم';if(a>=70)return g?'أفضلية لك':'أفضلية للخصم';return'متعادل تقريبًا'};

// ---------- Navigation ----------
const KING='<path d="M21 3h3v3h3v3h-3v5h-3V9h-3V6h3z"/><path d="M22.5 16c5-5 13.5-3 12.5 4.500-.5 5-4 7.500-4.500 11.500l1.500 3v5H13v-5l1.500-3c-.5-4-4-6.500-4.500-11.500C9 13 17.500 11 22.500 16z"/>';
const TABS=[['today','اليوم','<path d="M4 11l8-7 8 7v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM9.500 16.500h5"/>'],['games','مبارياتي','<path d="M5 20v-7M12 20V4M19 20v-10"/>'],['train','تدرّب','<path d="M12 3v18M3 12h18M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400"/>'],['play','العب','<path d="M7 4.500l12 7.500-12 7.500z"/>'],['road','طريقي','<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>']];
$('#nav').innerHTML=TABS.map(t=>`<button data-go="${t[0]}" class="${t[0]==='train'?'mid':''}"><svg viewBox="0 0 24 24" aria-hidden="true">${t[2]}</svg>${t[1]}</button>`).join('');
let tab='today',sub='',B=null,live=0;
function go(t,s=''){live++;tab=t;sub=s;B=null;if(!DATA.solo&&location.hash.slice(1)!==t)history.replaceState(null,'','#'+t);render();scrollTo(0,0);if(!still())app.animate?.([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.3,1)'})}
function render(){$$('#nav button').forEach(b=>b.dataset.go===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));({today:vToday,train:vTrain,games:vGames,play:vPlay,road:vRoad})[tab]()}
for(const e of['pointerup','touchend','click','keydown'])addEventListener(e,()=>SND.up(),{capture:true,passive:true});
addEventListener('click',e=>{const b=e.target.closest('button,summary');if(!b||b.disabled||b.classList.contains('sq'))return;const n=$$('#nav button').indexOf(b);n>=0?SND.play('nav',n):SND.play('tap')},true);
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){const [t,s]=g.dataset.go.split('/');go(t,s||'')}const a=e.target.closest('[data-a]');if(a)ACT[a.dataset.a]?.(a.dataset.x,a)});
const ACT={};
const wrap=(h,t='')=>`<div class="wrap stack">${t?`<h2>${t}</h2>`:''}${h}</div>`;

// ---------- Today ----------
const RULES=DATA.rules;
const rate=()=>S.rating.length?S.rating[S.rating.length-1][1]:DATA.rapid[DATA.rapid.length-1][1];
const goals=k=>{const d=S.days[k];return d?Object.keys(GOAL).filter(g=>(d[g]||0)>=GOAL[g]).length:0},part=k=>{const d=S.days[k];return d?Object.keys(GOAL).reduce((s,g)=>s+Math.min(1,(d[g]||0)/GOAL[g]),0)/4:0};
const wd=k=>new Date(k+'T12:00').toLocaleDateString('ar',{weekday:'short'}).replace(/^ال/,'');
const plural=(n,one,two,few,many)=>n===1?one:n===2?two:n>2&&n<11?`${n} ${few}`:`${n} ${many}`;
function vToday(){
  const d=today(),r=rate(),due=dueCards().length,k=streak(),t0=day(),cards=Object.values(S.cards),n=cards.reduce((s,c)=>s+c.n,0),ok=cards.reduce((s,c)=>s+c.r,0);
  const T=[['puz','مواقف من مبارياتك',due?`${due} للمراجعة، والباقي جديد. جد النقلة التي فاتتك.`:'أخطاؤك أنت، لا ألغاز عشوائية. جد النقلة التي فاتتك.','train/puz','10 دقائق','تكتيك'],['scan','عين الصقر','عشر رقع سريعة: أي قطعك يستطيع الخصم ربحها؟','train/scan','4 دقائق','انتباه'],['open','خط من الذاكرة','العب خطًا افتتاحيًا كاملًا بلا أي خطأ.','train/open','4 دقائق','افتتاح'],['game','مباراة ثم تحليل','العب 10 دقائق في Chess.com، ثم حللها هنا.','games','25 دقيقة','تطبيق']];
  const next=T.find(([a])=>(d[a]||0)<GOAL[a]),week=[...Array(7)].map((_,i)=>addDays(t0,i-6)),pct=Math.round(week.reduce((s,x)=>s+part(x),0)/7*100);
  app.innerHTML=`<div class="wrap stack"><div class="top"><div class="brand"><i><svg viewBox="5 0 35 43" aria-hidden="true">${KING}</svg></i>${esc(DATA.club)}</div><span class="chip">Rapid <bdi dir="ltr">${r} → 1500</bdi></span></div>
  <div class="days" aria-label="أيام التدريب">${[-3,-2,-1,0,1,2,3].map(o=>{const x=addDays(t0,o);return `<div class="${o===0?'now':o>0?'fut':''}" style="transform:translateY(${o*o*2.200}px)"><i style="--p:${part(x)*100}%">${+x.slice(8)}</i>${wd(x)}</div>`}).join('')}</div>
  <div class="stack cols" style="align-items:start"><section class="stack">
  <div class="panel rec"><div class="king"><svg viewBox="5 0 35 43" aria-hidden="true">${KING}</svg></div><span class="chip">${next?'تدريبك التالي':'اكتمل اليوم'}</span><h2>${next?next[1]:'أحسنت، انتهى تدريب اليوم'}</h2><p class="mut">${next?next[2]:'الراحة جزء من التعلّم. ارجع غدًا لمراجعة ما أخطأت فيه.'}</p>${next?`<div class="meta"><span>نحو ${next[4]}</span><span>${next[5]}</span></div>`:''}<button class="go" data-go="${next?next[3]:'train'}">${next?'ابدأ الآن':'تدريب إضافي'}</button></div>
  <div class="panel row" style="justify-content:space-between"><div><span class="mut">إنجاز أسبوعك</span><div class="big"><bdi dir="ltr">${pct}%</bdi></div></div><div class="week">${week.map(x=>`<div><b style="--h:${Math.round(part(x)*100)}%"></b>${wd(x).slice(0,1)}</div>`).join('')}</div></div>
  <div class="panel three"><div><b>${plural(k,'يوم','يومان','أيام','يومًا')}</b><span>سلسلتك</span></div><div><b>${rank(S.xp)[1]}</b><span>${S.xp} نقطة</span></div><div><b><bdi dir="ltr">${n?Math.round(ok/n*100)+'%':'—'}</bdi></b><span>صحيح من أول مرة</span></div></div></section>
  <section class="stack"><div class="panel"><h3>خطة اليوم</h3>${T.map(([a,t,,g])=>{const c=Math.min(d[a]||0,GOAL[a]),f=c>=GOAL[a];return `<div class="task ${f?'done':''}"><i style="--p:${c/GOAL[a]*100}%">${f?'✓':`<bdi dir="ltr">${c}/${GOAL[a]}</bdi>`}</i><div>${t}</div><button data-go="${g}" aria-label="${f?'المزيد من':'ابدأ'} ${t}">${f?'المزيد':'ابدأ'}</button></div>`}).join('')}</div>
  <div class="panel"><span class="mut">قاعدة اليوم</span><p style="font-size:20px">${ltrRule(RULES[Math.floor(new Date(t0+'T12:00').getTime()/864e5)%RULES.length])}</p></div>
  <details class="panel" style="border-bottom:1px solid #ffffff0d"><summary>اتفاق ما قبل المباراة</summary><ul style="margin:8px 0 0;padding-inline-start:20px"><li>إذا انتهى الافتتاح، فسأفكر 10 ثوانٍ على الأقل في كل نقلة.</li><li>إذا أردت لمس قطعة، فسأبحث أولًا عن كشوف الخصم وأخذاته وتهديداته.</li><li>إذا كنت فائزًا، فسأبادل القطع وأحذر الخنق.</li></ul></details></section></div></div>`}
const ltrRule=s=>esc(s).replace(/(1\.\.\.d5|Nf3|d5)/g,x=>`<bdi dir="ltr">${x}</bdi>`);

// ---------- Cards (spaced review) ----------
const all=()=>[...S.mine,...DATA.puz];
const card=id=>S.cards[id];
const dueCards=()=>all().filter(x=>card(x.id)&&card(x.id).d<=day()).sort((a,b)=>card(a.id).d<card(b.id).d?-1:1);
function mix(a){const g={};for(const x of a)(g[x.k]||(g[x.k]=[])).push(x);const o=[];while(Object.keys(g).length)for(const k of shuffle(Object.keys(g))){o.push(g[k].shift());if(!g[k].length)delete g[k]}return o}
function session(kind){
  const f=x=>!kind||x.k===kind,due=dueCards().filter(f).slice(0,15),fresh=all().filter(x=>!card(x.id)&&f(x));
  const own=fresh.filter(x=>S.mine.includes(x)),base=mix(fresh.filter(x=>!own.includes(x)).sort((a,b)=>a.v-b.v).slice(0,40));
  let q=mix([...due,...[...own,...base].slice(0,Math.max(4,12-due.length))]);
  if(!q.length)q=shuffle(all().filter(f)).slice(0,12);return q}
function grade(id,ok){const c=S.cards[id]||{b:-1,n:0,r:0};c.n++;if(ok){c.r++;c.b=Math.min(c.b+1,GAP.length-1)}else c.b=0;c.d=addDays(day(),ok?GAP[c.b]:1);c.t=Date.now();S.cards[id]=c}
const KIND={m:['كش مات','ابحث عن كل الكشوف. هناك كش مات قسري.'],f:['قطعة بلا حماية كافية','عدّ المهاجمين والمدافعين: توجد قطعة يمكنك ربحها بالأخذ.'],d:['احمِ قطعك','في المباراة خسرت مادة هنا. ما الذي يهدده الخصم؟ جد النقلة التي تحل المشكلة.'],t:['تكتيك','ابحث عن نقلة قوية: كش، أو أخذ، أو تهديد مزدوج.'],q:['أفضل نقلة','نقلة واحدة أفضل من غيرها بوضوح. قارن المرشحات قبل أن تختار.']};

// ---------- Train ----------
function vTrain(){
  if(sub==='puz'||sub.startsWith('puz-'))return puzStart(sub.slice(4));if(sub==='scan')return scanStart();if(sub==='open')return openList();if(sub.startsWith('line-'))return openRun(sub.slice(5));
  const n={};for(const x of all())n[x.k]=(n[x.k]||0)+1;const learned=all().filter(x=>card(x.id)?.b>=2).length;
  app.innerHTML=wrap(`<div class="stack cols"><section class="panel"><h3>مواقف من مبارياتك</h3><p>${all().length} موقفًا أخطأت فيها، وفي كل منها نقلة واحدة أفضل بوضوح. ثبّتَّ منها ${learned}.</p><div class="row"><button class="go" data-go="train/puz">جلسة مختلطة</button></div><p class="mut">أو ركّز على نوع واحد:</p><div class="row">${Object.keys(KIND).filter(k=>n[k]).map(k=>`<button data-go="train/puz-${k}">${KIND[k][0]} (${n[k]})</button>`).join('')}</div></section>
  <section class="panel"><h3>عين الصقر</h3><p>رقعة من مبارياتك، وعليك أن ترى كل قطعة لك يستطيع الخصم ربحها. هذا من أكثر أخطائك تكرارًا.</p><button class="go" data-go="train/scan">ابدأ 10 رقع</button></section>
  <section class="panel"><h3>افتتاحياتك</h3><p>${OPEN.length} خطًا فقط، مبنية على ما تلعبه فعلًا: Scotch بالأبيض، والفرنسي وe6 بالأسود.</p><button class="go" data-go="train/open">اختر خطًا</button></section>
  <section class="panel"><h3>حوّل التفوق إلى فوز</h3><p>${DATA.conv.length} مواقف كنت فائزًا فيها ولم تفز. أعد لعبها ضد المحرك.</p><button class="go" data-go="play/conv">العبها</button></section></div>`,'التمارين')}

let P=null;
const seatHtml=(title,extra='')=>`<div class="wrap"><div class="two"><div><div id="board"></div><div class="lock" id="lock" hidden><i></i></div></div><section class="stack" id="side"><h2>${title}</h2>${extra}</section></div></div>`;
function puzStart(kind){P={q:session(kind),i:0,ok:0,done:0,kind,log:[],combo:0};if(!P.q.length){app.innerHTML=wrap('<p>لا توجد مواقف من هذا النوع بعد.</p>','التمارين');return}
  app.innerHTML=seatHtml('<span id="pt"></span>','<div class="dots" id="pd" aria-hidden="true"></div><p class="say" id="pm" aria-live="polite"></p><div id="pb" class="stack"></div><div class="row" id="pc"></div>');B=new Board($('#board'));puzShow()}
const puzDots=()=>{$('#pd').innerHTML=P.q.map((_,i)=>`<i class="${P.log[i]===1?'y':P.log[i]===0?'x':i===P.i?'c':''}"></i>`).join('')};
function puzShow(){
  const x=P.q[P.i];P.x=x;P.pos=fromFen(x.f);P.tries=0;P.hint=false;P.step=0;P.over=false;P.line=null;P.t0=Date.now();
  B.rid=(B.rid||0)+1;B.set(P.pos,{flip:!P.pos.w,free:false,onMove:puzMove});
  $('#pt').textContent=`موقف ${P.i+1} من ${P.q.length}`;puzDots();$('#pm').className='say';$('#pm').textContent=`أنت ${P.pos.w?'الأبيض':'الأسود'}، والدور لك. جد أفضل نقلة.`;
  $('#pb').innerHTML=`<p class="mut">${card(x.id)?'مراجعة لموقف رأيته سابقًا.':x.own?'من مباراة حللتها هنا.':'من مباراة لك في '+L(x.d)+'.'} افحص بالترتيب: كش، ثم أخذ، ثم تهديد.</p>`;
  $('#pc').innerHTML='<button data-a="hint">تلميح</button><button data-a="reveal">أرني الحل</button>';lock(()=>{B.free=true})}
function lock(fn){const l=$('#lock'),id=++live;if(!S.set.lock){l.hidden=true;fn();return}l.hidden=false;const i=$('i',l),t0=Date.now(),ms=5000;
  (function f(){if(id!==live||!l.isConnected)return;const k=(Date.now()-t0)/ms;i.style.width=Math.max(0,100-k*100)+'%';if(k<1)setTimeout(f,60);else{l.hidden=true;SND.play('pick');fn()}})()}
ACT.hint=()=>{if(!P||P.over)return;P.hint=true;$('#pb').innerHTML=`<p>${KIND[P.x.k][1]}</p>`};
ACT.reveal=()=>{if(P&&!P.over){P.tries=9;puzEnd(false)}};
function puzMove(m){
  const x=P.x,u=uci(m),q=make(P.pos,m);let good;
  if(P.step===0){good=!!x.s[u];if(good)P.line=x.s[u]}
  else good=check(q)&&!legal(q).length;
  if(x.k==='m'&&check(q)&&!legal(q).length)good=true;
  if(!good){P.tries++;SND.play('bad');B.set(P.pos,{free:true});const w=$('.bw');w.classList.remove('shake');void w.offsetWidth;w.classList.add('shake');
    if(P.tries>=2)return puzEnd(false);const fast=Date.now()-P.t0<8000;
    $('#pm').className='say no';$('#pm').textContent=fast?'ليست هي، وقد أجبت بسرعة. عدّ إلى خمسة وافحص رد الخصم.':'ليست هي. ماذا سيفعل الخصم بعدها؟';ACT.hint();return}
  B.sound(P.pos,m);const mate=check(q)&&!legal(q).length;
  if(x.k==='m'&&!mate&&P.line&&P.line.length>=3&&P.step===0){
    P.pos=q;B.set(q,{last:m,free:false});P.step=1;$('#pm').className='say ok';$('#pm').textContent='صحيح. الخصم يرد…';const id=++live;
    setTimeout(()=>{if(id!==live)return;const r=bySan(q,P.line[1]);B.sound(q,r);P.pos=make(q,r);B.set(P.pos,{last:r,free:true});$('#pm').textContent='الآن أنهِها: كش مات في نقلة.'},800);return}
  P.pos=q;B.set(q,{last:m,free:false});puzEnd(true)}
function puzEnd(ok){
  const x=P.x,p=fromFen(x.f),first=ok&&P.tries===0&&!P.hint;P.over=true;live++;$('#lock').hidden=true;
  if(!P.again?.has(x)){grade(x.id,first);P.done++;if(first)P.ok++;bump('puz',1,first?10:3)}
  if(!first&&!P.again?.has(x)){(P.again||(P.again=new Set())).add(x);P.q.push(x)}
  const best=Object.keys(x.s)[0],line=x.s[best],bm=byUci(p,best),gm=byUci(p,x.g);
  P.log[P.i]=first?1:0;P.combo=first?P.combo+1:0;puzDots();if(ok)setTimeout(()=>SND.play('good',Math.max(0,P.combo-1)),130);else SND.play('stop');$('#pm').className='say '+(ok?'ok':'no');$('#pm').innerHTML=ok?(first?(P.combo>2?`${P.combo} متتالية من أول محاولة!`:'ممتاز، من أول محاولة.'):'صحيح. سيعود إليك هذا الموقف قريبًا.'):`الحل: ${say(p,bm)}.`;
  if(!ok)B.set(p,{cls:{[bm.f]:'good',[bm.t]:'good'},free:false,arrows:[[bm.f,bm.t,'#ff9f1c']]});
  $('#pb').innerHTML=`<div class="panel stack"><div><b>${KIND[x.k][0]}: ${say(p,bm)}</b>${lineHtml(p,line,x.n)}</div>
   <div><b>ما لعبته في المباراة: ${gm?say(p,gm):''}</b>${gm?lineHtml(p,[san(p,gm),...x.r],x.n):''}<p class="mut">قبل نقلتك: ${feel(x.e[0])}. بعدها: ${feel(x.e[1])}.${x.r.length?' السطر يبيّن أقوى رد للخصم.':''}</p></div>
   <div class="row"><button data-a="showBest">▶ شاهد الحل</button><button data-a="showMine">▶ شاهد ما حدث</button>${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener">المباراة</a>`:''}</div></div>`;
  $('#pc').innerHTML=`<button class="go" data-a="next">${P.i+1<P.q.length?'التالي':'إنهاء الجلسة'}</button>`}
ACT.showBest=()=>{const x=P.x;B.free=false;B.run(fromFen(x.f),Object.values(x.s)[0])};
ACT.showMine=()=>{const x=P.x,p=fromFen(x.f),m=byUci(p,x.g);if(m){B.free=false;B.run(p,[san(p,m),...x.r])}};
ACT.next=()=>{if(++P.i<P.q.length)return puzShow();SND.play('win');
  app.innerHTML=wrap(`<p class="big"><bdi dir="ltr">${P.ok} / ${P.done}</bdi></p><p>حللتها من أول محاولة بلا تلميح. ما أخطأت فيه يعود غدًا، وما أصبته يعود بعد فترة أطول في كل مرة.</p><div class="row"><button class="go" data-go="today">خطة اليوم</button><button data-a="morePuz">جلسة أخرى</button></div>`,'انتهت الجلسة')};
ACT.morePuz=()=>go('train',P?.kind?'puz-'+P.kind:'puz');

// Hawk eye
let E=null;
function scanStart(){E={q:shuffle(DATA.scan).slice(0,10),i:0,ok:0,ms:0};app.innerHTML=seatHtml('عين الصقر <span id="en"></span>','<p class="say" id="em" aria-live="polite"></p><div id="eb"></div><div class="row" id="ec"></div>');B=new Board($('#board'));scanShow()}
function scanShow(){const [f,u]=E.q[E.i],p=fromFen(f);E.p=p;E.ans=loose(p);E.sel=new Set();E.t0=Date.now();E.over=false;
  const last=u?{f:sqi(u.slice(0,2)),t:sqi(u.slice(2,4))}:null;
  B.set(p,{flip:p.w,free:false,last,pick:s=>{if(E.over||!mine(p.b[s],!p.w)||'pPkK'.includes(p.b[s]))return;E.sel.has(s)?E.sel.delete(s):E.sel.add(s);SND.play('pick');scanMark()}});
  $('#en').textContent=`${E.i+1}/${E.q.length}`;$('#em').className='say';$('#em').textContent=`أنت ${p.w?'الأسود':'الأبيض'} ولعبت للتو. أي من قطعك يستطيع الخصم ربحها الآن؟`;
  $('#eb').innerHTML='<p class="mut">اضغط على كل قطعة سائبة، دون البيادق. نحسب الربح بتتابع الأخذ على المربع نفسه: مثلًا فيل مقابل حصان ليس ربحًا. قد لا توجد أي قطعة.</p>';scanMark()}
const sqi=s=>'abcdefgh'.indexOf(s[0])+8*(8-+s[1]);
function scanMark(){B.cls={};for(const s of E.sel)B.cls[s]='pick';B.draw();$('#ec').innerHTML=`<button class="go" data-a="scanOk">${E.sel.size?`تأكيد (${E.sel.size})`:'كل قطعي بأمان'}</button>`}
ACT.scanOk=()=>{if(!E||E.over)return;E.over=true;const t=Date.now()-E.t0;E.ms+=t;const a=new Set(E.ans),ok=a.size===E.sel.size&&[...a].every(s=>E.sel.has(s));
  B.cls={};for(const s of E.sel)if(!a.has(s))B.cls[s]='badq';for(const s of a)B.cls[s]='good';
  B.arrows=[...a].map(s=>{const m=legal(E.p).filter(m=>m.t===s&&m.cap).sort((x,y)=>see(E.p,y)-see(E.p,x))[0];return[m.f,m.t,'#e0301e']});B.pick=()=>{};B.draw();
  if(ok)E.ok++;SND.play(ok?'good':'bad');bump('scan',1,ok?5:1);$('#em').className='say '+(ok?'ok':'no');
  $('#em').textContent=ok?(a.size?'رأيتها كلها.':'صحيح، كل قطعك بأمان.'):a.size?`السائب: ${[...a].map(s=>AR[E.p.b[s].toLowerCase()][0]+' \u2066'+sqn(s)+'\u2069').join('، ')}.`:'كلها كانت محمية. لا تخف من كل هجوم: عدّ المدافعين.';
  $('#ec').innerHTML=`<button class="go" data-a="scanNext">${E.i+1<E.q.length?'التالي':'النتيجة'}</button>`};
ACT.scanNext=()=>{if(++E.i<E.q.length)return scanShow();SND.play('win');app.innerHTML=wrap(`<p class="big"><bdi dir="ltr">${E.ok} / ${E.q.length}</bdi></p><p>متوسط الوقت ${(E.ms/E.q.length/1000).toFixed(1)} ثانية للرقعة. الدقة أولًا، ثم السرعة: الهدف 9 من 10 في أقل من 8 ثوانٍ.</p><div class="row"><button class="go" data-go="today">خطة اليوم</button><button data-go="train/scan">عشر رقع أخرى</button></div>`,'عين الصقر')};

// Openings
let O=null;
function openList(){const li=w=>OPEN.filter(o=>o.w===w).map(o=>{const s=S.open[o.id];return `<div class="gm"><b>${s?.ok?'✓':w?'♔':'♚'}</b><div><b>${ltrMix(o.n)}</b><div class="mut">${ltrMix(o.why)}</div></div><div class="row"><button data-go="train/line-L${o.id}">تعلّم</button><button class="${s?.ok?'':'go'}" data-go="train/line-T${o.id}">اختبرني</button></div></div>`}).join('');
  app.innerHTML=wrap(`<div class="stack cols" style="align-items:start"><section><h3>بالأبيض</h3>${li(true)}</section><section><h3>بالأسود</h3>${li(false)}</section></div><p class="mut">تعلّم الفكرة لا الحفظ فقط. في مستواك تنتهي النظرية بسرعة، ويبدأ التكتيك.</p>`,'افتتاحياتك')}
const ltrMix=s=>String(s).replace(/[&<>]/g,'').replace(/(?:\d\.{1,3})?[A-Za-z](?:[A-Za-z0-9.+#-]*[A-Za-z0-9+#])?(?: (?:\d\.{1,3})?[A-Za-z](?:[A-Za-z0-9.+#-]*[A-Za-z0-9+#])?)*/g,x=>`<bdi dir="ltr">${x}</bdi>`);
function openRun(k){const test=k[0]==='T',o=OPEN.find(x=>x.id===k.slice(1));if(!o)return openList();O={o,test,i:0,slips:0,p:newPos()};
  app.innerHTML=seatHtml(ltrMix(o.n),'<p class="say" id="om" aria-live="polite"></p><p id="ow"></p><div id="ol"></div><div class="row" id="oc"></div>');B=new Board($('#board'),{flip:!o.w,onMove:openMove});openStep()}
function openStep(msg=''){
  const {o,test,p,i}=O,st=o.st[i],id=++live;$('#ol').innerHTML=lineHtml(newPos(),o.st.slice(0,i).map(s=>s.s));
  $('#oc').innerHTML=`<button data-go="train/line-${test?'L':'T'}${o.id}">${test?'تعلّم الخط':'اختبرني'}</button><button data-go="train/open">كل الخطوط</button>`;
  if(!st){B.free=false;const clean=test&&!O.slips;if(clean){S.open[o.id]={ok:1,t:Date.now()};bump('open',1,20)}setTimeout(()=>SND.play(clean?'win':'good'),160);$('#om').className='say ok';$('#om').textContent=clean?'خط نظيف من الذاكرة.':test?`انتهى الخط مع ${O.slips} خطأ. أعده حتى يصبح نظيفًا.`:'هذا كل الخط. الآن اختبر نفسك.';$('#ow').innerHTML=msg;
    $('#oc').insertAdjacentHTML('afterbegin',`<button class="go" data-a="openPlay">أكمل من هنا ضد المحرك</button>`);return}
  if(p.w!==o.w){B.free=false;$('#om').className='say';$('#om').textContent='الخصم يرد…';$('#ow').innerHTML=msg;setTimeout(()=>{if(id!==live)return;const m=bySan(p,st.s);B.sound(p,m);O.p=make(p,m);O.i++;B.set(O.p,{last:m,free:false});openStep(msg)},900);return}
  B.free=true;const m=bySan(p,st.s);$('#om').className='say';
  if(!test||O.show){$('#om').innerHTML=`العب ${say(p,m)}`;$('#ow').innerHTML=ltrMix(st.why);B.arrows=[[m.f,m.t,'#ff9f1c']];B.draw()}else{$('#om').textContent='دورك. ما النقلة التالية؟';$('#ow').innerHTML=msg}}
function openMove(m){const {o,p,i}=O,want=bySan(p,o.st[i].s);
  if(uci(m)!==uci(want)){O.slips++;O.show=true;SND.play('bad');B.set(p,{free:true});openStep();$('#om').insertAdjacentHTML('afterbegin','ليست نقلة هذا الخط. ');return}
  O.show=false;B.sound(p,m);O.p=make(p,m);O.i++;B.set(O.p,{last:m,free:false});openStep(O.test?ltrMix(o.st[i].why):'')}
ACT.openPlay=()=>{const p=O.p,w=O.o.w;go('play');startGame({p,me:w,lv:'mid',guard:true})};

// ---------- Play ----------
let G=null;
const LV={easy:['سهل',170,1500],mid:['متوسط',75,5000],hard:['صعب',22,20000],full:['كامل القوة',0,60000]};
function vPlay(){
  if(G&&!sub)return gameView();if(sub==='conv')return convList();
  app.innerHTML=wrap(`${G&&!G.over?'<div class="panel row"><b class="grow">لديك مباراة لم تكتمل.</b><button class="go" data-go="play">عد إليها</button></div>':''}<section class="panel stack"><h3>مباراة مع المدرب</h3><p>المحرك يراقب كل نقلة. إذا أوشكت على خطأ كبير يوقفك قبل أن تضيع المباراة، ولا يخبرك بالحل: عليك أنت أن تراه.</p>
  <div class="row"><label class="grow">القوة<br><select id="lv" style="width:100%">${Object.entries(LV).map(([k,v])=>`<option value="${k}" ${k==='easy'?'selected':''}>${v[0]}</option>`).join('')}</select></label><label class="grow">لونك<br><select id="col" style="width:100%"><option value="w">الأبيض</option><option value="b">الأسود</option><option value="r">عشوائي</option></select></label></div>
  <label class="row"><input type="checkbox" id="guard" checked style="min-height:24px;width:24px;accent-color:var(--hot)"> أوقفني قبل الأخطاء الكبيرة</label><div class="row"><button class="go" data-a="newGame">ابدأ المباراة</button></div></section>
  <section class="panel"><h3>حوّل التفوق إلى فوز</h3><p>مواقف كنت فائزًا فيها ولم تفز، وبعضها ضاع بالخنق.</p><button class="blue" data-go="play/conv">اختر موقفًا</button></section>
  <p class="mut">لا تستعمل المحرك أو هذه الصفحة أثناء مباراة جارية في Chess.com، فهذا غش وقد يغلق حسابك.</p>`,'العب')}
function convList(){app.innerHTML=wrap(`<p>المطلوب كش مات. المحرك يدافع بأقوى ما لديه.</p><div>${DATA.conv.map((c,i)=>`<div class="gm"><b>${S.conv[c.id]?'✓':i+1}</b><div><b>${esc(c.t)}</b><div class="mut">مباراة ${L(c.d)}، وكانت النتيجة ${c.r==='L'?'خسارة':'تعادلًا'}</div></div><button class="${S.conv[c.id]?'':'go'}" data-a="conv" data-x="${i}">${S.conv[c.id]?'أعد':'العب'}</button></div>`).join('')}</div>`,'حوّل التفوق إلى فوز')}
ACT.conv=i=>{const c=DATA.conv[i],p=fromFen(c.f);go('play');startGame({p,me:p.w,lv:'full',guard:false,conv:c})};
ACT.newGame=()=>{const c=$('#col').value,me=c==='r'?Math.random()<.5:c==='w';startGame({p:newPos(),me,lv:$('#lv').value,guard:$('#guard').checked})};
function startGame(o){G={...o,start:o.p,mv:[],saves:0,forced:0,seen:{[fullKey(o.p)]:1},over:null,ev:null};gameView();turn()}
function gameView(){
  app.innerHTML=seatHtml(G.conv?esc(G.conv.t):`ضد المحرك: ${LV[G.lv][0]}`,'<p class="say" id="gm" aria-live="polite"></p><div id="gx"></div><div class="mv" id="gl"></div><div class="row" id="gc"></div>');
  B=new Board($('#board'),{flip:!G.me,onMove:userMove});B.set(G.p,{last:G.mv.length?G.mv[G.mv.length-1].m:null,free:!G.over&&G.p.w===G.me&&!G.busy});gameUi()}
function gameUi(msg){
  if(!$('#gm')||!G)return;const cnt=G.mv.map((x,i)=>`<button tabindex="-1">${(G.start.w?i%2===0:i%2===1)?((i+(G.start.w?0:1))>>1)+1+'. ':''}${esc(x.san)}</button>`).join('');$('#gl').innerHTML=cnt;$('#gl').scrollTop=1e5;
  if(msg!==undefined)G.msg=msg;$('#gm').textContent=G.over?G.over.txt:G.msg||(G.p.w===G.me?'دورك. كش، أخذ، تهديد.':'المدرب يفكر…');
  $('#gm').className='say '+(G.over?(G.over.win?'ok':'no'):'');
  $('#gc').innerHTML=G.over?`<button class="go" data-a="${G.conv?'convAgain':'endGame'}">${G.conv?'أعد الموقف':'مباراة جديدة'}</button>${G.conv?'<button data-go="play/conv">كل المواقف</button>':'<button data-a="toReport">حلل هذه المباراة</button>'}`:'<button data-a="gHint">تلميح</button><button data-a="flip">اقلب</button><button data-a="resign">استسلم</button><button data-go="play/menu">القائمة</button>'}
ACT.flip=()=>{B.flip=!B.flip;B.draw()};
ACT.resign=async()=>{const g=G;if(await ask('<h3>هل تستسلم؟</h3><p>في مستواك يخطئ الخصم كثيرًا أيضًا. ابحث عن فرصة أخيرة.</p>',[['أكمل اللعب','go'],['استسلم']])===1&&g===G&&!g.over)finish({win:!g.me,why:'استسلام'})};
ACT.endGame=()=>{G=null;go('play')};ACT.convAgain=()=>{const c=G.conv,p=fromFen(c.f);startGame({p,me:p.w,lv:'full',guard:false,conv:c})};
ACT.gHint=async()=>{const g=G,p=g.p;if(g.busy||p.w!==g.me)return;g.busy=true;gameUi('أبحث عن تلميح…');try{const r=await SF.go(toFen(p),{nodes:80000});if(g===G&&g.p===p){const m=byUci(p,r[0].pv[0]);B.cls={[m.f]:'good'};B.draw();g.hints=(g.hints||0)+1;gameUi(`فكّر في هذه القطعة: ${AR[p.b[m.f].toLowerCase()][0]}.`)}}catch{gameUi('تعذر تشغيل المحرك.')}g.busy=false};
function apply(m){const p=G.p,q=make(p,m);G.mv.push({m,san:san(p,m),p,q});B?.sound(p,m);G.p=q;const k=fullKey(q);G.seen[k]=(G.seen[k]||0)+1;const o=outcome(q,G.seen);B?.set(q,{last:m,free:false});if(o){finish(o);return true}return false}
function finish(o){
  const won=o.win===G.me,draw=o.win===null;G.over={win:won,txt:`${o.why}. ${won?'فزت!':draw?(G.conv?'تعادل. كان الفوز في يدك، أعد المحاولة.':'تعادل.'):'خسرت هذه المرة.'}`};G.busy=false;if(B)B.free=false;setTimeout(()=>SND.play(won?'win':'lose'),220);
  if(G.conv){if(won){S.conv[G.conv.id]=1;bump('conv',1,30)}}else if(G.mv.length>=20)bump('coach',1,25);
  gameUi();if($('#gx'))$('#gx').innerHTML=G.guard?`<p>أوقفك المدرب ${G.saves} مرة، وأصررت على الخطأ ${G.forced} مرة.</p>`:''}
// Evaluation from the mover's side for a position after the given side moved.
async function after(q,nodes){const o=outcome(q);if(o)return o.win===null?0:10000;const r=await SF.go(toFen(q),{nodes});return -r[0].cp}
async function userMove(m){
  const g=G,p=g.p;if(g.over||g.busy)return;const q=make(p,m);
  if(g.guard){
    g.busy=true;B.set(q,{last:m,free:false});gameUi('المدرب يفحص نقلتك…');
    try{
      if(!g.ev||g.ev.p!==p){const r=await SF.go(toFen(p),{nodes:40000});g.ev={p,cp:r[0].cp}}
      const a=await after(q,40000);if(g!==G||g.p!==p||g.over)return;
      if(winp(g.ev.cp)-winp(a)>=18){
        SND.play('stop');const thr=loose(q).filter(s=>s!==m.t||!m.cap||Math.max(...legal(q).filter(c=>c.t===s&&c.cap).map(c=>see(q,c)))-SEEV[m.cap.toLowerCase()]>=2);const why=!legal(q).length?'هذه النقلة تخنق الخصم فتنتهي المباراة بالتعادل.':a<=-9000?'بعدها كش مات قسري عليك.':thr.length?'بعدها يستطيع الخصم ربح قطعة.':'بعدها يسوء موقفك كثيرًا.';
        const c=await ask(`<h3>قف لحظة</h3><p>${why}</p><p class="mut">أعد الفحص: ما كشوف الخصم وأخذاته وتهديداته؟</p>`,[['أعيد التفكير','go'],['أصرّ على نقلتي']]);
        if(g!==G||g.over)return;if(c!==1){g.saves++;g.busy=false;B?.set(p,{last:g.mv.length?g.mv[g.mv.length-1].m:null,free:true});gameUi('دورك من جديد. خذ وقتك.');return}g.forced++}
    }catch{gameUi('تعذر تشغيل المحرك.')}
    g.busy=false;if(g!==G)return}
  g.msg='';if(B&&B.p!==p)B.set(p);if(!apply(m)){gameUi('');turn()}else gameUi()}
async function turn(){
  const g=G;if(!g||g.over)return;if(g.p.w===g.me){g.busy=false;if(B)B.free=true;gameUi('');const p=g.p;if(g.guard)SF.go(toFen(p),{nodes:40000}).then(r=>{g.ev={p,cp:r[0].cp}}).catch(()=>{});return}
  g.busy=true;gameUi('المدرب يفكر…');const p=g.p,[,T,N]=LV[g.lv],t0=Date.now();
  try{const r=await SF.go(toFen(p),{nodes:N,multi:T?6:1});if(g!==G||g.over)return;
    let u=r[0].pv[0];if(T&&r[0].mate===null){let b=-1e9;for(const x of r){const v=x.cp+T*-Math.log(1-Math.random()*.98);if(v>b){b=v;u=x.pv[0]}}}
    await new Promise(k=>setTimeout(k,Math.max(0,550-(Date.now()-t0))));if(g!==G||g.over)return;
    if(!apply(byUci(p,u)))turn();else gameUi()
  }catch{g.busy=false;gameUi('تعذر تشغيل المحرك. أغلق الصفحة وافتحها من جديد.')}}
ACT.toReport=()=>{const g={h:{White:G.me?S.set.name:'المدرب',Black:G.me?'المدرب':S.set.name,Result:G.over.win===true?(G.me?'1-0':'0-1'):/تعادل/.test(G.over.txt)?'1/2-1/2':(G.me?'0-1':'1-0'),Date:day().replace(/-/g,'.'),TimeControl:'-'},mv:G.mv.map(x=>({...x})),start:G.start,mine:true};go('games');report(g)};

// ---------- Games ----------
let F=null,R=null,job=0;
const meIs=g=>{const n=S.set.name.toLowerCase();return (g.h.White||'').toLowerCase()===n?true:(g.h.Black||'').toLowerCase()===n?false:null};
const res=(g,w)=>{const r=g.h.Result;return r==='1-0'?(w?'W':'L'):r==='0-1'?(w?'L':'W'):r==='1/2-1/2'?'D':'?'};
const gid=g=>(g.h.Link||g.h.Site+g.h.UTCDate+g.h.UTCTime+g.mv.length+g.mv.slice(0,12).map(x=>x.san).join('')).split('/').pop();
const RES={W:'فوز',L:'خسارة',D:'تعادل','?':'—'};
function vGames(){
  const m=new Date(),u=`https://api.chess.com/pub/player/${encodeURIComponent(S.set.name.toLowerCase())}/games/${m.getFullYear()}/${String(m.getMonth()+1).padStart(2,'0')}/pgn`;
  app.innerHTML=wrap(`<div class="stack cols" style="align-items:start"><section class="stack"><div class="drop"><h3>أضف مبارياتك</h3><p>1. <a href="${u}" target="_blank" rel="noopener">نزّل ملف مبارياتك لهذا الشهر</a></p><p>2. اختر الملف هنا:</p><input type="file" id="file" accept=".pgn,.txt,application/x-chess-pgn,text/plain" aria-label="ملف PGN" style="max-width:100%"></div>
  <details><summary>أو الصق مباراة واحدة</summary><p class="mut">من Chess.com: مشاركة، ثم PGN، ثم انسخ.</p><textarea id="pgn" placeholder="1. e4 e5 2. Nf3 ..." aria-label="نص PGN"></textarea><div class="row"><button class="blue" data-a="paste">اقرأ المباراة</button></div></details>
  <label>اسمك في Chess.com<br><input id="uname" value="${esc(S.set.name)}" dir="ltr" style="width:100%"></label><p class="mut">التحليل يجري داخل جهازك بمحرك Stockfish، ولا تُرسل مبارياتك إلى أي موقع.</p><p id="fe" class="no" role="alert"></p></section>
  <section id="gl2">${listHtml()}</section></div>${profile()}`,'مبارياتي');
  $('#file').onchange=async e=>{const f=e.target.files[0];if(f)load(await f.text())};
  $('#uname').onchange=e=>{S.set.name=e.target.value.trim()||DATA.me;save();vGames()}}
ACT.paste=()=>load($('#pgn').value);
function load(t){
  $('#fe').textContent='';let a=[];try{a=parsePgn(t)}catch{}
  if(!a.length){$('#fe').textContent='لم أجد مباراة صالحة. تأكد أنه ملف PGN وفيه النقلات.';return}
  const known=a.filter(g=>meIs(g)!==null);if(!known.length){$('#fe').textContent=`لم أجد الاسم ${S.set.name} في هذه المباريات. صحح اسمك في الأعلى ثم أعد المحاولة.`;return}
  const key=g=>(g.h.UTCDate||g.h.Date||'')+(g.h.UTCTime||'');F=known.sort((x,y)=>key(x)<key(y)?1:-1);
  for(const g of [...F].reverse())if(g.h.TimeControl==='600'||/^(600|900|1800)(\+\d+)?$/.test(g.h.TimeControl||'')){const v=+(meIs(g)?g.h.WhiteElo:g.h.BlackElo),d=(g.h.UTCDate||g.h.Date||'').replace(/\./g,'-');if(v&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>DATA.rapid[DATA.rapid.length-1][0]){S.rating=S.rating.filter(x=>x[0]!==d);S.rating.push([d,v])}}
  S.rating.sort((x,y)=>x[0]<y[0]?-1:1);save();SND.play('good');toast(`قرأت ${F.length} ${F.length>2&&F.length<11?'مباريات':'مباراة'}`);if(F.length===1)report(F[0]);else vGames()}
function listHtml(){
  if(!F)return S.reps.length?`<h3>آخر ما حللته</h3>${[...S.reps].slice(-12).reverse().map(r=>`<div class="gm"><b>${RES[r.r]}</b><div>${L(r.d)}<div class="mut">دقة ${r.acc}%، أخطاء كبيرة: ${r.bl}</div></div><span></span></div>`).join('')}`:'<div class="panel"><h3>ماذا سيحدث؟</h3><p>يفحص المحرك كل نقلة، ثم تحصل على أهم لحظة في المباراة، وأين صرفت وقتك، ونوع أخطائك. وتتحول الأخطاء الواضحة تلقائيًا إلى تمارين تراجعها.</p></div>';
  const c={W:0,D:0,L:0};for(const g of F){const r=res(g,meIs(g));if(c[r]!==undefined)c[r]++}
  return `<div class="row"><h3 class="grow">${F.length} مباراة: ${c.W} فوز، ${c.D} تعادل، ${c.L} خسارة</h3><button class="go" data-a="batch">حلل آخر 5</button></div>${F.slice(0,40).map((g,i)=>{const w=meIs(g),r=res(g,w),d=S.reps.some(x=>x.id===gid(g));return `<div class="gm"><b>${RES[r]}</b><div>${w?'بالأبيض':'بالأسود'}، ${tcName(g.h.TimeControl)}<div class="mut">${L((g.h.Date||'').replace(/\./g,'-'))} · ${Math.ceil(g.mv.length/2)} نقلة${d?' · محللة':''}</div></div><button data-a="rep" data-x="${i}">حلل</button></div>`}).join('')}${F.length>40?'<p class="mut">تظهر أحدث 40 مباراة.</p>':''}`}
const tcName=t=>{const m=/^(\d+)(?:\+(\d+))?$/.exec(t||'');return m?`${+m[1]/60} د${m[2]?' + '+m[2]+' ث':''}`:'بلا ساعة'};
ACT.rep=i=>report(F[i]);
async function analyse(g,on){
  const id=++job,n=g.mv.length,ev=[],w=meIs(g)??g.h.White===S.set.name;
  const pos=[g.start,...g.mv.map(x=>x.q)];
  for(let i=0;i<=n;i++){
    const p=pos[i];if(id!==job)return null;
    if(!legal(p).length)ev.push({cp:check(p)?(p.w?-10000:10000):0,pv:[],end:true});
    else{const r=(await SF.go(toFen(p),{nodes:35000}))[0];ev.push({cp:p.w?r.cp:-r.cp,mate:r.mate,pv:r.pv})}
    on(i/(n+1))}
  if(id!==job)return null;
  const tcM=/^(\d+)(?:\+(\d+))?$/.exec(g.h.TimeControl||''),inc=tcM?+(tcM[2]||0):0,rows=[];
  for(let i=0;i<n;i++){const x=g.mv[i],W=x.p.w,a=W?ev[i].cp:-ev[i].cp,b=W?ev[i+1].cp:-ev[i+1].cp,best=ev[i].pv[0]===uci(x.m);
    const loss=best?0:Math.max(0,winp(a)-winp(b)),prev=i>=2?g.mv[i-2].clk:tcM?+tcM[1]:undefined,sec=x.clk!==undefined&&prev!==undefined?Math.max(0,prev-x.clk+inc):null;
    rows.push({i,me:W===w,a,b,loss,sec,best:ev[i].pv[0],pv:ev[i].pv,rf:ev[i+1].pv,no:(i+(g.start.w?0:1)>>1)+1})}
  const my=rows.filter(r=>r.me),bl=my.filter(r=>r.loss>=20);
  for(const r of bl){const x=g.mv[r.i],lz=loose(x.q),bc=r.best&&byUci(x.p,r.best);
    r.type=r.b<=-9000?'mate':r.a>=9000?'mmate':r.rf[0]&&(()=>{const c=byUci(x.q,r.rf[0]);return c?.cap&&see(x.q,c)-(c.t===x.m.t&&x.m.cap?SEEV[x.m.cap.toLowerCase()]:0)>=2})()?'loose':bc?.cap&&see(x.p,bc)>=2?'free':'other';r.lz=lz}
  const acc=my.length?Math.round(my.reduce((s,r)=>s+Math.max(0,Math.min(100,103.1668*Math.exp(-.04354*r.loss)-3.1669)),0)/my.length):0;
  return{g,ev,rows,my,bl,acc,w,r:res(g,w),left:[...my].reverse().map(r=>g.mv[r.i].clk).find(c=>c!==undefined),tc:tcM?+tcM[1]:0}}
const TYPE={loose:'قطعة خسرتها بالأخذ',free:'قطعة مجانية فاتتك',mate:'سمحت بكش مات',mmate:'فاتك كش مات',other:'تقدير أو تكتيك أعمق'};
// Turn clear mistakes into review cards, after a deeper check that one move really is best.
async function harvest(A,on=()=>{}){
  const L0=A.bl.filter(r=>r.no>3).sort((x,y)=>y.loss-x.loss).slice(0,4);let n=0;
  for(const r of L0){const x=A.g.mv[r.i],p=x.p,f=toFen(p),id='u'+f.split(' ').slice(0,2).join('').replace(/\W/g,'');if(S.mine.some(c=>c.id===id)||S.cards[id])continue;on();
    const R=await SF.go(f,{nodes:250000,multi:3}),t=R[0];if(!t)continue;const mateM=t.mate!==null&&t.mate>0&&t.mate<=2;
    const s={};const sans=pv=>{let q=p,o=[];for(const u of pv.slice(0,5)){const m=byUci(q,u);if(!m)break;o.push(san(q,m));q=make(q,m)}return o};
    if(mateM){for(const y of R)if(y.mate!==null&&y.mate>0&&y.mate<=t.mate)s[y.pv[0]]=sans(y.pv).slice(0,2*y.mate-1)}
    else{if(R[1]&&winp(t.cp)-winp(R[1].cp)<15)continue;s[t.pv[0]]=sans(t.pv)}
    if(s[uci(x.m)])continue;let q=x.q,rf=[];for(const u of r.rf.slice(0,3)){const m=byUci(q,u);if(!m)break;rf.push(san(q,m));q=make(q,m)}
    const bm=byUci(p,t.pv[0]);S.mine.push({id,own:1,f,s,k:mateM?'m':bm.cap&&see(p,bm)>=2?'f':r.type==='loose'?'d':t.cp>150?'t':'q',v:1,g:uci(x.m),r:rf,e:[t.cp,r.b],d:(A.g.h.Date||'').replace(/\./g,'-'),u:/^https:\/\/www\.chess\.com\//.test(A.g.h.Link||'')?A.g.h.Link:'',n:r.no});n++}
  return n}
function logRep(A,added){
  const id=gid(A.g),fast=A.bl.filter(r=>r.sec!==null&&r.sec<5).length,c={};for(const r of A.bl)c[r.type]=(c[r.type]||0)+1;
  const isNew=!S.reps.some(x=>x.id===id);S.reps=S.reps.filter(x=>x.id!==id);S.reps.push({id,d:(A.g.h.Date||'').replace(/\./g,'-'),r:A.r,w:A.w?1:0,acc:A.acc,bl:A.bl.length,fast,c,mv:A.my.length,left:A.left??null,tc:A.tc});
  if(isNew)bump('game',1,40);else save()}
async function report(g){
  if(g.bad)toast('توقفت القراءة عند نقلة غير مفهومة، وسأحلل ما قبلها.');live++;const mark=live;
  app.innerHTML=wrap('<p class="say" id="pr">أفتح المحرك…</p><div class="bar"><i id="pi" style="width:0"></i></div><p class="mut">يستغرق عادةً أقل من دقيقة، حسب سرعة جهازك.</p><button data-a="stop">إلغاء</button>','تحليل المباراة');
  SF.note=t=>{if($('#pr')&&t)$('#pr').textContent=t};
  let A;try{A=await analyse(g,k=>{if($('#pi')){$('#pi').style.width=k*100+'%';$('#pr').textContent=`أفحص نقلاتك: ${Math.round(k*100)}%`}});if(!A||live!==mark)return;if($('#pr'))$('#pr').textContent='أحوّل أخطاءك إلى تمارين…';A.added=await harvest(A)}
  catch(e){if(live===mark)app.innerHTML=wrap('<p>تعذر تشغيل المحرك في هذا المتصفح. حدّث الصفحة وجرّب مرة أخرى، أو أرسل ملف المباراة إلى Claude في المحادثة ليحللها.</p><button data-go="games">رجوع</button>','لم يكتمل التحليل');return}
  logRep(A,A.added);if(live!==mark)return;R=A;showRep()}
ACT.stop=()=>{job++;go('games')};
function verdict(A){
  const o=[],worst=[...A.bl].sort((x,y)=>y.loss-x.loss)[0];
  if(worst){const x=A.g.mv[worst.i],bm=worst.best&&byUci(x.p,worst.best);o.push(`<b>أهم لحظة:</b> النقلة ${worst.no}. لعبت ${L(x.san)} فانتقل الموقف من «${feel(worst.a)}» إلى «${feel(worst.b)}».${bm?` الأفضل كان ${L(san(x.p,bm))}.`:''}`)}
  else o.push('<b>مباراة نظيفة:</b> لم يجد المحرك أي خطأ كبير منك.');
  if(A.tc&&A.left!==undefined){const p=A.left/A.tc;o.push(`<b>الوقت:</b> بقي لك ${fmt(A.left)} من ${fmt(A.tc)}.${p>.5&&A.r==='L'?' خسرت ونصف وقتك أو أكثر لم يُستعمل. هذا أول شيء نصلحه.':p<.1?' وقعت في ضيق وقت. وزّع تفكيرك على اللحظات الحرجة.':' توزيع معقول.'}`)}
  const fast=A.bl.filter(r=>r.sec!==null&&r.sec<5).length;if(A.bl.length&&fast)o.push(`<b>السرعة:</b> ${fast} من ${A.bl.length} من أخطائك الكبيرة لعبتها في أقل من 5 ثوانٍ.`);
  const c={};for(const r of A.bl)c[r.type]=(c[r.type]||0)+1;const top=Object.entries(c).sort((x,y)=>y[1]-x[1])[0];
  if(top)o.push(`<b>تدريبك الآن:</b> ${({loose:'عين الصقر، لأن خطأك الأبرز قطعة خسرتها بالأخذ.',free:'مواقف «قطعة بلا حماية كافية».',mate:'قبل كل نقلة افحص كشوف الخصم على ملكك.',mmate:'مواقف كش المات.',other:'مواقف التكتيك وأفضل نقلة.'})[top[0]]}`);
  return o}
const fmt=s=>`${L(Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'))}`;
function showRep(){
  const A=R;app.innerHTML=`<div class="wrap"><div class="two"><div><div id="board"></div><svg id="gr" viewBox="0 0 100 30" preserveAspectRatio="none" style="width:100%;height:84px;margin-top:12px;direction:ltr;border-radius:8px;cursor:pointer" role="img" aria-label="منحنى التقييم خلال المباراة"></svg><div class="row" style="justify-content:center;margin-top:8px;direction:ltr"><button data-a="nav" data-x="-1" aria-label="السابق">◀</button><button data-a="nextBad" class="go">خطؤك التالي</button><button data-a="nav" data-x="1" aria-label="التالي">▶</button></div></div>
  <section class="stack"><h2>${RES[A.r]}، دقة تقريبية ${A.acc}%</h2><p class="say" id="rm" aria-live="polite"></p><div class="mv" id="rl"></div><div class="panel">${verdict(A).map(x=>`<p>${x}</p>`).join('')}</div>
  ${A.bl.length?`<div>${A.bl.map(r=>`<div class="gm"><b>${r.no}</b><div>${L(A.g.mv[r.i].san)}<div class="mut">${TYPE[r.type]}${r.sec!==null?`، في ${Math.round(r.sec)} ث`:''}</div></div><button data-a="jump" data-x="${r.i}">اعرض</button></div>`).join('')}</div>`:''}
  <p>${A.added?`أضفت ${A.added===1?'موقفًا واحدًا':A.added===2?'موقفين':A.added+' مواقف'} إلى مراجعتك.`:'لم أضف مواقف جديدة: إما أنها مضافة سابقًا، أو لم يكن فيها حل واحد واضح.'}</p><div class="row"><button class="blue" data-go="games">كل المباريات</button><button data-go="train/puz">تدرّب عليها</button></div></section></div></div>`;
  B=new Board($('#board'),{flip:!A.w});
  $('#rl').innerHTML=A.rows.map(r=>`<button data-a="jump" data-x="${r.i}" class="${r.me&&r.loss>=20?'q3':''}">${A.g.mv[r.i].p.w?r.no+'. ':''}${esc(A.g.mv[r.i].san)}${r.loss>=20?'??':r.loss>=10?'?':''}</button>`).join('');
  const y=e=>30-winp(e.cp)*.3,pt=A.ev.map((e,i)=>`${(i/(A.ev.length-1||1)*100).toFixed(2)},${y(e).toFixed(2)}`);
  $('#gr').innerHTML=`<rect width="100" height="30" fill="#0b110e"/><path d="M0,30L${pt.join('L')}L100,30z" fill="#dcebe1"/><path d="M0 15H100" stroke="#12a066" stroke-width="1" vector-effect="non-scaling-stroke" stroke-dasharray="4 4"/>${A.bl.map(r=>`<path d="M${(r.i+1)/(A.ev.length-1)*100} 0V30" stroke="#ff7a68" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}<path id="cur" d="" stroke="#ff9f1c" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  $('#gr').onclick=e=>{const b=$('#gr').getBoundingClientRect();jump(Math.round((e.clientX-b.left)/b.width*(A.ev.length-1))-1)};
  jump(A.bl[0]?.i??A.rows.length-1,true)}
function jump(i,quiet){
  const A=R;if(!A||!B)return;i=Math.max(-1,Math.min(A.rows.length-1,i));A.at=i;const x=A.g.mv[i],r=A.rows[i];
  if(!x){B.set(A.g.start);$('#rm').textContent='بداية المباراة'}
  else{const bad=r.loss>=10,bm=r.best&&byUci(x.p,r.best);B.set(x.q,{last:x.m,arrows:bad&&bm?[[bm.f,bm.t,'#ff9f1c']]:[]});if(!quiet)SND.play(x.m.cap?'cap':x.m.cs?'castle':'move');
    $('#rm').className='say '+(r.me&&r.loss>=20?'no':'');$('#rm').innerHTML=`${r.me?'أنت':'الخصم'}: ${say(x.p,x.m)}. ${r.loss>=20?'خطأ كبير':r.loss>=10?'خطأ':r.loss>=5?'غير دقيقة':uci(x.m)===r.best?'أفضل نقلة':'جيدة'}.${bad&&bm?` الأفضل ${L(san(x.p,bm))}.`:''}`}
  $$('#rl .on').forEach(b=>b.classList.remove('on'));const b=$(`#rl [data-x="${i}"]`);if(b){b.classList.add('on');const l=$('#rl');l.scrollTop=b.offsetTop-l.offsetTop-60}
  $('#cur')?.setAttribute('d',`M${(i+1)/(A.ev.length-1)*100} 0V30`)}
ACT.jump=i=>{jump(+i);if(innerWidth<860)$('#board').scrollIntoView({block:'start'})};ACT.nav=x=>jump(R.at+ +x);
ACT.nextBad=()=>{const n=R.bl.find(r=>r.i>R.at)||R.bl[0];if(n)jump(n.i);else toast('لا توجد أخطاء كبيرة')};
addEventListener('keydown',e=>{if(!$('#rl')||e.target.matches('input,textarea,select'))return;if(e.key==='ArrowLeft')jump(R.at-1);if(e.key==='ArrowRight')jump(R.at+1)});
ACT.batch=async()=>{
  const a=F.slice(0,5);live++;const mark=live;let add=0,n=0;app.innerHTML=wrap('<p class="say" id="pr">أفتح المحرك…</p><div class="bar"><i id="pi" style="width:0"></i></div><p class="mut">أبقِ الصفحة مفتوحة حتى ينتهي الفحص.</p><button data-a="stop">إلغاء</button>','تحليل آخر المباريات');SF.note=t=>{if($('#pr')&&t)$('#pr').textContent=t};
  try{for(const g of a){const A=await analyse(g,k=>{if($('#pi')){$('#pi').style.width=(n+k)/a.length*100+'%';$('#pr').textContent=`المباراة ${n+1} من ${a.length}`}});if(!A||live!==mark)return;const x=await harvest(A);add+=x;logRep(A,x);if(live!==mark)return;n++}}catch{toast('توقف المحرك قبل أن يكتمل الفحص')}
  if(live===mark){SND.play('win');toast(`حللت ${n} مباريات، وأضفت ${add} مواقف`);go('games')}};
function profile(){
  const a=S.reps.filter(r=>r.mv>=8);if(a.length<3)return `<section class="panel"><h3>أسلوبك في مبارياتك الجديدة</h3><p>حلل 3 مباريات على الأقل ليظهر هنا تشخيص محدّث لأسلوبك.</p></section>`;
  const l=a.slice(-20),avg=f=>l.reduce((s,r)=>s+f(r),0)/l.length,c={};let tot=0;for(const r of l)for(const k in r.c){c[k]=(c[k]||0)+r.c[k];tot+=r.c[k]}const fast=l.reduce((s,r)=>s+r.fast,0),b=avg(r=>r.bl),ls=l.filter(r=>r.r==='L'&&r.tc>=600&&r.left!==null),half=ls.length?ls.filter(r=>r.left/r.tc>.5).length:0;
  return `<section class="panel stack"><h3>أسلوبك في آخر ${l.length} مباراة حللتها</h3><div class="kpi"><div><div class="big">${Math.round(avg(r=>r.acc))}%</div>متوسط الدقة</div><div><div class="big">${b.toFixed(1)}</div>خطأ كبير في المباراة (كان ${DATA.base.bl})</div><div><div class="big">${tot?Math.round(fast/tot*100):0}%</div>من أخطائك في أقل من 5 ثوانٍ</div>${ls.length?`<div><div class="big"><bdi dir="ltr">${half} / ${ls.length}</bdi></div>خسائر Rapid ونصف وقتك باقٍ</div>`:''}</div>
  ${Object.entries(c).sort((x,y)=>y[1]-x[1]).map(([k,v])=>`<div>${TYPE[k]}: ${v}<div class="bar"><i style="width:${v/tot*100}%"></i></div></div>`).join('')}</section>`}

// ---------- Road ----------
const STAGE=[[800,1000,'أوقف النزيف','أقل من 1.2 خطأ كبير في المباراة، و9 من 10 في عين الصقر، ولا كش مات في نقلة يفوتك.'],[1000,1200,'اربح ما تستحقه','اربح كل مواقف «حوّل التفوق»، وأتقن كش المات بالوزير وبالقلعة، وثبّت 100 موقف.'],[1200,1350,'فكّر بخطة','احسب 3 نقلات في التبادلات، وتعلّم نهايات الملك والبيدق، وحلل كل خسارة قبل المباراة التالية.'],[1350,1500,'العب كلاعب نادٍ','أقل من 0.7 خطأ كبير في المباراة، واستعمال أغلب وقتك، وافتتاحيات تفهم خططها.']];
const SCI=[
['التفكير البطيء يحسّن نقلتك','وجدت دراسة على مسائل تكتيكية أن الخبراء والأقل خبرة استفادوا جميعًا من وقت التفكير الإضافي، في المسائل السهلة والصعبة.','لذلك تنتظر الرقعة 5 ثوانٍ قبل أن تقبل نقلتك، ويوقفك المدرب عند الخطأ الكبير.','Moxley et al. (2012), Cognition','https://vivo.weill.cornell.edu/display/pubid22541584'],
['اختبر نفسك، ووزّع المراجعة','قيّمت مراجعة كبيرة عشر طرق للدراسة، ونال الاختبار الذاتي والتدريب الموزّع على الأيام أعلى تقدير للفائدة.','لذلك تحل قبل أن ترى الجواب، ويعود الموقف بعد 1 ثم 3 ثم 7 ثم 16 ثم 35 يومًا. هذه الفترات اختياري أنا، وليست أرقامًا من الدراسة.','Dunlosky et al. (2013)','https://scholars.duke.edu/publication/954654'],
['الدراسة الجادة أهم من كثرة اللعب','بين الأنشطة التي قيست لدى لاعبي البطولات، كانت الدراسة الجادة المنفردة أقوى مؤشر على المستوى.','لذلك تبدأ خطتك اليومية بالتمارين، ثم مباراة واحدة تحللها، لا مباريات كثيرة متتالية.','Charness et al. (2005)','https://doi.org/10.1002/acp.1106'],
['الخبرة أنماط محفوظة','تفسر نظرية القوالب مهارة الأساتذة بمخزون كبير من أنماط القطع يتعرفون عليها بسرعة.','لذلك تتكرر مواقفك أنت حتى تراها فورًا.','Gobet & Simon (1998), Memory','https://pubmed.ncbi.nlm.nih.gov/9709441'],
['خطط «إذا… فسوف»','وجد تحليل لـ94 اختبارًا أن الخطط المحددة بصيغة إذا–فسوف لها أثر متوسط إلى كبير في بلوغ الأهداف.','لذلك تقرأ اتفاق ما قبل المباراة بهذه الصيغة.','Gollwitzer & Sheeran (2006)','https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f'],
['التفويت يومًا لا يهدم العادة','في دراسة على 96 شخصًا، بلغت العادة ذروتها بعد 66 يومًا في المتوسط، ولم يضرّها تفويت يوم واحد كثيرًا.','لذلك لا تنكسر سلسلتك بيوم راحة، ويعدّ النادي أيامك نحو 66.','Lally et al. (2010)، عرض UCL','https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit'],
['المكافآت تساعد قليلًا','وجد تحليل تجميعي أن عناصر الألعاب لها أثر إيجابي صغير في التعلّم والدافع والسلوك.','لذلك توجد نقاط ورتب ونغمة ترتفع مع كل إصابة متتالية، لكنها لا تحل محل التدريب نفسه.','Sailer & Homner (2020)','https://link.springer.com/article/10.1007/s10648-019-09498-w'],
['صوت له معنى، بلا موسيقى','في تجارب على دروس متعددة الوسائط، أضعفت الموسيقى والأصوات الزائدة التذكر أو الفهم في بعض الحالات.','لذلك كل صوت هنا قصير ويخبرك بشيء حدث، ولا توجد موسيقى خلفية ولا معلّق.','Moreno & Mayer (2000)','https://tecfa.unige.ch/tecfa/teaching/methodo/Moreno_Mayer00.pdf'],
['كش، أخذ، تهديد','يعلّم المدرب والمؤلف Dan Heisman أن تسأل قبل كل نقلة: بماذا يستطيع الخصم أن يرد من كشوف وأخذات وتهديدات؟ هذه خبرة تدريبية، وليست تجربة علمية.','وهو السؤال الذي يتكرر في كل تمرين هنا.','Dan Heisman, Real Chess','https://www.chess.com/blog/danheisman/spotting-and-avoiding-tactics']];
function arc(v){
  const p=Math.max(.02,Math.min(1,v/1500)),R=180,a=Math.PI*(1-p),x=230+R*Math.cos(a),y=205-R*Math.sin(a),d='M50 205A180 180 0 0 1 410 205';
  return `<div class="arc" role="img" aria-label="تقييمك ${v} من 1500"><svg viewBox="0 0 460 240" style="direction:ltr" aria-hidden="true"><defs><linearGradient id="ag"><stop stop-color="#07422b"/><stop offset="1" stop-color="#5ff0b2"/></linearGradient></defs><path d="${d}" fill="none" stroke="#ffffff14" stroke-width="34" stroke-linecap="round"/><path d="${d}" pathLength="100" stroke-dasharray="${p*100} 200" fill="none" stroke="url(#ag)" stroke-width="34" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="17" fill="#fff"/></svg><div><div class="big"><bdi dir="ltr">${v}<span style="color:var(--mut);font-size:.6em"> / 1500</span></bdi></div><p class="mut">${v>=1500?'وصلت إلى هدفك الأول':`بقي ${1500-v} نقطة على هدفك الأول`}</p></div></div>`}
function heat(){
  const n=Object.keys(S.days).filter(k=>(S.days[k].xp||0)>=40).length;
  return `<div class="panel stack"><div class="row" style="justify-content:space-between"><h3>نشاطك في 28 يومًا</h3><span class="chip"><bdi dir="ltr">${n} / 66</bdi> يوم عادة</span></div><div class="heat" role="img" aria-label="أيام التدريب في آخر 28 يومًا">${[...Array(28)].map((_,i)=>{const k=addDays(day(),i-27);return `<i class="${goals(k)===4?'h2':part(k)>0?'h1':''}"></i>`}).join('')}</div><div class="key"><span><i style="background:#d9f7e7"></i>خطة كاملة</span><span><i style="background:#0f7a4d"></i>جزء منها</span></div><p class="mut">66 يومًا هو متوسط دراسة واحدة عن تكوين العادة، وتراوحت الأيام من 18 إلى 254. يوم راحة واحد في الأسبوع لا يكسر سلسلتك هنا.</p></div>`}
function chart(){
  const a=[...DATA.rapid,...S.rating.filter(x=>x[0]>DATA.rapid[DATA.rapid.length-1][0])],T=x=>new Date(x+'T12:00').getTime(),x0=T(a[0][0]),x1=Math.max(T(a[a.length-1][0]),x0+864e5),v=a.map(x=>x[1]),lo=Math.floor((Math.min(...v)-20)/50)*50,hi=Math.ceil((Math.max(...v)+20)/50)*50,X=d=>46+(T(d)-x0)/(x1-x0)*292,Y=r=>190-(r-lo)/(hi-lo)*165,e=a[a.length-1];
  return `<svg viewBox="0 0 360 220" style="width:100%;direction:ltr" role="img" aria-label="تقييم Rapid من ${a[0][1]} إلى ${e[1]}">${[lo,(lo+hi)/2,hi].map(r=>`<path d="M46 ${Y(r)}H338" stroke="var(--line)"/><text x="38" y="${Y(r)+5}" text-anchor="end" font-size="15" fill="var(--mut)">${r}</text>`).join('')}<path d="M${a.map(x=>X(x[0]).toFixed(1)+' '+Y(x[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--blueT)" stroke-width="4" stroke-linejoin="round"/><circle cx="${X(e[0])}" cy="${Y(e[1])}" r="7" fill="var(--hot)"/><text x="${X(e[0])}" y="${Y(e[1])-14}" text-anchor="end" font-size="20" font-weight="700" fill="var(--ink)">${e[1]}</text><text x="46" y="214" font-size="15" fill="var(--mut)">${a[0][0]}</text><text x="338" y="214" text-anchor="end" font-size="15" fill="var(--mut)">${e[0]}</text></svg>`}
function vRoad(){
  const r=rate(),b=DATA.base;
  app.innerHTML=wrap(`<div class="stack cols" style="align-items:start"><section class="stack">${arc(r)}${heat()}<div class="panel stack"><h3>تقييم Rapid</h3>${chart()}<div class="row"><input id="rt" type="number" min="100" max="3300" inputmode="numeric" placeholder="تقييمك اليوم" class="grow" aria-label="تقييم Rapid اليوم"><button class="blue" data-a="rate">سجّل</button></div></div></section>
  <section><h2>المراحل إلى 1500</h2>${STAGE.map(([a,z,t,g])=>`<details ${r<z&&(r>=a||a===800)?'open':''}><summary>${r>=z?'✓ ':''}${a} إلى ${z}: ${t}</summary><p>${g}</p></details>`).join('')}<p class="mut">هذه أهداف تدريبية وضعتها لك من خبرة التدريب ومن بياناتك، وليست قوانين علمية.</p></section></div>
  <section class="stack"><h2>ما تقوله مبارياتك في ديسمبر</h2><div class="kpi">${b.kpi.map(([v,t])=>`<div class="panel"><div class="big"><bdi dir="ltr">${esc(v)}</bdi></div>${ltrMix(t)}</div>`).join('')}</div><div class="panel">${b.notes.map(t=>`<p>${ltrMix(t)}</p>`).join('')}</div></section>
  <section class="stack"><h2>لماذا بُني التدريب هكذا</h2><div class="stack cols">${SCI.map(([t,f,u,s,l])=>`<article class="panel"><h3>${t}</h3><p>${ltrMix(f)}</p><p><b>${ltrMix(u)}</b></p><a href="${l}" target="_blank" rel="noopener"><bdi dir="ltr">${esc(s)}</bdi></a></article>`).join('')}</div>
  <div class="panel"><h3>ما لا يستطيع العلم أن يعدك به</h3><p>التدريب المركّز مهم لكنه لا يفسر كل شيء: في <a href="https://doi.org/10.1016/j.intell.2013.04.001" target="_blank" rel="noopener">إعادة تحليل منشورة عام 2014</a> فسّر نحو ثلث الفروق بين لاعبي الشطرنج. لا أحد يضمن 1500 أو موعدًا لها. ما تملكه هو الالتزام، وقياس أخطائك كل أسبوع.</p></div></section>
  <section class="stack"><h2>الإعدادات</h2><div class="row"><button data-a="snd" aria-pressed="${S.set.snd}">الأصوات: ${S.set.snd?'تعمل':'متوقفة'}</button><button data-a="lk" aria-pressed="${S.set.lock}">انتظار 5 ثوانٍ: ${S.set.lock?'يعمل':'متوقف'}</button></div><div class="panel stack"><label class="row">مستوى الصوت <input type="range" id="vol" min="10" max="100" step="5" value="${S.set.vol}"></label><div class="row">${[['move','نقلة'],['cap','أخذ'],['check','كش'],['good','صحيح'],['win','فوز']].map(x=>`<button data-a="try" data-x="${x[0]}">${x[1]}</button>`).join('')}</div><p class="mut" id="sm">جرّب الأصوات من هنا. إذا لم تسمع شيئًا، فارفع صوت الوسائط في هاتفك.</p></div><details class="panel"><summary>نقل التقدم إلى جهاز أو رابط آخر</summary><p>انسخ الرمز من المكان القديم، ثم الصقه هنا في المكان الجديد. لا يضيع شيء: ندمج الاثنين.</p><div class="row"><button class="blue" data-a="bkCopy">انسخ رمز تقدمي</button></div><textarea id="bk" aria-label="رمز التقدم" placeholder="الصق الرمز هنا"></textarea><div class="row"><button data-a="bkLoad">أضف هذا التقدم</button></div></details><p class="mut">${store?'تقدمك محفوظ في حسابك ويظهر على أجهزتك.':'تقدمك محفوظ في هذا المتصفح فقط الآن.'} يعمل التحليل بمحرك <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener"><bdi dir="ltr">Stockfish.js 19</bdi></a> المفتوح المصدر برخصة <a href="engine/COPYING.txt" target="_blank"><bdi dir="ltr">GPLv3</bdi></a>.</p></section>`)}
ACT.try=k=>{SND.up();setTimeout(()=>SND.play(k),60)};
addEventListener('input',e=>{if(e.target.id==='vol'){S.set.vol=+e.target.value;SND.setVol(S.set.vol/100)}});addEventListener('change',e=>{if(e.target.id==='vol'){save();SND.play('move')}});
ACT.bkCopy=async()=>{const t='CHESS1:'+btoa(unescape(encodeURIComponent(JSON.stringify(S))));$('#bk').value=t;try{await navigator.clipboard.writeText(t);toast('نُسخ الرمز')}catch{$('#bk').select();toast('حدّد النص في المربع وانسخه')}};
ACT.bkLoad=()=>{try{const t=$('#bk').value.trim();if(!t.startsWith('CHESS1:'))throw 0;S=merge(S,fix(JSON.parse(decodeURIComponent(escape(atob(t.slice(7)))))));SND.on=S.set.snd;SND.setVol(S.set.vol/100);save();vRoad();SND.play('up');toast('أضفت تقدمك')}catch{toast('هذا الرمز غير صالح')}};
ACT.rate=()=>{const v=+$('#rt').value;if(!(v>=100&&v<=3300)){toast('اكتب رقمًا بين 100 و3300');return}const was=rate();S.rating=S.rating.filter(x=>x[0]!==day());S.rating.push([day(),v]);save();SND.play(v>was?'up':'pick');vRoad()};
ACT.snd=()=>{S.set.snd=SND.on=!S.set.snd;save();SND.up();SND.play('good');vRoad()};ACT.lk=()=>{S.set.lock=!S.set.lock;save();vRoad()};

SND.on=S.set.snd;SND.vol=S.set.vol/100;const h=DATA.solo?'':location.hash.slice(1);if(TABS.some(t=>t[0]===h))tab=h;
addEventListener('hashchange',()=>{const h=DATA.solo?tab:location.hash.slice(1);if(h!==tab&&TABS.some(t=>t[0]===h))go(h)});
render();connect();
}
