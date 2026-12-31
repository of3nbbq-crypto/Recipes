// Board: 64 characters, index 0 = a8, 63 = h1. Capitals are White.
const START='rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const newPos=()=>({b:[...START],w:true,c:15,ep:-1,h:0});
const isW=x=>x>='A'&&x<='Z', mine=(x,w)=>x!=='.'&&isW(x)===w;
const N=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],B=[[1,1],[1,-1],[-1,1],[-1,-1]],R=[[1,0],[-1,0],[0,1],[0,-1]],K=[...B,...R];
const table=(d,slide)=>Array.from({length:64},(_,s)=>d.map(([r,f])=>{const o=[];let y=(s>>3)+r,x=(s&7)+f;while(y>=0&&y<8&&x>=0&&x<8){o.push(y*8+x);if(!slide)break;y+=r;x+=f}return o}).filter(o=>o.length));
const T={n:table(N),k:table(K),b:table(B,1),r:table(R,1),q:table(K,1)};
const RIGHT={60:3,63:1,56:2,4:12,7:4,0:8};
const sqn=s=>'abcdefgh'[s&7]+(8-(s>>3));
function att(b,s,w){
  const x=s&7,y=(s>>3)+(w?1:-1),P=w?'P':'p',up=c=>w?c.toUpperCase():c;
  if(y>=0&&y<8&&((x>0&&b[y*8+x-1]===P)||(x<7&&b[y*8+x+1]===P)))return true;
  const n=up('n'),k=up('k'),q=up('q');
  for(const [t] of T.n[s])if(b[t]===n)return true;
  for(const [t] of T.k[s])if(b[t]===k)return true;
  for(const kind of ['b','r']){const c=up(kind);for(const ray of T[kind][s])for(const t of ray){const z=b[t];if(z==='.')continue;if(z===c||z===q)return true;break}}
  return false}
const check=(p,w=p.w)=>att(p.b,p.b.indexOf(w?'K':'k'),!w);
function gen(p,caps){
  const {b,w}=p,o=[];
  for(let f=0;f<64;f++){const c=b[f];if(!mine(c,w))continue;const k=c.toLowerCase();
    if(k==='p'){const d=w?-8:8,y=f>>3,x=f&7,last=y===(w?1:6);
      const add=(t,cap,ep)=>{if(last)for(const pr of 'qrbn')o.push({f,t,cap,pr});else o.push({f,t,cap,ep})};
      if(b[f+d]==='.'&&(!caps||last)){add(f+d);if(y===(w?6:1)&&b[f+2*d]==='.')o.push({f,t:f+2*d,dbl:1})}
      for(const e of [-1,1]){if(x+e<0||x+e>7)continue;const t=f+d+e;if(mine(b[t],!w))add(t,b[t]);else if(t===p.ep)add(t,w?'p':'P',1)}
      continue}
    for(const ray of T[k][f])for(const t of ray){const z=b[t];if(z==='.'){if(!caps)o.push({f,t});continue}if(isW(z)!==w)o.push({f,t,cap:z});break}
    if(k==='k'&&!caps){const h=w?60:4,r=w?p.c:p.c>>2;
      if(f===h&&(r&3)&&!att(b,h,!w)){
        if((r&1)&&b[h+1]==='.'&&b[h+2]==='.'&&!att(b,h+1,!w))o.push({f,t:h+2,cs:'k'});
        if((r&2)&&b[h-1]==='.'&&b[h-2]==='.'&&b[h-3]==='.'&&!att(b,h-1,!w))o.push({f,t:h-2,cs:'q'})}}
  }
  return o}
function make(p,m){
  const b=p.b.slice(),c=b[m.f],w=p.w;b[m.f]='.';b[m.t]=m.pr?(w?m.pr.toUpperCase():m.pr):c;
  if(m.ep)b[m.t+(w?8:-8)]='.';
  if(m.cs==='k'){b[m.t-1]=b[m.t+1];b[m.t+1]='.'}
  if(m.cs==='q'){b[m.t+1]=b[m.t-2];b[m.t-2]='.'}
  let ep=-1;if(m.dbl){const e=w?'p':'P',x=m.t&7;if((x>0&&b[m.t-1]===e)||(x<7&&b[m.t+1]===e))ep=(m.f+m.t)/2}
  return{b,w:!w,c:p.c&~(RIGHT[m.f]|0)&~(RIGHT[m.t]|0),ep,h:m.cap||c==='P'||c==='p'?0:p.h+1}}
const legal=p=>gen(p).filter(m=>!check(make(p,m),p.w));
const key=p=>p.b.join('')+p.w, fullKey=p=>key(p)+p.c+'/'+p.ep;


