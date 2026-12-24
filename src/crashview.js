import { walletHTML, paintWallets } from './wallet.js?v=20261224122606';
/* Highway Overdose – Crash- und Ergebnisansicht (Vorlage HO-Crash-Redesign, vorlage/crash.mjs).
   Rein darstellend: Anzeigen, Details öffnen/schließen und Neuzeichnen buchen nichts.
   Eine Instanz pro Bühne. Aktionen kommen als Handler von außen (next | resume | finish | double). */
const shapes={
 road:'<path d="M7 3 2 21M17 3l5 18M12 3v3m0 4v3m0 4v4"/>',
 route:'<circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M9 18h8.5a3 3 0 0 0 0-6h-11a3 3 0 0 1 0-6H15"/>',
 cup:'<path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v1c0 3 1.8 5 4.7 5M18 5h4v1c0 3-1.8 5-4.7 5M12 14v4m-5 3h10m-8 0 1-3h4l1 3"/>',
 flag:'<path d="M4 21V4m0 0C11-1 14 8 21 3v11c-7 5-10-4-17 1z"/><path stroke="none" fill="currentColor" d="M4 4q2-1.4 4.2-1.1v5.5Q6 8.1 4 9.5zm4.2 4.4q2.2.3 4.3 1v5.5l-4.3-1zm4.3-4.5q2.1.9 4.3 1v5.5l-4.3-1zm4.3 6.5Q19 10.1 21 8.5V14q-2 1.5-4.2 1.9z"/>',
 bars:'<path d="M3 19.5h18M5 15V9m7 6V3m7 12V6" stroke-width="2.25"/>',
 arr:'<path d="m9 5 7 7-7 7"/>',
 double:'<path d="m4 5 6 7-6 7m9-14 6 7-6 7"/>',
 close:'<path d="M5 5l14 14m0-14L5 19"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 play:'<circle cx="12" cy="12" r="8.5"/><path d="M10.2 8.6v6.8l5.6-3.4z"/>'
}
const pic=k=>'<svg aria-hidden="true" class="pic '+k+'" viewBox="0 0 24 24">'+shapes[k]+'</svg>'
const gem=k=>'<i aria-hidden="true" class="gem '+k+'"></i>'
const esc=v=>String(v??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[k]))
const num=n=>Math.round(Number(n)||0).toLocaleString('de-DE')
const km=m=>(m/1000).toFixed(1).replace('.',',')+' km'
const metric=(label,v,icon,highlight=false)=>'<div class="fact '+(highlight?'new':'')+'">'+pic(icon)+'<div><small>'+esc(label)+'</small><b data-fit>'+esc(v)+'</b></div></div>'
const prize=(k,v,l)=>'<div class="reward '+k+'">'+gem(k)+'<div><b data-fit>'+esc(v)+'</b><small>'+esc(l)+'</small></div></div>'
const row=(l,v,n)=>'<div class="entry"><span>'+esc(l)+(n>1?'<small>×'+num(n)+'</small>':'')+'</span><b data-fit>'+esc(v)+'</b></div>'
const sub=(l,v,asset='')=>'<h3 class="sub"><em>'+(asset?gem(asset):'')+esc(l)+'</em><b data-fit>'+esc(v)+'</b></h3>'
const body=(d)=>{
 const points=(d.points||[]).map(r=>row(r.label,num(r.value),r.n)).join('')
 const coins=(d.credits||[]).map(r=>row(r.label,num(r.cr),r.n)).join('')
 const tasks=(d.tasks||[]).map(s=>'<div class="htask">'+pic('check')+'<span>'+esc(s)+'</span></div>').join('')
 const ranked=d.ranked?'<section class="block">'+sub('Bestenliste',num(d.ranked.score)+' Pkt.')+'<p class="explain">Gewertet wird die Fahrt bis zur Rettung bei '+km(d.ranked.meters)+'. Die Punkte danach zählen nur zum Rundenergebnis.</p></section>'
  :d.excluded?'<section class="block">'+sub('Bestenliste','–')+'<p class="explain">'+esc(d.excluded)+'</p></section>':''
 return '<section class="block">'+sub('Punkte',num(d.score))+points+'</section>'+
  (d.coins!=null?'<section class="block hcoin">'+sub('Münzen','+'+num(d.coins),'hcoin')+coins+'</section>':'')+
  (d.diamonds>0?'<section class="block">'+sub('Diamanten','+'+num(d.diamonds),'diamond')+'</section>':'')+
  (d.xp!=null||tasks?'<section class="block xp">'+sub(d.xp!=null?'Battle Pass':'Aufgaben',d.xp!=null?'+'+num(d.xp)+' XP':'',d.xp!=null?'xp':'')+tasks+'</section>':'')+ranked
}
function frame(d,auto=''){
 const life=!!d.offerHeart,vid=!life&&!!d.offerVideo
 const title=d.title||'Crash'
 const resultTitle=esc(title)+(title==='Crash'?'<span aria-hidden="true">.</span>':'')
 const stat=metric('Distanz',km(d.meters),'route')+(d.best!=null?metric(d.record?'Neuer Rekord':'Rekord',d.bestText||num(d.best),'cup',!!d.record):'')
 const rank=d.ranked?'<section class="ranking">'+pic('flag')+'<div class="ranktitle"><b>Bestenliste</b><small>Bis zur Rettung</small></div><div class="rankno"><span data-fit>'+num(d.ranked.score)+' Pkt.</span><small>'+km(d.ranked.meters)+'</small></div></section>'
  :d.excluded?'<section class="ranking off">'+pic('flag')+'<div class="ranktitle"><b>Bestenliste</b><small>'+esc(d.excluded)+'</small></div></section>':''
 const rewards=(d.coins!=null?prize('hcoin','+'+num(d.coins),'Münzen'):'')+(d.xp!=null?prize('xp','+'+num(d.xp)+' XP','Battle Pass'):'')+(d.diamonds>0?prize('diamond','+'+num(d.diamonds),d.diamonds===1?'Diamant':'Diamanten'):'')
 const out='<div class="cwal">'+walletHTML({locked:true})+'</div>'+rank+(rewards?'<section><h2 class="heading">Belohnungen</h2><div class="awards">'+rewards+'</div>'+(d.double?'<button class="adbl" data-act="double">'+pic('play')+'<span>Münzen verdoppeln</span><small>Video</small></button>':'')+'</section>':'')+
  '<button class="details" data-act="details" aria-haspopup="dialog">'+pic('bars')+'Rundendetails'+pic('arr')+'</button>'
 const revive='<section class="life"><div class="lifeart">'+gem('heart')+'</div><h2>Zurück ins Rennen?</h2><p>Fahre mit '+num(d.score)+' Punkten weiter. '+esc(d.heartNote||'Für die Bestenliste zählt nur die Fahrt bis hierher.')+'</p></section>'
 const video='<section class="life ad-copy"><div class="ad-symbol" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"><path d="M47 13A25 25 0 1 1 15 14L21 10M9 8l13 1-1 13"/><path fill="currentColor" stroke="none" d="M26 20L46 32 26 44Z"/></svg></div><h2>Weiterfahren?</h2><p>Sieh dir ein Werbevideo vollständig an und fahre mit <strong>'+num(d.score)+' Punkten</strong> weiter.</p></section>'
 const videoActs='<button type="button" class="video-cta" data-act="video" aria-label="Werbung ansehen und weiterfahren"><span class="video-mark" aria-hidden="true"><svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="28" height="22" rx="4"/><path d="M13 11l8 5-8 5z" fill="currentColor" stroke-linejoin="round"/></svg></span><span class="video-label"><small>WERBUNG</small>Video ansehen &amp; weiterfahren</span><svg class="video-arrows" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m3 5 6 7-6 7M12 5l6 7-6 7"/></svg></button><button type="button" class="cancel" data-act="finish">Runde beenden</button>'
 const actions=vid?videoActs:life?'<button class="go" data-act="resume">Extraleben einsetzen</button><button class="cancel" data-act="finish">Runde beenden</button><p class="note">Beim Beenden verfällt dein Extraleben.</p>':'<button class="go" data-act="next">Weiter '+pic('double')+'</button>'
 return '<div class="layer"><div class="scroll"><header class="hero'+(auto?' eigen':'')+'">'+auto+'<div class="brand"><div class="mark" role="img" aria-label="Highway Overdose"></div><div class="mode">'+pic('road')+esc(d.mode)+'</div></div><h1 class="'+(title.length>7?'long':'')+'" data-fit>'+resultTitle+'</h1></header>'+
 '<div class="main"><section class="summary"><div class="fig"><b class="big" data-fit>'+num(d.score)+'</b><span class="caption">'+(life||vid?'Punkte':'Punkte gesamt')+'</span></div><div class="facts">'+stat+'</div></section>'+
 (life?revive:vid?video:out)+'</div></div><footer class="bottom">'+actions+'</footer>'+
 '<div class="backdrop" hidden><section role="dialog" aria-modal="true" aria-label="Rundendetails" class="sheet"><header class="sheethead"><h2>Rundendetails</h2><button class="close" aria-label="Rundendetails schließen" data-act="close">'+pic('close')+'</button></header><div class="lines" tabindex="0">'+(life||vid?'':body(d))+'</div></section></div></div>'
}
export function createCrashView(host,{ruhig=()=>matchMedia('(prefers-reduced-motion: reduce)').matches,auto=()=>''}={}){
 const el=document.createElement('section')
 el.className='hoc'
 el.hidden=true
 el.setAttribute('aria-label','Rundenergebnis')
 el.setAttribute('role','dialog')
 el.setAttribute('aria-modal','true')
 el.tabIndex=-1
 host.append(el)
 let handlers=null,opened=0,token=0,offer=false,busy=false,source,countFrame=0,total=''
 const find=s=>el.querySelector(s)
 function stopCount(){
  cancelAnimationFrame(countFrame)
  countFrame=0
  const label=find('.big')
  if(label)label.textContent=total
 }
 function count(score){
  if(ruhig()||!score||!find('.backdrop').hidden)return
  const label=find('.big')
  const t0=performance.now()
  label.setAttribute('aria-label',total)
  function step(now){
   const f=Math.min(1,Math.max(0,(now-t0)/540))
   label.textContent=num(score*(1-(1-f)**3))
   if(f<1)countFrame=requestAnimationFrame(step)
   else stopCount()
  }
  step(t0)
 }
 function fit(){
  if(el.hidden)return
  const nodes=[...el.querySelectorAll('[data-fit]')]
  const active=find('.big')
  const shown=active?.textContent
  if(countFrame&&active)active.textContent=total
  for(const a of nodes)a.style.fontSize=''
  for(const a of nodes){
   if(a.scrollWidth>a.clientWidth+1&&a.clientWidth>0){
    const size=parseFloat(getComputedStyle(a).fontSize)
    a.style.fontSize=Math.max(14,Math.floor(size*a.clientWidth/a.scrollWidth)-1)+'px'
   }
  }
  if(countFrame&&active)active.textContent=shown
 }
 const observer=new ResizeObserver(fit)
 observer.observe(el)
 function hide(){
  stopCount()
  token++;handlers=null;offer=false;busy=false;el.hidden=true;el.replaceChildren()
  if(source?.isConnected)source.focus({preventScroll:true})
  source=null
 }
 function show(data,callbacks={}){
  if(el.hidden)source=document.activeElement
  stopCount()
  total=num(data.score)
  const id=++token
  handlers=callbacks;offer=data.offerHeart?'heart':data.offerVideo?'video':false;busy=false
  el.innerHTML=frame(data,auto());requestAnimationFrame(()=>paintWallets(el))
  el.hidden=false
  opened=performance.now()
  el.focus({preventScroll:true})
  fit()
  document.fonts.ready.then(()=>{if(id===token){fit();count(data.score)}})
 }
 /** Werbevideo: Ansicht bleibt gesperrt sichtbar, bis das Ergebnis feststeht. Nur bestätigte Belohnung rettet. */
 async function video(){
  if(!handlers?.video||busy)return
  busy=true
  const id=token
  el.querySelectorAll('.bottom button').forEach(b=>{b.disabled=true})
  const lab=find('.video-label');if(lab)lab.lastChild.textContent='Video läuft …'
  const h=handlers
  let ok=false
  try{ok=await h.video()}catch{ok=false}
  if(id!==token)return                                       // verspätet: Ansicht wurde inzwischen ersetzt
  // kein Video oder vorher geschlossen: kurz sagen, warum die Fahrt jetzt endet
  if(ok!==true){if(lab)lab.lastChild.textContent='Keine Belohnung, Fahrt wird gewertet';await new Promise(r=>setTimeout(r,1400));if(id!==token)return}
  const cb=ok===true?h.rewarded:h.finish
  hide()
  if(typeof cb==='function')cb()
 }
 async function double(btn){
  if(!handlers?.double||btn.disabled||performance.now()-opened<600)return
  btn.disabled=true;btn.querySelector('small').textContent='Video läuft …'
  const id=token,ok=await handlers.double().catch(()=>false)
  if(id!==token)return
  if(ok&&ok.coins!=null){
   const b=find('.reward.hcoin b');if(b)b.textContent='+'+num(ok.coins)
   const s=find('.block.hcoin');if(s){s.querySelector('.sub b').textContent='+'+num(ok.coins);s.insertAdjacentHTML('beforeend',row('Mit Video verdoppelt',num(ok.added)))}
   btn.classList.add('done');btn.querySelector('span').textContent='Münzen verdoppelt';btn.querySelector('small').textContent='+'+num(ok.added)
  }else{btn.disabled=false;btn.querySelector('small').textContent='Kein Video – nochmal'}
 }
 function details(active){
  if(el.hidden||offer)return
  const bg=find('.backdrop')
  if(!bg||active===!bg.hidden)return
  stopCount()
  bg.hidden=!active
  find('.scroll').inert=find('.bottom').inert=active
  if(active)find('.lines').scrollTop=0
  find(active?'.close':'.details').focus({preventScroll:true})
  handlers?.onDetails?.(active)
 }
 el.addEventListener('keydown',e=>{
  if(el.hidden)return
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();details(false);return}
  if(e.key==='Tab'){
   const fields=[...el.querySelectorAll('button,[tabindex="0"]')].filter(n=>n.getClientRects().length&&!n.closest('[inert]'))
   if(!fields.length)return
   const i=fields.indexOf(document.activeElement)
   if(i<0||(!e.shiftKey&&i===fields.length-1)||(e.shiftKey&&i===0)){
    e.preventDefault();fields[e.shiftKey?fields.length-1:0].focus()
   }
  }
 })
 for(const name of ['pointerdown','pointerup','touchstart','touchend'])el.addEventListener(name,e=>e.stopPropagation(),{passive:true})
 el.addEventListener('click',e=>{
  e.stopPropagation()
  if(el.hidden||!handlers)return
  const act=e.target.closest('[data-act]')?.dataset.act
  if(!find('.backdrop').hidden){if(act==='close'||e.target===find('.backdrop'))details(false);return}
  if(act==='details'){details(true);return}
  if(act==='double'){double(e.target.closest('[data-act]'));return}
  if(performance.now()-opened<600)return
  if(busy)return                                            // Videoprüfung läuft: alles gesperrt
  if(offer==='video'&&act==='video'){video();return}
  if(offer==='heart'?!['resume','finish'].includes(act):offer==='video'?act!=='finish':act!=='next')return
  const callback=handlers[act]
  if(typeof callback!=='function')return
  hide()
  callback()
 })
 /** „Zurück“: erst die Rundendetails, dann „Weiter“. Eine Rettungsfrage bleibt stehen: die Entscheidung trifft nur der Fahrer. */
 function zurueck(){
  if(el.hidden)return
  if(!find('.backdrop').hidden){details(false);return}
  if(offer||busy||performance.now()-opened<600)return
  find('[data-act="next"]')?.click()
 }
 return {show,hide,details,zurueck,get open(){return !el.hidden},get offer(){return !el.hidden&&!!offer},get offerKind(){return el.hidden?false:offer},destroy(){hide();observer.disconnect();el.remove()}}
}
