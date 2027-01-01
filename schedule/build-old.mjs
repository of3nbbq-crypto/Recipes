// Makes old.html (for iPads and iPhones before iOS 15.4) out of index.html and sfx.js.
// Run after every change to either:  npm i --no-save esbuild lightningcss && node schedule/build-old.mjs
import{readFileSync as R,writeFileSync as W}from'fs';import{transformSync}from'esbuild';import{transform as css}from'lightningcss';
const D=new URL('.',import.meta.url);let s=R(new URL('index.html',D),'utf8');
/* the app is right-to-left only, so logical sides become plain ones */
const sides=c=>c.replace(/(margin|padding|inset)-inline-start:/g,(m,p)=>(p==='inset'?'':p+'-')+'right:').replace(/(margin|padding|inset)-inline-end:/g,(m,p)=>(p==='inset'?'':p+'-')+'left:')
 .replace(/(margin|padding|inset)-inline:([^;}"]+)/g,(m,p,v)=>{const[x,y=x]=v.trim().split(/\s+/),q=p==='inset'?'':p+'-';return`${q}right:${x};${q}left:${y}`})
 .replace(/([;{"])inset:([^;}"]+)/g,(m,b,v)=>{const a=v.trim().split(/\s+/),[t,r=t,bo=t,l=r]=a;return`${b}top:${t};right:${r};bottom:${bo};left:${l}`});
const js=c=>transformSync(c,{target:'es2017',charset:'utf8'}).code.replace(/<\/script/g,'<\\/script');
s=s.replace(/<script id="pick">[\s\S]*?<\/script>\n?/,'');
s=sides(s);
s=s.replace(/<style>([\s\S]*?)<\/style>/g,(m,c)=>{c=c.replace(/color-mix\(in srgb, ?(var\(--\w+\)|#\w+|[a-z]+) \d+%, ?transparent\)/g,'rgba(255,255,255,.16)').replace(/([\w-]+):([^;{}]*\d)dvh([^;}]*)/g,(a,p,x,y)=>`${p}:${x}vh${y};${a}`);
 return'<style>'+css({filename:'a.css',code:Buffer.from(c),minify:true,errorRecovery:true,targets:{ios_saf:11<<16|3<<8}}).code+'</style>'});
const gaps=[['#car',14],['#dots',5],['.row',12],['#toast',16],['.card h2',9],['.ch button',8],['.bb2',10],['.rvh',14],['.tb',12]].map(([q,g])=>`.nogap ${q}>*+*{margin-right:${g}px}`).join('')+['#pb','.bb','.ch','.act'].map(q=>`.nogap ${q}>*{margin:0 0 8px 8px}`).join('');
const head=`<style>dialog{display:block;position:fixed;left:0;right:0;bottom:0;z-index:50;box-sizing:border-box}dialog:not([open]){display:none!important}#dlgb{position:fixed;top:0;left:0;right:0;bottom:0;z-index:49;background:rgba(0,0,0,.72)}#toast{z-index:60}#car{padding-left:0!important}#car::after{content:"";flex:0 0 calc(50vw - var(--w)/2);height:1px}#ring{height:min(64vw,270px)}nav svg{display:block;margin:0 auto}#mic svg,#add svg,#vb svg,#prev svg,#next svg{display:block;margin:auto}${gaps}#oops{position:fixed;left:16px;right:16px;top:90px;z-index:99;background:#24222d;color:#fff;border-radius:20px;padding:18px;font:16px/1.6 sans-serif}</style>
<script>
window.onerror=function(m,f,l){if(window.__ok||document.getElementById('oops'))return;var d=document.createElement('div');d.id='oops';d.textContent='جدولي ما اشتغل على هذا الجهاز. صوّر هذه الرسالة وأرسلها لـClaude: '+m+' ('+l+') '+navigator.userAgent;(document.body||document.documentElement).appendChild(d)};
(function(){
var P=function(o,k,f){if(!o[k])Object.defineProperty(o,k,{value:f,configurable:true,writable:true})};
P(Array.prototype,'at',function(i){i=i||0;return this[i<0?this.length+i:i]});P(String.prototype,'at',Array.prototype.at);
P(Array.prototype,'flat',function(){return[].concat.apply([],this)});P(Array.prototype,'flatMap',function(f){return[].concat.apply([],this.map(f))});
P(Object,'fromEntries',function(e){var o={};Array.from(e).forEach(function(x){o[x[0]]=x[1]});return o});
P(String.prototype,'matchAll',function(r){var a=[],m,x=new RegExp(r.source,r.flags);while(m=x.exec(this))a.push(m);return a});
P(String.prototype,'replaceAll',function(a,b){return this.split(a).join(b)});P(window,'queueMicrotask',function(f){Promise.resolve().then(f)});
P(Element.prototype,'replaceChildren',function(){while(this.firstChild)this.removeChild(this.firstChild);this.append.apply(this,arguments)});
P(Promise,'allSettled',function(a){return Promise.all(Array.from(a).map(function(p){return Promise.resolve(p).then(function(v){return{status:'fulfilled',value:v}},function(e){return{status:'rejected',reason:e}})}))});
Element.prototype.scrollTo=function(x,y){var o=x&&typeof x==='object'?x:{left:x,top:y};if(o.left!=null)this.scrollLeft=o.left;if(o.top!=null)this.scrollTop=o.top};
var ws=window.scrollTo;window.scrollTo=function(x,y){x&&typeof x==='object'?ws.call(window,x.left==null?window.pageXOffset:x.left,x.top==null?window.pageYOffset:x.top):ws.call(window,x,y)};
var t=document.createElement('div');t.style.cssText='display:flex;flex-direction:column;row-gap:1px;position:absolute';t.appendChild(document.createElement('i'));t.appendChild(document.createElement('i'));document.documentElement.appendChild(t);if(t.scrollHeight!==1)document.documentElement.classList.add('nogap');t.parentNode.removeChild(t);
if(!window.PointerEvent){var send=function(n,to){return function(e){var c=e.changedTouches[0],v=new Event(n,{bubbles:true,cancelable:true});v.clientX=c.clientX;v.clientY=c.clientY;v.pointerId=1;v.pointerType='touch';v.isPrimary=true;e.target.dispatchEvent(v);if(v.defaultPrevented&&e.cancelable)e.preventDefault()}};
 [['touchstart','pointerdown'],['touchmove','pointermove'],['touchend','pointerup'],['touchcancel','pointercancel']].forEach(function(x){document.addEventListener(x[0],send(x[1]),{passive:false})});P(Element.prototype,'setPointerCapture',function(){});P(Element.prototype,'releasePointerCapture',function(){})}
window.oldDialogs=function(){var all=document.querySelectorAll('dialog'),st=[],b=document.createElement('div');b.id='dlgb';
 var layer=function(){if(!st.length){if(b.parentNode)b.parentNode.removeChild(b);return}document.body.appendChild(b);b.style.zIndex=48+st.length*2;st[st.length-1].style.zIndex=49+st.length*2};
 Array.prototype.forEach.call(all,function(d){if(typeof d.showModal==='function')return;
  Object.defineProperty(d,'open',{get:function(){return d.hasAttribute('open')},set:function(v){v?d.setAttribute('open',''):d.removeAttribute('open')}});
  d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.show=d.showModal=function(){if(d.open)return;d._f=document.activeElement;d.open=true;st.push(d);layer();var f=d.querySelector('button,input');if(f)f.focus()};
  d.close=function(){if(!d.open)return;d.open=false;st=st.filter(function(x){return x!==d});layer();if(d._f&&d._f.focus)d._f.focus();d.dispatchEvent(new Event('close'))}});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&st.length)st[st.length-1].close()})};
})();
</script>
`;
s=s.replace('</head>',()=>head+'</head>');
const sfx=js(R(new URL('sfx.js',D),'utf8'));
s=s.replace('<script src="sfx.js"></script>',()=>'<script>oldDialogs()</script>\n<script>'+sfx+'</script>');
const i=s.lastIndexOf('<script>'),j=s.lastIndexOf('</script>');s=s.slice(0,i+8)+'\n'+js(s.slice(i+8,j))+s.slice(j);
W(new URL('old.html',D),s);console.log('old.html',s.length);