const SEEV={p:1,n:3,b:3,r:5,q:9,k:100},VAL={p:100,n:320,b:330,r:500,q:900,k:20000};
const uci=m=>sqn(m.f)+sqn(m.t)+(m.pr||'');
const byUci=(p,u,all=legal(p))=>all.find(m=>uci(m)===u);
function fromFen(f){
  const [b,w,c,ep,h]=f.split(' ');
  const p={b:[...b.replace(/\//g,'').replace(/\d/g,d=>'.'.repeat(+d))],w:w==='w',c:0,ep:-1,h:+h||0};
  for(const [k,v] of [['K',1],['Q',2],['k',4],['q',8]])if(c.includes(k))p.c|=v;
  if(ep&&ep!=='-')p.ep='abcdefgh'.indexOf(ep[0])+8*(8-+ep[1]);
  return p}
function toFen(p){
  let s='';for(let r=0;r<8;r++){let e=0;for(let f=0;f<8;f++){const x=p.b[r*8+f];if(x==='.')e++;else{if(e)s+=e;e=0;s+=x}}if(e)s+=e;if(r<7)s+='/'}
  const c=(p.c&1?'K':'')+(p.c&2?'Q':'')+(p.c&4?'k':'')+(p.c&8?'q':'');
  return `${s} ${p.w?'w':'b'} ${c||'-'} ${p.ep<0?'-':sqn(p.ep)} ${p.h} 1`}
function san(p,m,all=legal(p)){
  let s;const k=p.b[m.f].toLowerCase(),q=make(p,m);
  if(m.cs)s=m.cs==='k'?'O-O':'O-O-O';
  else if(k==='p')s=(m.cap?sqn(m.f)[0]+'x':'')+sqn(m.t)+(m.pr?'='+m.pr.toUpperCase():'');
  else{const o=all.filter(z=>z.t===m.t&&z.f!==m.f&&p.b[z.f]===p.b[m.f]),[f,r]=sqn(m.f);let d='';
    if(o.length)d=o.every(z=>sqn(z.f)[0]!==f)?f:o.every(z=>sqn(z.f)[1]!==r)?r:f+r;s=k.toUpperCase()+d+(m.cap?'x':'')+sqn(m.t)}
  return s+(check(q)?(legal(q).length?'+':'#'):'')}
const bare=s=>s.replace(/[+#!?]/g,'').replace(/0/g,'O');
function bySan(p,s,all=legal(p)){const w=bare(s);return all.find(m=>san(p,m,all).replace(/[+#]/,'')===w)}
// Net material won by a capture when both sides recapture sensibly on that square.
function see(p,m){
  const gain=SEEV[(m.cap||'p').toLowerCase()],q=make(p,m),r=legal(q).filter(x=>x.t===m.t&&(!x.pr||x.pr==='q'));
  if(!r.length)return gain;
  r.sort((a,b)=>SEEV[q.b[a.f].toLowerCase()]-SEEV[q.b[b.f].toLowerCase()]);
  return gain-Math.max(0,see(q,r[0]))}
// Squares of non-pawn pieces the side to move can win outright.
function loose(p){const o=new Set();for(const m of legal(p))if(m.cap&&m.cap.toLowerCase()!=='p'&&see(p,m)>=2)o.add(m.t);return[...o]}
const AR={p:['البيدق',0],n:['الحصان',0],b:['الفيل',0],r:['القلعة',1],q:['الوزير',0],k:['الملك',0]};
function say(p,m){
  const k=p.b[m.f].toLowerCase(),q=make(p,m),c=check(q),n=legal(q).length,[nm,fem]=AR[k];
  let s=m.cs?(m.cs==='k'?'تبييت قصير':'تبييت طويل'):`${nm} ${m.cap?`${fem?'تأخذ':'يأخذ'} ${AR[m.cap.toLowerCase()][0]} على`:'إلى'} \u2066${sqn(m.t)}\u2069`;
  if(m.pr)s+=` ويصبح ${AR[m.pr][0].slice(2)}`;
  return s+(c?(n?'، كش':'، كش مات'):n?'':'، خنق')}
function outcome(p,seen={}){
  if(!legal(p).length)return check(p)?{win:!p.w,why:'كش مات'}:{win:null,why:'خنق (Stalemate)'};
  if(p.h>=100)return{win:null,why:'قاعدة الخمسين نقلة'};
  if((seen[fullKey(p)]||0)>=3)return{win:null,why:'تكرار الموقف ثلاث مرات'};
  const l=p.b.filter(c=>c!=='.'&&c.toLowerCase()!=='k');
  if(!l.length||(l.length===1&&'nb'.includes(l[0].toLowerCase())))return{win:null,why:'لا تكفي القطع لكش مات'};
  return null}
const winp=c=>100/(1+Math.exp(-.00368208*Math.max(-1500,Math.min(1500,c))));
function parsePgn(txt){
  const out=[];
  for(const part of txt.replace(/\r/g,'').split(/\n(?=\[Event )/)){
    const h={};for(const m of part.matchAll(/^\[(\w+)\s+"(.*)"\]\s*$/gm))h[m[1]]=m[2];
    let body=part.replace(/^\[.*\]\s*$/gm,'');
    const toks=[...body.matchAll(/\{([^}]*)\}|(\()|(\))|([^\s{}()]+)/g)];
    let p=h.FEN?fromFen(h.FEN):newPos(),depth=0;const mv=[],start=p;let bad=false;
    for(const t of toks){
      if(t[2]){depth++;continue}if(t[3]){depth--;continue}if(depth)continue;
      if(t[1]!==undefined){const c=t[1].match(/%clk\s+(\d+):(\d+):([\d.]+)/);if(c&&mv.length)mv[mv.length-1].clk=+c[1]*3600+ +c[2]*60+ +c[3];continue}
      let s=t[4].replace(/^\d+\.+/,'');if(!s||/^(1-0|0-1|1\/2-1\/2|\*|\$\d+)$/.test(s))continue;
      const m=bySan(p,s);if(!m){bad=true;break}
      const q=make(p,m);mv.push({m,san:san(p,m),p,q});p=q}
    if(mv.length)out.push({h,mv,start,bad})}
  return out}
