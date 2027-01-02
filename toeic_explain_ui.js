'use strict';

/* toeic_explain_ui.js : 判定バナー → ①選択肢の意味・正誤(同じ行) → ②全文翻訳 → ③わかりやすい解説 → ④AI追加質問 */

window.ToeicExplainUI = (() => {
  function esc(s) {
    return typeof escapeHtml === 'function' ? escapeHtml(s || '') : String(s || '');
  }

  function formatSvocHtml(raw) {
    const linked = ToeicVocabLinker.linkifyText(raw || '');
    return linked
      .replace(/\[S\]/gi, '<span class="svoc-tag s">S</span>')
      .replace(/\[V\]/gi, '<span class="svoc-tag v">V</span>')
      .replace(/\[O\]/gi, '<span class="svoc-tag o">O</span>')
      .replace(/\[C\]/gi, '<span class="svoc-tag c">C</span>')
      .replace(/\[M\]/gi, '<span class="svoc-tag m">M</span>');
  }

  function renderChoiceSummaryHtml(choiceGroups) {
    if (!Array.isArray(choiceGroups) || !choiceGroups.length) return '';
    return choiceGroups.map(g => {
      const headBadge = (typeof g.isCorrect === 'boolean')
        ? `<span class="toeic-pill ${g.isCorrect ? 'ok' : 'ng'}">${g.isCorrect ? '○ 正解' : '× 不正解'}</span>`
        : '';
      const headHtml = g.header
        ? `<div class="toeic-sum-group-head">
            <span style="min-width:0;flex:1;">
              <span class="toeic-sum-qen">${ToeicVocabLinker.linkifyText(g.header)}</span>
              ${g.qJa ? `<span class="toeic-sum-qja">${esc(g.qJa)}</span>` : ''}
            </span>
            ${headBadge}
          </div>`
        : '';

      const rowsHtml = (g.choices || []).map(c => {
        const cls = ['toeic-sum-row'];
        let markText = '';
        let markCls = 'is-neutral';
        if (c.isCorrect) {
          cls.push('is-correct');
          markText = c.isUserPick ? '○ あなた' : '○ 正解';
          markCls = 'is-correct';
        } else if (c.isUserPick) {
          cls.push('is-wrong-pick');
          markText = '× あなた';
          markCls = 'is-wrong-pick';
        }
        const enHtml = ToeicVocabLinker.linkifyText(c.textEn || '');
        const jaHtml = c.textJa ? `<span class="toeic-sum-sep">—</span><span class="toeic-sum-ja">${esc(c.textJa)}</span>` : '';
        return `
          <div class="${cls.join(' ')}">
            <span class="toeic-sum-letter">(${esc(c.letter)})</span>
            <div class="toeic-sum-main">
              <span class="toeic-sum-en">${enHtml}</span>${jaHtml}
            </div>
            ${markText ? `<span class="toeic-sum-mark ${markCls}">${markText}</span>` : ''}
          </div>
        `;
      }).join('');

      return `<div class="toeic-sum-group">${headHtml}<div class="toeic-sum-list">${rowsHtml}</div></div>`;
    }).join('');
  }

  function buildFallbackBilingualLines(englishFullText, translationJa) {
    const enRaw = String(englishFullText || '').trim();
    const jaRaw = String(translationJa || '').trim();
    if (!enRaw || !jaRaw) return null;
    const enParas = enRaw.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const jaParas = jaRaw.split(/\n+/).map(s => s.trim()).filter(Boolean);
    if (enParas.length > 1 && enParas.length === jaParas.length) {
      return enParas.map((textEn, idx) => ({ textEn, textJa: jaParas[idx] }));
    }
    return null;
  }

  function renderTranslationHtml(translationLines, translationJa, englishFullText, showBilingual, evidencePhrases) {
    const validLines = (Array.isArray(translationLines) && translationLines.length)
      ? translationLines.filter(l => l && (l.textEn || l.textJa))
      : buildFallbackBilingualLines(englishFullText, translationJa);

    if (validLines && validLines.length) {
      return validLines.map(line => {
        const evCls = line.isEvidence ? ' is-evidence' : '';
        const spkHtml = line.speaker ? `<span class="toeic-trans-spk">${esc(line.speaker)}</span>` : '';
        if (showBilingual && line.textEn) {
          return `
            <div class="toeic-trans-pair${evCls}">
              <div class="toeic-trans-en-line">${spkHtml}${ToeicVocabLinker.linkifyText(line.textEn, evidencePhrases)}</div>
              ${line.textJa ? `<div class="toeic-trans-ja-line">${esc(line.textJa)}</div>` : ''}
            </div>
          `;
        }
        return `
          <div class="toeic-trans-pair${evCls}">
            <div class="toeic-trans-ja-only">${spkHtml}${esc(line.textJa || '')}</div>
          </div>
        `;
      }).join('');
    }
    if (showBilingual && englishFullText) {
      return `
        <div class="toeic-trans-pair">
          <div class="toeic-trans-en-line">${ToeicVocabLinker.linkifyText(englishFullText, evidencePhrases)}</div>
          ${translationJa ? `<div class="toeic-trans-ja-line">${esc(translationJa)}</div>` : ''}
        </div>
      `;
    }
    return `<div class="toeic-trans-ja-only">${esc(translationJa || '')}</div>`;
  }

  function getDiffLabel(band) {
    const map = { '500': '500点帯（基礎）', '600': '600点帯（標準）', '730': '730点帯（応用）', '860+': '860+点帯（難問）' };
    return map[band] || (band ? `${band}点帯` : '');
  }

  function render(opts) {
    const {
      container,
      allCorrect,
      correctCount,
      totalCount,
      actualScoreBand,
      isMixMode,
      choiceGroups,
      translationTitle,
      translationLines,
      translationJa,
      englishFullText,
      evidencePhrases,
      rationaleJa,
      distractors,
      svocNote,
      keyVocabNote,
      contextText,
      isPinned,
      onTogglePin
    } = opts;
    if (!container) return;

    ToeicVocabLinker.applyMissUnderlineBodyClass();

    const chatHistory = [];
    const uid = 'exp_' + Math.random().toString(36).slice(2, 8);
    let showBilingual = true;
    let pinnedNow = !!isPinned;

    const statusCls = allCorrect ? 'is-correct' : (correctCount > 0 ? 'is-partial' : 'is-wrong');
    const statusText = (typeof totalCount === 'number')
      ? (allCorrect ? `○ 正解！（${correctCount}/${totalCount}）` : (correctCount > 0 ? `△ 一部正解（${correctCount}/${totalCount}）` : `× 不正解（${correctCount}/${totalCount}）`))
      : '解説・見直し';
    const diffBadge = actualScoreBand
      ? `<span class="toeic-pill ${isMixMode ? 'mix' : 'accent'}">${isMixMode ? '実戦ミックス → ' : '難易度：'}${esc(getDiffLabel(actualScoreBand))}</span>`
      : '';

    const distHtml = (Array.isArray(distractors) && distractors.length)
      ? distractors.map(d => `
          <div class="toeic-distractor-item">
            <strong>${esc(d.label || d.choice || '')}</strong>：${ToeicVocabLinker.linkifyText(d.reason || '')}
          </div>
        `).join('')
      : '';

    const missOn = ToeicStorage.getSettings().showMissUnderline !== false;
    const hasBilingual = (Array.isArray(translationLines) && translationLines.some(l => l.textEn)) || !!englishFullText;

    container.innerHTML = `
      <div class="toeic-judge-banner ${statusCls}" id="${uid}-judge">
        <div class="toeic-judge-top">
          <span class="toeic-judge-title">${statusText}</span>
          ${diffBadge}
        </div>
        <div class="toeic-judge-actions">
          ${typeof onTogglePin === 'function' ? `<button type="button" class="toeic-audio-btn ${pinnedNow ? 'pinned' : ''}" id="${uid}-pin">${pinnedNow ? '★ 復習ピン済' : '☆ 復習にピン留め'}</button>` : ''}
          <span class="toeic-pill" style="background:var(--surface);color:var(--text-sub);">💾 全問アーカイブ保存済</span>
        </div>
      </div>

      <div class="toeic-explain-toolbar">
        <span>青点線＝登録済（詳細） / 破線＝未登録（即登録）</span>
        <div class="toeic-toolbar-btns">
          <button type="button" class="toeic-mini-play" id="${uid}-toggle-miss">${missOn ? '未登録の下線：ON' : '未登録の下線：OFF'}</button>
          <button type="button" class="toeic-mini-play" id="${uid}-quick-add">＋ 単語を即登録</button>
        </div>
      </div>

      <div class="toeic-explain-box">
        ${Array.isArray(choiceGroups) && choiceGroups.length ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">
              <span class="toeic-explain-h-left"><span class="toeic-sec-num">1</span>選択肢の意味・正誤まとめ</span>
            </div>
            ${renderChoiceSummaryHtml(choiceGroups)}
          </div>
        ` : ''}

        ${(translationJa || (Array.isArray(translationLines) && translationLines.length)) ? `
          <div class="toeic-explain-sec">
            <div class="toeic-explain-h">
              <span class="toeic-explain-h-left"><span class="toeic-sec-num">2</span>${esc(translationTitle || '対訳・全文翻訳')}</span>
              ${hasBilingual ? `<button type="button" class="toeic-mini-play" id="${uid}-bilingual">和訳だけにする</button>` : ''}
            </div>
            <div class="toeic-trans-box" id="${uid}-trans-box">${renderTranslationHtml(translationLines, translationJa, englishFullText, showBilingual, evidencePhrases)}</div>
          </div>
        ` : ''}

        <div class="toeic-explain-sec">
          <div class="toeic-explain-h">
            <span class="toeic-explain-h-left"><span class="toeic-sec-num">3</span>わかりやすい解説</span>
          </div>

          ${rationaleJa ? `
            <div class="toeic-sub-h">正解の決め手・ポイント</div>
            <div class="toeic-rationale-box">${ToeicVocabLinker.linkifyText(rationaleJa)}</div>
          ` : ''}

          ${distHtml ? `
            <div class="toeic-sub-h">ほかの選択肢がダメな理由（ひっかけ解説）</div>
            ${distHtml}
          ` : ''}

          ${svocNote ? `
            <div class="toeic-sub-h">SVOC・チャンク構造</div>
            <div class="toeic-svoc-box">${formatSvocHtml(svocNote)}</div>
          ` : ''}

          ${keyVocabNote ? `
            <div class="toeic-sub-h">押さえておきたい表現・言い換え</div>
            <div class="toeic-distractor-item" style="white-space:pre-wrap;">${ToeicVocabLinker.linkifyText(keyVocabNote)}</div>
          ` : ''}
        </div>

        <div class="toeic-explain-sec">
          <div class="toeic-explain-h">
            <span class="toeic-explain-h-left"><span class="toeic-sec-num">4</span>AIに追加質問する</span>
          </div>
          <div class="chip-row" style="margin-bottom:8px;">
            <button type="button" class="chip ${uid}-quick" data-q="この問題の解き方を初心者向けにもっとやさしく教えて">もっとやさしく</button>
            <button type="button" class="chip ${uid}-quick" data-q="この問題に出てくるTOEIC頻出表現を3つ整理して">頻出表現まとめ</button>
            <button type="button" class="chip ${uid}-quick" data-q="本番で似たひっかけ問題を見抜くコツを教えて">ひっかけ対策</button>
            <button type="button" class="chip ${uid}-quick" data-q="この英文の文法や品詞のかかり方をもう少しかみ砕いて教えて">文法を詳しく</button>
          </div>
          <div class="toeic-chat-log" id="${uid}-log"></div>
          <form class="toeic-chat-form" id="${uid}-form">
            <input type="text" id="${uid}-input" placeholder="疑問を質問（例：なぜBは選べないの？）">
            <button type="submit" class="toeic-audio-btn primary" id="${uid}-send">送信</button>
          </form>
        </div>
      </div>
    `;

    // ピン留めボタン
    const pinBtn = container.querySelector(`#${uid}-pin`);
    if (pinBtn && typeof onTogglePin === 'function') {
      pinBtn.addEventListener('click', () => {
        pinnedNow = !!onTogglePin();
        pinBtn.classList.toggle('pinned', pinnedNow);
        pinBtn.textContent = pinnedNow ? '★ 復習ピン済' : '☆ 復習にピン留め';
      });
    }

    // 未登録語の下線ON/OFF
    const missBtn = container.querySelector(`#${uid}-toggle-miss`);
    if (missBtn) {
      missBtn.addEventListener('click', () => {
        const cur = ToeicStorage.getSettings().showMissUnderline !== false;
        ToeicStorage.saveSettings({ showMissUnderline: !cur });
        ToeicVocabLinker.applyMissUnderlineBodyClass();
        missBtn.textContent = !cur ? '未登録の下線：ON' : '未登録の下線：OFF';
      });
    }

    // 手動で単語・熟語を即登録
    const quickAddBtn = container.querySelector(`#${uid}-quick-add`);
    if (quickAddBtn) {
      quickAddBtn.addEventListener('click', () => {
        ToeicVocabModal.openQuickAdd('', contextText || '');
      });
    }

    // 英文⇔和訳 並列トグル
    const biBtn = container.querySelector(`#${uid}-bilingual`);
    const transBox = container.querySelector(`#${uid}-trans-box`);
    if (biBtn && transBox) {
      biBtn.addEventListener('click', () => {
        showBilingual = !showBilingual;
        biBtn.textContent = showBilingual ? '和訳だけにする' : '対訳に戻す';
        transBox.innerHTML = renderTranslationHtml(translationLines, translationJa, englishFullText, showBilingual, evidencePhrases);
      });
    }

    // AI追加質問ミニチャット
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
