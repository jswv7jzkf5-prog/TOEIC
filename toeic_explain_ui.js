'use strict';

/* toeic_explain_ui.js : 共通の解説カード（正解根拠・誤答解説・SVOC/チャンク・全文和訳・AI追加質問チャット） */

window.ToeicExplainUI = (() => {
  function esc(s) {
    return typeof escapeHtml === 'function' ? escapeHtml(s || '') : String(s || '');
  }

  function render({ container, translationJa, rationaleJa, distractors, svocNote, keyVocabNote, contextText }) {
    if (!container) return;
    const chatHistory = [];
    const uid = 'chat_' + Math.random().toString(36).slice(2, 8);

    const distHtml = (Array.isArray(distractors) && distractors.length)
      ? distractors.map(d => `
          <div class="toeic-distractor-item">
            <strong>${esc(d.label || d.choice || '')}</strong>：${ToeicVocabLinker.linkifyText(d.reason || '')}
          </div>
        `).join('')
      : '';

    container.innerHTML = `
      <div class="toeic-explain-box">
        <div style="font-size:11px;color:var(--text-sub);margin-bottom:8px;">
          💡 点線の英単語をタップすると単語帳データ（意味・語源・成績）をその場で確認できます
        </div>

        ${rationaleJa ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">正解の決め手・ポイント</div>
            <div style="font-size:13.5px;line-height:1.65;white-space:pre-wrap;">${ToeicVocabLinker.linkifyText(rationaleJa)}</div>
          </div>
        ` : ''}

        ${distHtml ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">不正解の選択肢がダメな理由（ひっかけ解説）</div>
            ${distHtml}
          </div>
        ` : ''}

        ${svocNote ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">SVOC・チャンク構造</div>
            <div class="toeic-svoc-box">${ToeicVocabLinker.linkifyText(svocNote)}</div>
          </div>
        ` : ''}

        ${translationJa ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">全文の自然な和訳</div>
            <div style="font-size:13.5px;line-height:1.7;white-space:pre-wrap;">${esc(translationJa)}</div>
          </div>
        ` : ''}

        ${keyVocabNote ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">押さえておきたい表現</div>
            <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;">${ToeicVocabLinker.linkifyText(keyVocabNote)}</div>
          </div>
        ` : ''}

        <div class="toeic-explain-sec">
          <div class="toeic-explain-h">AIに追加質問する</div>
          <div class="chip-row" style="margin-bottom:8px;">
            <button type="button" class="chip ${uid}-quick" data-q="この問題の解き方を初心者向けにもっとやさしく教えて">もっとやさしく</button>
            <button type="button" class="chip ${uid}-quick" data-q="この問題に出てくるTOEIC頻出表現を3つ整理して">頻出表現まとめ</button>
            <button type="button" class="chip ${uid}-quick" data-q="本番で似たひっかけ問題を見抜くコツを教えて">ひっかけ対策</button>
          </div>
          <div class="toeic-chat-log" id="${uid}-log"></div>
          <form class="toeic-chat-form" id="${uid}-form">
            <input type="text" id="${uid}-input" placeholder="疑問を質問（例：なぜBは選べないの？）">
            <button type="submit" class="toeic-audio-btn primary" id="${uid}-send">送信</button>
          </form>
        </div>
      </div>
    `;

    const logEl = container.querySelector(`#${uid}-log`);
    const formEl = container.querySelector(`#${uid}-form`);
    const inputEl = container.querySelector(`#${uid}-input`);
    const sendBtn = container.querySelector(`#${uid}-send`);

    function appendBubble(role, text) {
      const div = document.createElement('div');
      div.className = `toeic-chat-bubble ${role === 'user' ? 'user' : 'ai'}`;
      div.innerHTML = role === 'user' ? esc(text) : ToeicVocabLinker.linkifyText(text);
      logEl.appendChild(div);
      logEl.scrollTop = logEl.scrollHeight;
      return div;
    }

    async function sendQuestion(q) {
      const trimmed = String(q || '').trim();
      if (!trimmed || sendBtn.disabled) return;
      appendBubble('user', trimmed);
      inputEl.value = '';
      sendBtn.disabled = true;
      const thinking = appendBubble('ai', '考え中...');
      try {
        const reply = await ToeicAPI.askFollowUp(contextText || '', chatHistory, trimmed);
        chatHistory.push({ role: 'user', text: trimmed }, { role: 'model', text: reply });
        thinking.innerHTML = ToeicVocabLinker.linkifyText(reply);
      } catch (err) {
        thinking.textContent = 'エラー：' + (err.message || '回答を取得できませんでした');
      } finally {
        sendBtn.disabled = false;
        logEl.scrollTop = logEl.scrollHeight;
      }
    }

    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      sendQuestion(inputEl.value);
    });
    container.querySelectorAll(`.${uid}-quick`).forEach(btn => {
      btn.addEventListener('click', () => sendQuestion(btn.dataset.q));
    });
  }

  return { render };
})();
