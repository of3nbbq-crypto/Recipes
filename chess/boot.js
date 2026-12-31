// Personal data is encrypted. The key lives only in the owner's link (#k=...) and on their device.
(async()=>{
  const K='chess-key',app=document.querySelector('#app'),b=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const get=()=>{try{return localStorage.getItem(K)}catch{return null}},put=k=>{try{localStorage.setItem(K,k)}catch{}};
  const pull=s=>(String(s).match(/(?:#k=|^)([A-Za-z0-9_-]{43})\s*$/)||[])[1];
  async function open(k){
    const r=await fetch('data.enc.json');if(!r.ok)throw new Error('net');const e=await r.json();
    const key=await crypto.subtle.importKey('raw',b(k),'AES-GCM',false,['decrypt']);
    const t=await crypto.subtle.decrypt({name:'AES-GCM',iv:b(e.iv)},key,b(e.ct));
    const x=JSON.parse(new TextDecoder().decode(t)),why={};
    for(const o of x.o){let p='';o.st=o.s.split('|').map(s=>{const i=s.indexOf(':'),n=i<0?s:s.slice(0,i);p+=' '+n;if(i>0)why[o.w+p]=s.slice(i+1);return{s:n,why:why[o.w+p]||''}})}
    globalThis.DATA=x.d;globalThis.OPEN=x.o;put(k);
    if(location.hash!=='#k='+k)history.replaceState(null,'','#k='+k);
    const s=document.createElement('script');s.src='app.js';document.body.append(s)}
  function ask(msg){
    app.innerHTML='<div class="wrap stack"><h1>نادي الشطرنج</h1><p id="bm"></p><input id="bk0" dir="ltr" autocomplete="off" aria-label="الرابط الخاص أو المفتاح" placeholder="الصق رابطك الخاص"><button class="go" id="bo">افتح النادي</button></div>';
    document.querySelector('#bm').textContent=msg;
    document.querySelector('#bo').onclick=()=>{const k=pull(document.querySelector('#bk0').value.trim());if(k)go(k);else ask('هذا ليس رابطًا صحيحًا. انسخه كاملًا كما وصلك.')}}
  async function go(k){try{await open(k)}catch(e){ask(e.message==='net'||e instanceof TypeError?'تعذر الاتصال. تأكد من الإنترنت وجرّب مرة أخرى.':'المفتاح غير صحيح. الصق رابطك الخاص كاملًا.')}}
  const k=pull(location.hash)||get();k?go(k):ask('بيانات هذا النادي مشفّرة. الصق رابطك الخاص مرة واحدة على هذا الجهاز.');
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
