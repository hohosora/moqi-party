// 圖鑑與每日複習共用排句畫面。題目和正解只保留在這個對話框的工作階段。
function memoryInterface({state,save,paint,tick,dlg,verseImage,realm,ui,sfx}) {
  const {C}=Duel;
  const today=()=>Game.ymd(new Date());
  const status=i=>Memo.state(state(),i);
  const find=selector=>dlg.querySelector(selector);
  const button=(action,label,i='')=>`<button class="btn" data-do="${action}" data-i="${i}">${label}</button>`;
  // 翻開的書頁、勾和一束光。小尺寸仍能靠形狀辨認。
  const seal=(decorative=false)=>`<svg class="memo-seal" viewBox="0 0 48 48" ${decorative?'aria-hidden="true"':'role="img" aria-label="記住了"'}>
    <path fill="currentColor" d="M2 14 18 20 24 26 43 7 46 10 24 36 15 26 2 20ZM2 24 14 30 24 40 34 30 46 24V30L24 46 2 30Z"/>
    <path fill="#fff" d="M22 1 25 10 34 13 25 16 22 25 19 16 10 13 19 10Z"/></svg>`;
  const mark=i=>status(i).ok?seal():'';
  const reference=i=>`<span class="memo-ref${status(i).rf?' named':''}">${C[i].ref}</span>`;
  function entry(i) {
    const {tier,ok}=status(i);
    return button('memoryCard',['先接對一句','背經換金卡','再背一次'][tier],i)+
      (ok?`<button class="btn o" data-do="memoryName" data-i="${i}">說出出處</button>`:'');
  }
  function banner() {
    const {q,all}=state().mem;
    if(!q.length)return '';
    return `<button class="memo-strip" data-do="memoryDaily">${ui('book')}
      <span><strong>每日複習</strong><span>${q.length===all?`今天背 ${all} 節，約一分鐘。`:`今天共 ${all} 節，還有 ${q.length} 節。`}</span></span>
      ${ui('arrow')}</button>`;
  }

  let puzzle,day,quiz,source;
  function reset() {puzzle=day=quiz=source=null}
  dlg.addEventListener('close',()=>{if(!dlg.open)reset()});
  function panel(label,title,body,{art,award=false}={}) {
    dlg.innerHTML=`<section class="memory${award?' awarded':''}" aria-labelledby="memory-title">
      <header>${art??realm({id:'joseph',up:1})}
        <button class="memo-close" data-do="close" aria-label="關閉">${ui('close')}</button>
        <div class="memo-label">${label}</div><h2 id="memory-title" tabindex="-1">${title}</h2>
      </header><div class="memo-body">${body}</div></section>`;
    if(!dlg.open)dlg.showModal();
    dlg.scrollTop=0;
    find('h2').focus({preventScroll:true});
  }
  const verse=i=>`<p class="memo-text">${C[i].t}</p>`;
  function result(i,title,note,actions,award=false) {
    panel(reference(i),title,`${verse(i)}<p>${note}</p><div class="memo-actions">${actions}</div>`,
      {art:verseImage(i),award});
  }
  function unavailable() {
    reset();
    panel('進度','儲存失敗',`<p role="alert">進度沒有變更。請確認瀏覽器允許儲存資料，或檢查可用空間。</p>${button('close','返回')}`);
  }
  // 只把成功寫入的進度交回遊戲。失敗時連複習順序和點數都維持原樣。
  function commit(action,success) {
    const s=state(),next=structuredClone(s),out=action(next);
    if(out){
      if(!save(next))return unavailable();
      Object.assign(s,next);
      paint();
    }
    success(out);
  }
  function card(i) {
    reset();
    if(!state().own.includes(i))return;
    if(status(i).tier)return arrange(i);
    quiz=Game.quiz(i,0);
    const {pos,a,opt}=quiz,t=C[i].t;
    panel(reference(i),'接對一句，升銀卡',`<p class="memo-text">${t.slice(0,pos)}<span class="memo-gap active"></span>${t.slice(pos+a.length)}</p>
      ${choices(opt,'memorySilver')}`);
  }
  function choices(opt,action) {
    return `<div class="memo-choices">${opt.map((x,k)=>`<button data-do="${action}" data-k="${k}">${x}</button>`).join('')}</div>`;
  }
  function earnSilver(s,i) {
    if(!s.own.includes(i)||Memo.state(s,i).tier)return false;
    s.silver.push(i);
    return true;
  }
  function silver(k) {
    const {i,a,opt}=quiz;
    quiz=null;
    if(opt[k]!==a)return result(i,'再讀一次',`這裏接的是「${a}」。`,button('memoryCard','重來',i));
    commit(s=>earnSilver(s,i),won=>{
      if(!won)return card(i);
      sfx.gift();
      result(i,'得到銀卡','把短句排回這一節，就能換成金卡。',button('memoryCard','背經換金卡',i),true);
    });
  }

  function daily() {
    reset();
    day=today();
    if(tick(day))paint();
    if(state().mem.d!==day)return unavailable();
    const i=Memo.next(state());
    if(i===null)return dlg.close();
    arrange(i,true);
  }
  function arrange(i,hard=false) {
    const p=puzzle=hard?Memo.puzzle(i,1):Memo.puzzle(i);
    const label=hard?`每日複習　共 ${state().mem.all} 節`:reference(i);
    const title=hard?'排回這一節':status(i).tier===1?'排句換金卡':'再背一次';
    panel(label,title,`<p>依序點選短句。${hard?'有兩段來自別節經文。':`答錯 ${p.max} 次就重來。`}</p>
      <div class="memo-slots memo-text" aria-live="polite"></div>
      <div class="memo-meter"><span role="status"></span><span class="memo-count"></span></div>
      ${choices(p.tiles.map(t=>t.x),'memoryTap')}`,{art:hard?null:verseImage(i)});
    slots();
  }
  function slots(wrong=false) {
    const {at,show,max}=puzzle;
    // 空格只放標點，不用答案決定長度、屬性或無障礙名稱。
    find('.memo-slots').innerHTML=show.map(({a,x,z},n)=>n<at?a+x+z:
      `<span class="memo-blank">${a}<span class="memo-gap${n===at?' active':''}"></span>${z}</span>`).join('');
    const message=find('[role=status]');
    message.classList.toggle('miss',wrong);
    message.textContent=wrong?'這句接不上，再試試。':`排好 ${at} / ${show.length} 段`;
    find('.memo-count').textContent=`答錯 ${puzzle.wrong} / ${max} 次`;
  }
  function tap(el) {
    if(!puzzle||!el.isConnected)return;
    const p=puzzle,step=Memo.tap(p,+el.dataset.k);
    if(!step)return;
    if(step==='ok'||step==='no'){
      const keyboard=el.matches(':focus-visible');
      el.disabled=step==='ok';
      for(const option of find('.memo-choices').children)option.classList.toggle('miss',option===el&&!el.disabled);
      slots(step==='no');
      if(el.disabled){
        sfx.tap();
        if(keyboard)find('.memo-choices button:enabled')?.focus();
      }
      return;
    }
    puzzle=null;
    if(p.hard)return review(p);
    const i=p.i;
    if(step==='fail')return result(i,'再讀一次','看過全文後，再試著把短句排回來。',button('memoryCard','重來',i));
    if(status(i).tier===2)return result(i,'整節背出來了','這次是自由練習。',button('close','回圖鑑'));
    commit(s=>Memo.gold(s,p,today()),won=>{
      if(!won)return card(i);
      sfx.gift();
      result(i,'得到金卡','隔天開始複習，背對就會留下「記住了」的標記。',button('close','回圖鑑'),true);
    });
  }
  function refresh() {
    reset();
    const date=today();
    tick(date);
    if(state().mem.d!==date)return unavailable();
    paint();
    panel('每日複習','題目已更新',`<p>已排好今天的複習。</p>${Memo.next(state())===null?button('close','返回'):button('memoryDaily','看今天的題目')}`);
  }
  function review(p) {
    const date=today(),i=p.i,remembered=status(i).ok;
    // 午夜的 tick 可能已將同一節排入新的一天，舊題目不能算進去。
    if(day!==date)return refresh();
    commit(s=>Memo.review(s,p,date),out=>{
      if(!out)return refresh();
      if(!out.pass)return result(i,'再讀一次','這一節會排到最後，再背一次。',button('memoryDaily','繼續複習'));
      source=Memo.source(i,remembered?1:0);
      const {first,end,point}=out;
      const title=first?`${seal(true)} 記住了`:'整節背出來了';
      if(first||point)sfx.gift();
      panel('每日複習',title,`${end?`<p class="memo-paid">今天複習完成${point?`<strong>技能點 +${point}</strong>`:''}</p>`:''}
        ${verse(i)}<div class="memo-source"><h3>${source.full?'這節經文的出處是？':'這節經文在哪一卷書？'}</h3>
        ${choices(source.opt,'memorySource')}</div>`,{award:!!(first||point),art:realm({id:'john',up:1})});
    });
  }
  function answerSource(k) {
    const {i,a,opt}=source;
    source=null;
    const again=Memo.next(state())!==null;
    find('.memo-source').innerHTML=`<p role="status" tabindex="-1">${opt[k]===a?'答對了！':'正確出處是'} ${reference(i)}</p>
      ${again?button('memoryDaily','繼續複習'):button('close','完成')}`;
    find('.memo-source p').focus();
  }
  function name(i) {
    if(!status(i).ok)return;
    panel('自選挑戰','說出出處',`${verse(i)}<form class="memo-form">
      <label for="memo-ref">輸入書卷和章節，全名或簡寫都可以。</label>
      <input id="memo-ref" autocomplete="off" maxlength="60" required>
      <button class="btn" type="submit">確認出處</button></form>`);
    find('form').onsubmit=event=>{
      event.preventDefault();
      const text=find('input').value;
      commit(s=>Memo.nameRef(s,i,text),right=>{
        if(!right)return result(i,'再讀一次','答錯不影響進度。',button('memoryName','再試一次',i));
        sfx.gift();
        result(i,'出處答對了','卡片上的出處已經變成金色。',button('close','回圖鑑'),true);
      });
    };
  }
  return {reference,mark,entry,banner,reset,earnSilver,actions:{
    memoryCard:b=>card(+b.dataset.i), memorySilver:b=>silver(+b.dataset.k),
    memoryTap:tap, memoryDaily:daily, memorySource:b=>answerSource(+b.dataset.k),
    memoryName:b=>name(+b.dataset.i)
  }};
}
