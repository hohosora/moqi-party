'use strict';
async function probe(page,scene){
 return page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom}};
  const pick=s=>[...document.querySelectorAll(s)].filter(e=>!e.closest('details:not([open])')&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true})&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0);
  const rgb=s=>{const m=s.match(/^rgba?\(([^)]+)\)/);return m?m[1].split(',').map(Number):null};
  const lum=a=>a.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  const ratio=(fg,bg)=>{const a=rgb(fg),b=rgb(bg);if(!a||!b||(a.length===4&&a[3]!==1)||(b.length===4&&b[3]!==1))return null;return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)};
  const desc=e=>{const s=getComputedStyle(e);return {text:e.textContent,rect:rect(e),color:s.color,background:s.backgroundColor,backgroundImage:s.backgroundImage,opacity:s.opacity,weight:s.fontWeight,shadow:s.boxShadow,outline:s.outlineStyle,current:e.getAttribute('aria-current'),contrast:ratio(s.color,s.backgroundColor),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}};
  const els=pick('.rank-name,.named-vote-player'),names=els.map(e=>({...desc(e),tabIndex:e.tabIndex,whiteSpace:getComputedStyle(e).whiteSpace,textOverflow:getComputedStyle(e).textOverflow}));
  const steps=pick('.answer-stepper span').map(desc),edit=pick('[data-action="edit-choice"]').map(desc),tabs=pick('.bank-tab').map(desc),themes=pick('.theme-choice').map(desc);
  const tips=pick('.vote-tip').map(e=>{const parents=[];for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);parents.push({color:s.color,background:s.backgroundColor,image:s.backgroundImage});}return {text:e.textContent,parents}});
  const nameFocusChecks=[];
  // Closed <details> descendants may have nonzero DOM rects but are
  // not focusable. Test each actually displayed list independently,
  // even when the longest name currently fits, and retain clipped evidence.
  for(const kind of ['ranking','named']){
   const candidates=els.map((e,i)=>({e,i})).filter(({e})=>e.matches(kind==='ranking'?'.rank-name':'.named-vote-player'));
   if(!candidates.length)continue;
   const chosen=candidates.find(({i})=>names[i].scrollWidth>names[i].clientWidth+1)||candidates.reduce((a,b)=>names[a.i].text.length>=names[b.i].text.length?a:b);
   const {e,i}=chosen,old=document.activeElement;
   const wasClipped=names[i].scrollWidth>names[i].clientWidth+1;
   e.focus({preventScroll:true});
   nameFocusChecks.push({kind,wasClipped,focused:document.activeElement===e,whiteSpace:getComputedStyle(e).whiteSpace,fullText:e.textContent,connected:e.isConnected});
   e.blur();if(old&&old!==document.body&&old.isConnected)old.focus({preventScroll:true});
  }
  return {steps,edit,tabs,themes,tips,names,nameFocusChecks,rankRows:pick('.rank-item').length,namedRows:pick('.named-vote-entry').length};
 });
}
module.exports={probe};
