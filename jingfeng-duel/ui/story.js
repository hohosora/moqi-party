// 人物時刻只讀取定稿與卡片。開場前已結算，跳過、關閉和重看都不會發獎。
function storyInterface({realm,ui}) {
  const panel=document.querySelector('#story');
  let id,step,complete;
  const stars=`<svg class="star-map" viewBox="0 0 500 300" aria-hidden="true" fill="currentColor">
    <path d="M52 68 117 80 169 39 195 123 329 160 426 92 472 201 381 256 329 160 205 246 195 123 117 80" stroke="currentColor" fill="none" opacity=".45"/>
    ${[[52,68],[117,80],[169,39],[195,123],[329,160],[426,92],[472,201],[381,256],[205,246]].map(([x,y],i)=>
      `<path transform="translate(${x} ${y}) scale(${i%3===0?1:.55})" d="M0 -13 2 -2 10 0 2 2 0 13 -2 2 -10 0 -2 -2Z"/>`).join('')}</svg>`;
  function show(hero,onClose) {
    id=hero;step=0;complete=onClose;
    draw();
  }
  function draw() {
    const last=step===MOMENTS[id].length,up=step>=2,h=Duel.H[id];
    const card=last?Duel.C.find(c=>c.sig===id):MOMENTS[id][step];
    const name=up?h.b:h.a;
    panel.innerHTML=`<article class="scene-page ${id} ${id}${+up}" data-scene="${step}">
      ${realm({id,up})}<div class="scene-art" aria-hidden="true">
        <div class="scene-number">${last?ui('book'):'0'+(step+1)}</div>
        ${step===1&&id==='abraham'?stars:''}<span class="actor"></span>
      </div>
      <div class="scene-top"><span><i class="slits"></i> 人物時刻</span>
        <button data-do="endStory">${last?'關閉':'跳過'} ${ui('close')}</button></div>
      <section class="scene-text"><span>${last?'本命經文':`0${step+1}　/　03`}</span>
        <h2 tabindex="-1" id="scene-title">${name}</h2>
        <p>${card.t}</p><small>${card.ref}</small>
      </section>
      <div class="scene-nav">
        <div class="scene-line" aria-hidden="true">${[0,1,2,3].map(i=>`<i class="${i<=step?'read':''}"></i>`).join('')}</div>
        <button class="btn" data-do="${last?'endStory':'nextStory'}">${last?(complete?'看結算':'回圖鑑'):step===2?'看本命經文':'下一張'} ${ui('arrow')}</button>
      </div></article>`;
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
    panel.querySelector('h2').focus({preventScroll:true});
  }
  function endStory() {
    if(!panel.open)return;
    const callback=complete;
    complete=null;
    panel.close();
    panel.replaceChildren();
    callback?.();
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();endStory()});
  return {show,actions:{
    endStory,
    nextStory:b=>{if(panel.open&&b.isConnected&&step<MOMENTS[id].length){step++;draw()}},
    replayStory:b=>show(b.dataset.hero)
  }};
}
