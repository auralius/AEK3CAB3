'use strict';
const slides=[...document.querySelectorAll('.slide')], deck=document.querySelector('#deck');
const prev=document.querySelector('#prev'),next=document.querySelector('#next'),jump=document.querySelector('#jump'),count=document.querySelector('#count'),progress=document.querySelector('#progress'),view=document.querySelector('#view'),full=document.querySelector('#full');
let current=1, all=false;
function fromHash(){
  const index=slides.findIndex(slide=>location.hash==='#'+slide.id);
  return index<0?1:index+1;
}
function render(n,scroll=true){current=Math.min(slides.length,Math.max(1,n));slides.forEach((s,i)=>s.classList.toggle('active',i===current-1));jump.value=current;count.textContent=`${current} / ${slides.length}`;progress.style.width=`${current/slides.length*100}%`;prev.disabled=current===1;next.disabled=current===slides.length;if(scroll){if(all)slides[current-1].scrollIntoView({block:'start'});else window.scrollTo(0,0);}}
function go(n){
  n=Math.min(slides.length,Math.max(1,n));
  const id=slides[n-1].id;
  if(location.hash!=='#'+id)location.hash=id;
  else render(n);
}
window.addEventListener('hashchange',()=>render(fromHash()));prev.onclick=()=>go(current-1);next.onclick=()=>go(current+1);jump.onchange=()=>go(Number(jump.value));document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(Number(b.dataset.go)));
view.onclick=()=>{all=!all;deck.classList.toggle('all',all);view.textContent=all?'Slide mode':'All slides';view.setAttribute('aria-pressed',String(all));render(current);};
if(!document.documentElement.requestFullscreen)full.hidden=true;
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){full.textContent='Fullscreen unavailable';}};
document.addEventListener('fullscreenchange',()=>{full.textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';});
const dialog=document.querySelector('#lightbox'),large=document.querySelector('#large-image');document.querySelectorAll('.zoom').forEach(b=>b.onclick=()=>{large.src=b.dataset.image;large.alt=b.dataset.caption;document.querySelector('#image-caption').textContent=b.dataset.caption;dialog.showModal();});document.querySelector('#close-image').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
document.addEventListener('keydown',e=>{if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT','TEXTAREA','PRE'].includes(e.target.tagName)||(e.key===' '&&['BUTTON','SUMMARY'].includes(e.target.tagName)))return;if(['ArrowRight','PageDown',' '].includes(e.key)&&!all){e.preventDefault();go(current+1);}else if(['ArrowLeft','PageUp'].includes(e.key)&&!all){e.preventDefault();go(current-1);}else if(e.key==='Home'&&!all){e.preventDefault();go(1);}else if(e.key==='End'&&!all){e.preventDefault();go(slides.length);}});
document.querySelectorAll('.copy').forEach(b=>b.onclick=async()=>{const text=document.getElementById(b.dataset.code).textContent;try{await navigator.clipboard.writeText(text);b.textContent='Copied!';}catch(e){const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();let ok=false;try{ok=document.execCommand('copy');}catch(_){}area.remove();b.textContent=ok?'Copied!':'Use Download code';}setTimeout(()=>b.textContent='Copy code',1800);});
render(fromHash(),false);
