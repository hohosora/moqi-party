'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function log(name,value){fs.appendFileSync(path.join(process.env.MOQI_AUDIT_OUT,name+'.jsonl'),JSON.stringify(value)+'\n');}
async function activate(page,selector,id,key='Enter'){
 const loc=page.locator(selector).first();await loc.waitFor({state:'visible'});
 const trace=[];let found=false;
 for(let i=0;i<160;i++){
  await page.keyboard.press('Tab');
  const state=await loc.evaluate(e=>{const a=document.activeElement,s=getComputedStyle(a);return {hit:a===e,action:a.dataset?.action||a.id||a.tagName,focusVisible:a.matches(':focus-visible'),outline:s.outlineStyle,outlineWidth:s.outlineWidth,shadow:s.boxShadow};});
  trace.push(state);if(state.hit){found=true;break;}
 }
 log('keyboard',{id,selector,key,found,trace});
 assert(found,'keyboard target unreachable '+id);
 await page.keyboard.press(key);
}
async function contrastPixels(page,selector){
 const list=page.locator(selector),out=[];
 for(let i=0;i<await list.count();i++){
  const el=list.nth(i);if(!await el.isVisible())continue;
  await el.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const data=await el.evaluate(e=>{
   const s=getComputedStyle(e),r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);
   const boxes=[...range.getClientRects()].filter(b=>b.width>0&&b.height>0);
   const blocked=[];
   for(const b of boxes){for(const x of [b.left+1,(b.left+b.right)/2,b.right-1])for(const y of [b.top+1,(b.top+b.bottom)/2,b.bottom-1]){
    if(x<0||y<0||x>=innerWidth||y>=innerHeight){blocked.push({reason:'outside viewport',x,y});continue;}
    const hit=document.elementFromPoint(x,y);if(!e.contains(hit))blocked.push({reason:'obscured',x,y,by:hit?.className||hit?.tagName||null});
   }}
   return {text:e.textContent,color:s.color,style:e.getAttribute('style'),background:s.backgroundColor,backgroundImage:s.backgroundImage,blocked,boxes:boxes.map(b=>({x:b.left-r.left,y:b.top-r.top,w:b.width,h:b.height}))};
  });
  if(!/^rgb\(/.test(data.color)||!data.boxes.length){out.push({text:data.text,unresolved:true});continue;}
  let image;
  try{await el.evaluate(e=>{e.style.setProperty('color','transparent','important');e.style.setProperty('text-shadow','none','important');e.style.setProperty('-webkit-text-fill-color','transparent','important');});image=await el.screenshot({animations:'disabled',scale:'css',timeout:10000});}
  finally{await el.evaluate((e,style)=>style===null?e.removeAttribute('style'):e.setAttribute('style',style),data.style);}
  const measured=await page.evaluate(async ({image,data})=>{
   const im=new Image();im.src='data:image/png;base64,'+image;await im.decode();
   const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const ctx=cv.getContext('2d');ctx.drawImage(im,0,0);const px=ctx.getImageData(0,0,cv.width,cv.height).data;
   const lum=v=>v.slice(0,3).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
   const fg=lum(data.color.match(/\d+(?:\.\d+)?/g).map(Number));let min=Infinity,samples=0;
   for(const b of data.boxes){for(let y=Math.max(0,Math.ceil(b.y+1));y<Math.min(cv.height,Math.floor(b.y+b.h-1));y+=2)for(let x=Math.max(0,Math.ceil(b.x+1));x<Math.min(cv.width,Math.floor(b.x+b.w-1));x+=2){const k=4*(y*cv.width+x),bg=lum([px[k],px[k+1],px[k+2]]);min=Math.min(min,(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05));samples++;}}
   return {text:data.text,color:data.color,min:samples?min:null,samples};
  },{image:image.toString('base64'),data});
  out.push({...measured,background:data.background,backgroundImage:data.backgroundImage,blocked:data.blocked});
 }
 return out;
}
async function probe(page,scene){
 const state=await page.evaluate(()=>{
  const visible=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true})&&!e.closest('details:not([open])');
  const primary=[...document.querySelectorAll('button[data-action],button[data-choice],button[data-guess],.powerup')].filter(e=>visible(e)&&e.matches('[data-action="demo"],[data-action="open-host"],[data-action="open-join"],[data-action="join"],[data-action="host"],[data-action="edit-choice"],[data-action="submit"],[data-action="next"],[data-action="choose-theme"],[data-action^="tutorial-"],[data-action="bank-tab"],[data-choice],[data-guess],.powerup')).map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent.trim().slice(0,100),action:e.dataset.action||e.dataset.choice||e.dataset.guess||'powerup',w:r.width,h:r.height,disabled:!!e.disabled};});
  const guide=document.querySelector('.tutorial-guide'),main=document.querySelector('main.container');
  return {primary,guide:guide?.dataset.tutorialStep||null,focusTargets:document.querySelectorAll('.tutorial-focus').length,backdrop:getComputedStyle(main,'::after').backgroundColor,phase:window.__GAME_TEST__?.getRoom()?.phase||null,delivery:document.querySelector('.submitted strong')?.textContent||null};
 });
 await page.emulateMedia({reducedMotion:'reduce'});
 try{
  state.motion=await page.evaluate(()=>{
   const ms=s=>s.split(',').map(x=>parseFloat(x)*(x.trim().endsWith('ms')?1:1000));
   const items=[...document.querySelectorAll('.btn,.option,.theme-choice,#timer,.tutorial-guide,.retro-circuit-deck')].filter(e=>e.checkVisibility({checkVisibilityCSS:true})&&!e.closest('details:not([open])'));
   const styles=items.flatMap(e=>[null,'::before','::after'].map(p=>{const s=getComputedStyle(e,p);return {element:String(e.className),p,animation:s.animationName,animationMs:Math.max(...ms(s.animationDuration)),transitionMs:Math.max(...ms(s.transitionDuration)),scroll:s.scrollBehavior};}));
   return {matched:matchMedia('(prefers-reduced-motion: reduce)').matches,items:items.length,violations:styles.filter(x=>(x.animation!=='none'&&x.animationMs>1)||x.transitionMs>1||x.scroll==='smooth')};
  });
 }finally{await page.emulateMedia({reducedMotion:'no-preference'});}
 if(['choice','ready','guess-disabled','long-choice'].includes(scene)&&!state.guide){
  const scroll=await page.evaluate(()=>({x:scrollX,y:scrollY}));
  try{state.contrast=await contrastPixels(page,'.vote-tip,.answer-stepper span');}
  finally{await page.evaluate(({x,y})=>window.scrollTo(x,y),scroll);}
 }
 return state;
}
module.exports={activate,probe,contrastPixels};
