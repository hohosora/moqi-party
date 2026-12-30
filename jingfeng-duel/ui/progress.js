// 輸入和預覽都只操作備份副本，確認時才交給遊戲儲存。
function progressInterface({state, replace, ui, realm}) {
  const dialog=document.querySelector('#progress');
  const find=selector=>dialog.querySelector(selector);
  let pending=null;
  const cancel='<button class="btn o" data-do="cancelProgress">取消</button>';
  const errorText='這段備份碼不完整，請整段重新複製。';

  function show(title,body) {
    dialog.innerHTML=`<header>${realm({id:'joseph',up:0})}<h2 id="progress-title" tabindex="-1">${title}</h2>
      <button class="progress-close" aria-label="關閉" data-do="cancelProgress">${ui('close')}</button>
      </header>${body}`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    find('h2').focus({preventScroll:true});
  }
  function cancelProgress() {
    pending=null;
    dialog.close();
  }
  dialog.addEventListener('close',()=>{
    if(!dialog.open){
      pending=null;
      dialog.replaceChildren();
    }
  });

  function backup() {
    let code;
    try {code=Save.toCode(state())}
    catch {
      show('無法產生備份碼','<p role="alert">請稍後重試。目前進度沒有變更。</p>');
      return;
    }
    show('備份進度',`<p>換手機或清除瀏覽資料前，把這段文字存到備忘錄或傳給自己。</p>
      <label for="backup-code">你的備份碼</label>
      <textarea id="backup-code" readonly spellcheck="false" rows="4"></textarea>
      <div role="status" class="copy-note">也可以長按文字，全選後複製。</div>
      <div class="progress-actions">
        <button class="btn o" data-do="cancelProgress">關閉</button>
        <button class="btn" data-do="copyCode">複製備份碼</button>
      </div>`);
    find('textarea').value=code;
  }
  async function copyCode(button) {
    const field=find('#backup-code'), note=find('.copy-note');
    try {
      await navigator.clipboard.writeText(field.value);
      note.textContent='已複製';
      button.textContent='再複製一次';
    } catch {
      if(!dialog.open||!field.isConnected)return;
      field.focus();
      field.select();
      note.textContent='無法自動複製，請長按文字，全選後複製。';
    }
  }
  function restore() {
    pending=null;
    show('還原進度',`<p>貼上完整的備份碼。下一步會先顯示備份內容，確認後才會還原。</p>
      <label for="restore-code">備份碼</label>
      <textarea id="restore-code" rows="4" placeholder="JF2.…" autocomplete="off"
        spellcheck="false" autocapitalize="off" aria-describedby="restore-error"></textarea>
      <div id="restore-error" role="alert"></div>
      <div class="progress-actions">${cancel}<button class="btn" data-do="previewCode">查看備份 ${ui('arrow')}</button></div>`);
    find('textarea').addEventListener('input',event=>{
      event.target.removeAttribute('aria-invalid');
      find('#restore-error').textContent='';
    });
  }
  function summary(s) {
    return [s.heroes.length,s.own.length,Object.values(s.goals).flat().filter(Boolean).length,
      Object.values(s.crown).filter(Boolean).length];
  }
  function previewCode() {
    const field=find('#restore-code');
    pending=Save.fromCode(field.value);
    if(!pending){
      field.setAttribute('aria-invalid','true');
      find('#restore-error').textContent=errorText;
      field.focus();
      field.select();
      return;
    }
    // 還沒打過第一局也能從圖鑑背經，換機提示不能漏掉這些進度。
    const current=state(), hasProgress=current.seen||current.silver.length||current.gold.length||current.deck.mine;
    const local=hasProgress?summary(current):null, incoming=summary(pending);
    show('確認還原',`<table class="progress-table" aria-label="進度比較">
      <thead><tr><th scope="col">項目</th>${local?'<th scope="col">這台裝置</th>':''}<th scope="col">這份備份</th></tr></thead>
      <tbody>${['人物','經文','小燈','皇冠'].map((label,i)=>`<tr><th scope="row">${label}</th>
        ${local?`<td>${local[i]}</td>`:''}<td>${incoming[i]}</td></tr>`).join('')}</tbody>
      </table>
      <p class="replace-note">${local?'還原後會蓋掉這台裝置現在的進度，不能復原。':'確認後就能接著玩。'}</p>
      <div id="restore-error" role="alert"></div>
      <div class="progress-actions">${cancel}<button class="btn" data-do="confirmRestore">確認還原</button></div>`);
  }
  function confirmRestore() {
    if(!pending||!dialog.open)return;
    if(!replace(pending)){
      find('#restore-error').textContent='儲存失敗，目前進度沒有變更。請確認瀏覽器允許儲存資料，或檢查可用空間。';
      return;
    }
    cancelProgress();
  }
  return {backup,copyCode,restore,previewCode,cancelProgress,confirmRestore};
}
