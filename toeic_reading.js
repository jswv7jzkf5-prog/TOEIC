'use strict';

/* toeic_reading.js : Part 5（短文穴埋め）・Part 6（長文穴埋め）・Part 7（長文読解）プロンプト＆専用UI */

function _normReadLetter(val) {
  return String(val || '').replace(/[^A-D]/gi, '').toUpperCase().slice(0, 1);
}

window.ToeicPart5 = (() => {
  function buildPrompt(opts) {
    const vocabHint = (opts.targetVocab && opts.targetVocab.length)
      ? `Incorporate at least 1 of these target TOEIC vocabulary words (either as the correct answer or in the sentence context): ${opts.targetVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Reading Part 5 (Incomplete Sentences) question calibrated for target score ${opts.scoreBand}.
${vocabHint}
Use "_______" for the single blank.
Return strictly this JSON schema:
{
  "categoryJa": "品詞問題 / 語彙問題 / 動詞の形・時制 / 接続詞・前置詞 / 代名詞・関係詞 のいずれか",
  "sentenceEn": "Business English sentence with _______ for the blank.",
  "completedSentenceEn": "Full sentence with the correct answer filled in.",
  "translationJa": "完成文の自然な日本語訳",
  "choices": [
    { "letter": "A", "textEn": "option A", "meaningJa": "品詞・意味", "whyWrong": "不正解理由（正解なら空文字）" },
    { "letter": "B", "textEn": "option B", "meaningJa": "品詞・意味", "whyWrong": "不正解理由" },
    { "letter": "C", "textEn": "option C", "meaningJa": "品詞・意味", "whyWrong": "不正解理由" },
    { "letter": "D", "textEn": "option D", "meaningJa": "品詞・意味", "whyWrong": "不正解理由" }
  ],
  "answer": "A or B or C or D",
  "evidencePhrase": "空所の前後で正解の決め手になる短い英語フレーズ",
  "rationaleJa": "正解の決め手（日本語でわかりやすく）",
  "svocNote": "完成文のSVOC・チャンク構造分解（例: [S] The committee / [V] approved / [O] the revised budget ...）",
  "keyVocabNote": "重要語句・コロケーション（日本語）"
}`;
  }

  function render(root, data, { onGraded }) {
    let answered = false;
    const answerLetter = _normReadLetter(data.answer);
    const choices = (Array.isArray(data.choices) ? data.choices : []).map((c, idx) => ({
      letter: _normReadLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
      textEn: c.textEn || '',
      meaningJa: c.meaningJa || '',
      whyWrong: c.whyWrong || ''
    }));

    root.innerHTML = `
      <div class="toeic-q-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="toeic-pill accent" id="p5-cat">Part 5 短文穴埋め</span>
          <button type="button" class="toeic-mini-play" id="p5-speak">🔊 英文を聞く</button>
        </div>
        <div class="toeic-q-stem" id="p5-stem" style="font-size:16px;line-height:1.7;"></div>
        <div class="toeic-choices" id="p5-choices"></div>
      </div>
      <div id="p5-explain"></div>
    `;

    function renderStem() {
      const el = root.querySelector('#p5-stem');
      if (!answered) {
        el.textContent = data.sentenceEn || '';
      } else {
        root.querySelector('#p5-cat').textContent = `分類：${data.categoryJa || '文法・語彙'}`;
        el.innerHTML = ToeicVocabLinker.linkifyText(data.completedSentenceEn || data.sentenceEn || '', data.evidencePhrase);
      }
    }

    function renderChoices(picked) {
      const box = root.querySelector('#p5-choices');
      box.innerHTML = choices.map(c => {
        let cls = 'toeic-choice-btn';
        if (answered) {
          if (c.letter === answerLetter) cls += ' correct';
          else if (c.letter === picked) cls += ' wrong';
        }
        return `<button type="button" class="${cls}" data-letter="${c.letter}" ${answered ? 'disabled' : ''}>
          <span class="toeic-choice-letter">${c.letter}</span>
          <div>
            <div style="font-weight:700;">${answered ? ToeicVocabLinker.linkifyText(c.textEn) : escapeHtml(c.textEn)}</div>
            ${answered && c.meaningJa ? `<div style="font-size:12px;color:var(--text-sub);">${escapeHtml(c.meaningJa)}</div>` : ''}
          </div>
        </button>`;
      }).join('');
    }

    renderStem();
    renderChoices(null);

    root.querySelector('#p5-speak').addEventListener('click', () => {
      const txt = answered ? (data.completedSentenceEn || data.sentenceEn || '') : String(data.sentenceEn || '').replace(/_+/g, 'blank');
      ToeicTTS.speakSentence(txt);
    });

    root.querySelector('#p5-choices').addEventListener('click', (e) => {
      if (answered) return;
      const btn = e.target.closest('.toeic-choice-btn');
      if (!btn) return;
      answered = true;
      const picked = btn.dataset.letter;
      const isCorrect = picked === answerLetter;
      renderStem();
      renderChoices(picked);

      ToeicExplainUI.render({
        container: root.querySelector('#p5-explain'),
        translationJa: data.translationJa,
        rationaleJa: data.rationaleJa,
        distractors: choices.filter(c => c.letter !== answerLetter).map(c => ({
          label: `(${c.letter}) ${c.textEn}`,
          reason: c.whyWrong
        })),
        svocNote: data.svocNote,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 5 (${data.categoryJa || ''})\n${data.sentenceEn || ''}\nChoices: ${choices.map(c => `${c.letter}:${c.textEn}`).join(', ')}\nAnswer: ${answerLetter}`
      });

      onGraded({ correct: isCorrect ? 1 : 0, total: 1, summary: `Part 5 [${data.categoryJa || '文法'}]: ${(data.sentenceEn || '').slice(0, 44)}` });
    });
  }

  return { part: 5, title: 'Part 5 短文穴埋め', buildPrompt, render };
})();

window.ToeicPart6 = (() => {
  function buildPrompt(opts) {
    const vocabHint = (opts.targetVocab && opts.targetVocab.length)
      ? `Naturally include 2-3 of these TOEIC vocabulary words in the passage: ${opts.targetVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Reading Part 6 (Text Completion) business document (email, notice, memo, or letter) with 4 numbered blanks [1], [2], [3], [4], calibrated for target score ${opts.scoreBand}.
Make blank [3] or [4] a full-sentence insertion question (文挿入問題), and the others grammar/vocabulary/discourse marker questions.
${vocabHint}
Return strictly this JSON schema:
{
  "docType": "Email / Notice / Memo / Letter",
  "docHeader": "To: All Staff\\nFrom: Operations\\nSubject: ...",
  "passageEn": "Passage text containing exact markers [1], [2], [3], [4].",
  "translationJa": "完成後の本文全体の自然な日本語訳",
  "blanks": [
    {
      "num": 1,
      "typeJa": "品詞 / 語彙 / 接続副詞 / 文挿入",
      "choices": [
        { "letter": "A", "textEn": "Option A", "whyWrong": "不正解理由" },
        { "letter": "B", "textEn": "Option B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Option C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Option D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidencePhrase": "文脈判断の根拠になる本文中の英語フレーズ",
      "rationaleJa": "文脈を踏まえた正解の解説（日本語）"
    }
  ],
  "keyVocabNote": "本文中の重要表現（日本語）"
}`;
  }

  function render(root, data, { onGraded }) {
    const picks = {};
    let graded = false;
    const blanks = (Array.isArray(data.blanks) ? data.blanks : []).map((b, idx) => Object.assign({}, b, {
      num: Number(b.num) || (idx + 1),
      answer: _normReadLetter(b.answer),
      choices: (Array.isArray(b.choices) ? b.choices : []).map((c, ci) => ({
        letter: _normReadLetter(c.letter) || ['A', 'B', 'C', 'D'][ci] || 'A',
        textEn: c.textEn || '',
        whyWrong: c.whyWrong || ''
      }))
    }));

    root.innerHTML = `
      <div class="toeic-doc">
        <div class="toeic-doc-header">
          <div class="toeic-doc-title">${escapeHtml(data.docType || 'Document')}</div>
          <div style="white-space:pre-wrap;color:var(--text-sub);">${escapeHtml(data.docHeader || '')}</div>
        </div>
        <div class="toeic-doc-body" id="p6-passage"></div>
      </div>
      <div id="p6-blanks"></div>
      <button type="button" class="btn-primary" id="p6-submit" style="margin-top:6px;">${blanks.length}問まとめて採点する</button>
      <div id="p6-explain"></div>
    `;

    function renderPassage() {
      const body = root.querySelector('#p6-passage');
      const evidencePhrases = graded ? blanks.map(b => b.evidencePhrase).filter(Boolean) : [];
      const baseHtml = graded
        ? ToeicVocabLinker.linkifyText(data.passageEn || '', evidencePhrases)
        : escapeHtml(data.passageEn || '');

      body.innerHTML = baseHtml.replace(/\[([1-4])\]/g, (_, numStr) => {
        const n = Number(numStr);
        const b = blanks.find(x => x.num === n);
        const pick = picks[n];
        let cls = 'toeic-blank-tag';
        let label = `[${n}]`;
        if (pick && b) {
          const ch = b.choices.find(c => c.letter === pick);
          label = `[${n}] ${pick}`;
          if (graded) {
            const ansCh = b.choices.find(c => c.letter === b.answer);
            cls += (pick === b.answer) ? ' filled-correct' : ' filled-wrong';
            label = `[${n}] ${ansCh ? ansCh.textEn : b.answer}`;
          } else if (ch && ch.textEn.length <= 24) {
            label = `[${n}] ${ch.textEn}`;
          }
        }
        return `<span class="${cls}" data-jump-blank="${n}">${escapeHtml(label)}</span>`;
      });

      body.querySelectorAll('[data-jump-blank]').forEach(el => {
        el.addEventListener('click', () => {
          const target = root.querySelector(`#p6-blank-card-${el.dataset.jumpBlank}`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }

    function renderBlankCards() {
      const wrap = root.querySelector('#p6-blanks');
      wrap.innerHTML = blanks.map(b => {
        const n = b.num;
        return `
          <div class="toeic-q-card" id="p6-blank-card-${n}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:14px;">空所 [${n}]</strong>
              ${graded ? `<span class="toeic-pill accent">${escapeHtml(b.typeJa || '')}</span>` : ''}
            </div>
            <div class="toeic-choices">
              ${b.choices.map(c => {
                let cls = 'toeic-choice-btn';
                if (!graded && picks[n] === c.letter) cls += ' selected';
                if (graded) {
                  if (c.letter === b.answer) cls += ' correct';
                  else if (picks[n] === c.letter) cls += ' wrong';
                }
                return `<button type="button" class="${cls}" data-num="${n}" data-letter="${c.letter}" ${graded ? 'disabled' : ''}>
                  <span class="toeic-choice-letter">${c.letter}</span>
                  <span>${graded ? ToeicVocabLinker.linkifyText(c.textEn) : escapeHtml(c.textEn)}</span>
                </button>`;
              }).join('')}
            </div>
            ${graded ? `<div style="margin-top:8px;font-size:12.5px;color:var(--accent);font-weight:700;">💡 ${ToeicVocabLinker.linkifyText(b.rationaleJa || '')}</div>` : ''}
          </div>
        `;
      }).join('');
    }

    renderPassage();
    renderBlankCards();

    root.querySelector('#p6-blanks').addEventListener('click', (e) => {
      if (graded) return;
      const btn = e.target.closest('.toeic-choice-btn');
      if (!btn) return;
      picks[Number(btn.dataset.num)] = btn.dataset.letter;
      renderPassage();
      renderBlankCards();
    });

    root.querySelector('#p6-submit').addEventListener('click', () => {
      if (graded) return;
      if (Object.keys(picks).length < blanks.length) {
        if (typeof showToast === 'function') showToast(`${blanks.length}つの空所すべて選んでから採点してね`);
        return;
      }
      graded = true;
      root.querySelector('#p6-submit').classList.add('hidden');
      renderPassage();
      renderBlankCards();

      let correct = 0;
      const distractors = [];
      blanks.forEach(b => {
        if (picks[b.num] === b.answer) correct++;
        b.choices.filter(c => c.letter !== b.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `[${b.num}] (${c.letter})`, reason: c.whyWrong });
        });
      });

      ToeicExplainUI.render({
        container: root.querySelector('#p6-explain'),
        translationJa: data.translationJa,
        rationaleJa: blanks.map(b => `[${b.num}]（正解:${b.answer} / ${b.typeJa || ''}）: ${b.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 6 (${data.docType || ''})\n${data.passageEn || ''}`
      });

      onGraded({ correct, total: blanks.length, summary: `Part 6: ${data.docType || '長文穴埋め'}` });
    });
  }

  return { part: 6, title: 'Part 6 長文穴埋め', buildPrompt, render };
})();

window.ToeicPart7 = (() => {
  const DOC_STYLES = ['email', 'article', 'chat', 'notice'];

  function buildPrompt(opts) {
    const style = DOC_STYLES[Math.floor(Math.random() * DOC_STYLES.length)];
    const vocabHint = (opts.targetVocab && opts.targetVocab.length)
      ? `Naturally include 3-4 of these TOEIC vocabulary words in the passage: ${opts.targetVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Reading Part 7 single-passage set (style: "${style}", 130-190 English words) with 3 multiple-choice comprehension questions (including at least 1 paraphrase or inference question) calibrated for target score ${opts.scoreBand}.
${vocabHint}
Return strictly this JSON schema:
{
  "docStyle": "${style}",
  "docTitle": "Subject line, Headline, or Chat Channel Title",
  "docMeta": "From/To/Date or Author/Date (empty if chat)",
  "bodyText": "Full English passage text (used for email/article/notice)",
  "chatMessages": [
    { "sender": "Name", "time": "9:12 AM", "textEn": "Message text" }
  ],
  "translationJa": "本文全体の自然な日本語訳",
  "questions": [
    {
      "qEn": "Comprehension question in English",
      "qJa": "設問の日本語訳",
      "choices": [
        { "letter": "A", "textEn": "Option A", "textJa": "訳A", "whyWrong": "不正解理由" },
        { "letter": "B", "textEn": "Option B", "textJa": "訳B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Option C", "textJa": "訳C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Option D", "textJa": "訳D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidencePhrase": "本文からそのまま抜き出した正解根拠の英文フレーズ（完全一致）",
      "rationaleJa": "言い換えポイントと正解の根拠（日本語）"
    }
  ],
  "keyVocabNote": "本文の頻出表現・言い換えペア（日本語）"
}`;
  }

  function render(root, data, { onGraded }) {
    const picks = {};
    let graded = false;
    let activePane = 'passage';
    const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => Object.assign({}, q, {
      answer: _normReadLetter(q.answer),
      choices: (Array.isArray(q.choices) ? q.choices : []).map((c, idx) => ({
        letter: _normReadLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
        textEn: c.textEn || '',
        textJa: c.textJa || '',
        whyWrong: c.whyWrong || ''
      }))
    }));

    root.innerHTML = `
      <div class="toeic-p7-tabs">
        <button type="button" class="toeic-audio-btn primary" id="p7-tab-passage">📄 本文を見る</button>
        <button type="button" class="toeic-audio-btn" id="p7-tab-questions">❓ 設問 (${qs.length}問)</button>
      </div>
      <div id="p7-doc-wrap"></div>
      <div id="p7-q-wrap"></div>
      <button type="button" class="btn-primary" id="p7-submit" style="margin-top:6px;">全${qs.length}問を採点する</button>
      <div id="p7-explain"></div>
    `;

    function syncPane() {
      const docWrap = root.querySelector('#p7-doc-wrap');
      const qWrap = root.querySelector('#p7-q-wrap');
      const bP = root.querySelector('#p7-tab-passage');
      const bQ = root.querySelector('#p7-tab-questions');
      if (graded || activePane === 'both') {
        docWrap.classList.remove('hidden');
        qWrap.classList.remove('hidden');
        bP.classList.toggle('primary', activePane !== 'questions');
        bQ.classList.toggle('primary', activePane === 'questions');
      } else {
        docWrap.classList.toggle('hidden', activePane !== 'passage');
        qWrap.classList.toggle('hidden', activePane !== 'questions');
        bP.classList.toggle('primary', activePane === 'passage');
        bQ.classList.toggle('primary', activePane === 'questions');
      }
    }

    function renderDoc() {
      const wrap = root.querySelector('#p7-doc-wrap');
      const evs = graded ? qs.map(q => q.evidencePhrase).filter(Boolean) : [];
      const styleLabel = { email: '📧 Email', article: '📰 Article', chat: '💬 Text Message Chain', notice: '📌 Notice / Memo' }[data.docStyle] || '📄 Passage';

      if (data.docStyle === 'chat' && Array.isArray(data.chatMessages) && data.chatMessages.length) {
        wrap.innerHTML = `
          <div class="toeic-doc">
            <div class="toeic-doc-header">
              <div class="toeic-doc-title">${styleLabel} : ${escapeHtml(data.docTitle || '')}</div>
            </div>
            <div class="toeic-chat-list">
              ${data.chatMessages.map(m => `
                <div class="toeic-chat-msg">
                  <div class="toeic-chat-meta">${escapeHtml(m.sender || '')} <span style="color:var(--text-muted);font-weight:600;">${escapeHtml(m.time || '')}</span></div>
                  <div>${graded ? ToeicVocabLinker.linkifyText(m.textEn || '', evs) : escapeHtml(m.textEn || '')}</div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      } else {
        wrap.innerHTML = `
          <div class="toeic-doc">
            <div class="toeic-doc-header">
              <div style="font-size:11px;font-weight:800;color:var(--accent);">${styleLabel}</div>
              <div class="toeic-doc-title">${escapeHtml(data.docTitle || '')}</div>
              ${data.docMeta ? `<div style="white-space:pre-wrap;color:var(--text-sub);">${escapeHtml(data.docMeta)}</div>` : ''}
            </div>
            <div class="toeic-doc-body">${graded ? ToeicVocabLinker.linkifyText(data.bodyText || '', evs) : escapeHtml(data.bodyText || '')}</div>
          </div>
        `;
      }
    }

    function renderQuestions() {
      const wrap = root.querySelector('#p7-q-wrap');
      wrap.innerHTML = qs.map((q, qi) => `
        <div class="toeic-q-card">
          <div class="toeic-q-stem">Q${qi + 1}. ${graded ? ToeicVocabLinker.linkifyText(q.qEn || '') : escapeHtml(q.qEn || '')}</div>
          ${graded ? `<div style="font-size:12px;color:var(--text-sub);margin:-6px 0 8px;">${escapeHtml(q.qJa || '')}</div>` : ''}
          <div class="toeic-choices">
            ${q.choices.map(c => {
              let cls = 'toeic-choice-btn';
              if (!graded && picks[qi] === c.letter) cls += ' selected';
              if (graded) {
                if (c.letter === q.answer) cls += ' correct';
                else if (picks[qi] === c.letter) cls += ' wrong';
              }
              return `<button type="button" class="${cls}" data-qi="${qi}" data-letter="${c.letter}" ${graded ? 'disabled' : ''}>
                <span class="toeic-choice-letter">${c.letter}</span>
                <div>
                  <div>${graded ? ToeicVocabLinker.linkifyText(c.textEn) : escapeHtml(c.textEn)}</div>
                  ${graded ? `<div style="font-size:12px;color:var(--text-sub);">${escapeHtml(c.textJa)}</div>` : ''}
                </div>
              </button>`;
            }).join('')}
          </div>
          ${graded ? `<div style="margin-top:8px;font-size:12.5px;color:var(--accent);font-weight:700;">💡 ${ToeicVocabLinker.linkifyText(q.rationaleJa || '')}</div>` : ''}
        </div>
      `).join('');
    }

    renderDoc();
    renderQuestions();
    syncPane();

    root.querySelector('#p7-tab-passage').addEventListener('click', () => {
      activePane = 'passage';
      syncPane();
      if (graded) root.querySelector('#p7-doc-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    root.querySelector('#p7-tab-questions').addEventListener('click', () => {
      activePane = 'questions';
      syncPane();
      if (graded) root.querySelector('#p7-q-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    root.querySelector('#p7-q-wrap').addEventListener('click', (e) => {
      if (graded) return;
      const btn = e.target.closest('.toeic-choice-btn');
      if (!btn) return;
      picks[Number(btn.dataset.qi)] = btn.dataset.letter;
      renderQuestions();
    });

    root.querySelector('#p7-submit').addEventListener('click', () => {
      if (graded) return;
      if (Object.keys(picks).length < qs.length) {
        activePane = 'questions';
        syncPane();
        if (typeof showToast === 'function') showToast(`全${qs.length}問の選択肢を選んでから採点してね`);
        return;
      }
      graded = true;
      activePane = 'both';
      root.querySelector('#p7-submit').classList.add('hidden');
      renderDoc();
      renderQuestions();
      syncPane();

      let correct = 0;
      const distractors = [];
      qs.forEach((q, qi) => {
        if (picks[qi] === q.answer) correct++;
        q.choices.filter(c => c.letter !== q.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `Q${qi + 1} (${c.letter})`, reason: c.whyWrong });
        });
      });

      const docBodyPlain = data.docStyle === 'chat'
        ? (data.chatMessages || []).map(m => `${m.sender}: ${m.textEn}`).join('\n')
        : (data.bodyText || '');

      ToeicExplainUI.render({
        container: root.querySelector('#p7-explain'),
        translationJa: data.translationJa,
        rationaleJa: qs.map((q, i) => `Q${i + 1}（正解:${q.answer}）: ${q.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 7 (${data.docTitle || ''})\n${docBodyPlain}`
      });

      onGraded({ correct, total: qs.length, summary: `Part 7: ${data.docTitle || '長文読解'}` });
    });
  }

  return { part: 7, title: 'Part 7 長文読解', buildPrompt, render };
})();
