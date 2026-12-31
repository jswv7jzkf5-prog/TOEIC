'use strict';

/* toeic_listening.js : Part 2（応答）・Part 3（会話）・Part 4（説明文）プロンプト＆専用UI */

function _normLetter(val) {
  return String(val || '').replace(/[^A-D]/gi, '').toUpperCase().slice(0, 1);
}

window.ToeicPart2 = (() => {
  function buildPrompt(opts) {
    const vocabHint = (opts.targetVocab && opts.targetVocab.length)
      ? `Naturally include at least 1-2 of these target TOEIC vocabulary words in the question or choices: ${opts.targetVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Listening Part 2 (Question-Response) item calibrated for target score ${opts.scoreBand}.
${vocabHint}
Include realistic TOEIC traps (similar-sounding words, indirect answers, Wh-question vs Yes/No traps).
Return strictly this JSON schema:
{
  "questionEn": "Spoken question or statement in natural business English",
  "questionJa": "Natural Japanese translation of question",
  "speakerGender": "female or male",
  "choices": [
    { "letter": "A", "textEn": "Response A", "textJa": "和訳A", "whyWrongOrRight": "なぜ正解/不正解か（日本語で簡潔に）" },
    { "letter": "B", "textEn": "Response B", "textJa": "和訳B", "whyWrongOrRight": "なぜ正解/不正解か（日本語で簡潔に）" },
    { "letter": "C", "textEn": "Response C", "textJa": "和訳C", "whyWrongOrRight": "なぜ正解/不正解か（日本語で簡潔に）" }
  ],
  "answer": "A or B or C",
  "trapType": "例: 遠回しな応答 / 類似音のひっかけ / 疑問詞Where",
  "rationaleJa": "正解の決め手と聞き取りポイント（日本語）",
  "svocNote": "設問英文のチャンク・構造解説",
  "keyVocabNote": "押さえるべき表現（日本語）"
}`;
  }

  function render(root, data, { onGraded }) {
    let answered = false;
    let showScript = false;
    const answerLetter = _normLetter(data.answer);
    const choices = (Array.isArray(data.choices) ? data.choices : []).map((c, idx) => ({
      letter: _normLetter(c.letter) || ['A', 'B', 'C'][idx] || 'A',
      textEn: c.textEn || '',
      textJa: c.textJa || '',
      whyWrongOrRight: c.whyWrongOrRight || c.whyWrong || ''
    }));

    const seq = [
      { text: data.questionEn || '', gender: data.speakerGender || 'female', speakerIdx: 0, pauseMs: 700 },
      ...choices.map((c, idx) => ({
        text: `${c.letter}. ${c.textEn}`,
        gender: (data.speakerGender === 'female') ? 'male' : 'female',
        speakerIdx: 1 + idx,
        pauseMs: 550
      }))
    ];

    root.innerHTML = `
      <div class="toeic-audio-bar">
        <div class="toeic-audio-controls">
          <button type="button" class="toeic-audio-btn primary" id="p2-play">▶ 音声を再生</button>
          <button type="button" class="toeic-audio-btn" id="p2-pause">⏯ 一時停止</button>
          <button type="button" class="toeic-audio-btn" id="p2-q-only">🔁 設問のみ</button>
          <button type="button" class="toeic-audio-btn" id="p2-toggle-script">スクリプト表示</button>
        </div>
        <div class="toeic-speed-row" id="p2-speeds"></div>
      </div>

      <div class="toeic-script-box hidden" id="p2-script-box"></div>

      <div class="toeic-q-card">
        <div class="toeic-q-stem">音声を聞いて、最も適切な応答を選んでください</div>
        <div class="toeic-choices" id="p2-choices"></div>
      </div>
      <div id="p2-explain"></div>
    `;

    const speedsEl = root.querySelector('#p2-speeds');
    const curRate = Number(ToeicStorage.getSettings().ttsRate) || 1.0;
    speedsEl.innerHTML = '<span style="font-size:11px;color:var(--text-sub);font-weight:700;">速度:</span>' +
      ToeicTTS.RATES.map(r => `<button type="button" class="toeic-speed-chip ${r === curRate ? 'active' : ''}" data-rate="${r}">${r}x</button>`).join('');
    speedsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.toeic-speed-chip');
      if (!b) return;
      ToeicStorage.saveSettings({ ttsRate: Number(b.dataset.rate) });
      speedsEl.querySelectorAll('.toeic-speed-chip').forEach(x => x.classList.toggle('active', x === b));
    });

    function renderScriptBox() {
      const box = root.querySelector('#p2-script-box');
      box.classList.toggle('hidden', !showScript);
      if (!showScript) return;
      box.innerHTML = `
        <div class="toeic-turn">
          <div class="toeic-turn-head">
            <span>Question</span>
            <button type="button" class="toeic-mini-play" data-speak="${escapeHtml(data.questionEn || '')}">🔊 再生</button>
          </div>
          <div>${answered ? ToeicVocabLinker.linkifyText(data.questionEn || '') : escapeHtml(data.questionEn || '')}</div>
          ${answered ? `<div style="font-size:12px;color:var(--text-sub);margin-top:3px;">${escapeHtml(data.questionJa || '')}</div>` : ''}
        </div>
        ${choices.map(c => `
          <div class="toeic-turn ${answered && c.letter === answerLetter ? 'evidence' : ''}">
            <div class="toeic-turn-head">
              <span>(${c.letter}) ${answered && c.letter === answerLetter ? '★正解' : ''}</span>
              <button type="button" class="toeic-mini-play" data-speak="${escapeHtml(c.textEn)}">🔊 再生</button>
            </div>
            <div>${answered ? ToeicVocabLinker.linkifyText(c.textEn) : escapeHtml(c.textEn)}</div>
            ${answered ? `<div style="font-size:12px;color:var(--text-sub);margin-top:3px;">${escapeHtml(c.textJa)}</div>` : ''}
          </div>
        `).join('')}
      `;
      box.querySelectorAll('.toeic-mini-play').forEach(btn => {
        btn.addEventListener('click', () => ToeicTTS.speakSentence(btn.dataset.speak));
      });
    }

    function renderChoices(picked) {
      const box = root.querySelector('#p2-choices');
      box.innerHTML = choices.map(c => {
        let cls = 'toeic-choice-btn';
        if (answered) {
          if (c.letter === answerLetter) cls += ' correct';
          else if (c.letter === picked) cls += ' wrong';
        }
        const label = answered
          ? `<div><div>${ToeicVocabLinker.linkifyText(c.textEn)}</div><div style="font-size:12px;color:var(--text-sub);">${escapeHtml(c.textJa)}</div></div>`
          : `<span>応答 (${c.letter}) を選択</span>`;
        return `<button type="button" class="${cls}" data-letter="${c.letter}" ${answered ? 'disabled' : ''}>
          <span class="toeic-choice-letter">${c.letter}</span>${label}
        </button>`;
      }).join('');
    }

    renderChoices(null);

    root.querySelector('#p2-play').addEventListener('click', () => ToeicTTS.playSequence(seq));
    root.querySelector('#p2-pause').addEventListener('click', () => ToeicTTS.pauseOrResume());
    root.querySelector('#p2-q-only').addEventListener('click', () => ToeicTTS.speakSentence(data.questionEn || '', data.speakerGender));
    root.querySelector('#p2-toggle-script').addEventListener('click', () => {
      showScript = !showScript;
      renderScriptBox();
    });

    root.querySelector('#p2-choices').addEventListener('click', (e) => {
      if (answered) return;
      const btn = e.target.closest('.toeic-choice-btn');
      if (!btn) return;
      answered = true;
      showScript = true;
      const picked = btn.dataset.letter;
      const isCorrect = picked === answerLetter;
      ToeicTTS.stop();
      renderChoices(picked);
      renderScriptBox();

      const fullTrans = `Q: ${data.questionJa || ''}\n` + choices.map(c => `(${c.letter}) ${c.textJa}`).join('\n');
      ToeicExplainUI.render({
        container: root.querySelector('#p2-explain'),
        translationJa: fullTrans,
        rationaleJa: `【${data.trapType || 'Part 2 応答'}】 ${data.rationaleJa || ''}`,
        distractors: choices.filter(c => c.letter !== answerLetter).map(c => ({ label: `(${c.letter})`, reason: c.whyWrongOrRight })),
        svocNote: data.svocNote,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 2\nQ: ${data.questionEn || ''}\n` + choices.map(c => `(${c.letter}) ${c.textEn}`).join('\n') + `\nAnswer: ${answerLetter}`
      });

      onGraded({ correct: isCorrect ? 1 : 0, total: 1, summary: `Part 2: ${(data.questionEn || '').slice(0, 48)}` });
    });

    if (ToeicStorage.getSettings().ttsAutoPlay) {
      setTimeout(() => ToeicTTS.playSequence(seq), 250);
    }
  }

  return { part: 2, title: 'Part 2 応答問題', buildPrompt, render };
})();

window.ToeicPart3 = (() => {
  function buildPrompt(opts) {
    const vocabHint = (opts.targetVocab && opts.targetVocab.length)
      ? `Naturally weave 2-3 of these TOEIC vocabulary words into the dialogue: ${opts.targetVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Listening Part 3 conversation (6-8 turns, 2 speakers: a woman and a man in a workplace/daily business scenario) with 3 multiple-choice questions calibrated for target score ${opts.scoreBand}.
${vocabHint}
Return strictly this JSON schema:
{
  "scenarioJa": "会話の場面（例：会議室の予約変更について）",
  "turns": [
    { "speaker": "Woman", "gender": "female", "textEn": "English utterance", "textJa": "自然な日本語訳" }
  ],
  "questions": [
    {
      "qEn": "Question 1 in English",
      "qJa": "設問の日本語訳",
      "choices": [
        { "letter": "A", "textEn": "Choice A", "textJa": "訳A", "whyWrong": "不正解理由（正解なら空文字）" },
        { "letter": "B", "textEn": "Choice B", "textJa": "訳B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Choice C", "textJa": "訳C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Choice D", "textJa": "訳D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidenceTurnIndex": 2,
      "rationaleJa": "正解の根拠と聞き取りポイント（日本語）"
    }
  ],
  "keyVocabNote": "重要表現のまとめ（日本語）"
}`;
  }

  function render(root, data, { onGraded }) {
    const picks = {};
    let graded = false;
    let showScript = false;
    const turns = Array.isArray(data.turns) ? data.turns : [];
    const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => Object.assign({}, q, {
      answer: _normLetter(q.answer),
      choices: (Array.isArray(q.choices) ? q.choices : []).map((c, idx) => ({
        letter: _normLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
        textEn: c.textEn || '',
        textJa: c.textJa || '',
        whyWrong: c.whyWrong || ''
      }))
    }));
    const evidenceSet = new Set(qs.map(q => Number(q.evidenceTurnIndex)).filter(n => !isNaN(n)));

    const seq = turns.map((t, i) => ({
      text: t.textEn || '',
      gender: t.gender || (i % 2 === 0 ? 'female' : 'male'),
      speakerIdx: i % 2,
      turnIndex: i,
      pauseMs: 420
    }));

    root.innerHTML = `
      <div class="toeic-audio-bar">
        <div class="toeic-audio-controls">
          <button type="button" class="toeic-audio-btn primary" id="p3-play">▶ 会話を再生</button>
          <button type="button" class="toeic-audio-btn" id="p3-pause">⏯ 一時停止</button>
          <button type="button" class="toeic-audio-btn" id="p3-stop">⏹ 停止</button>
          <button type="button" class="toeic-audio-btn" id="p3-script-btn">スクリプト表示</button>
        </div>
        <div class="toeic-speed-row" id="p3-speeds"></div>
      </div>

      <div class="toeic-script-box hidden" id="p3-script-box"></div>
      <div id="p3-questions"></div>
      <button type="button" class="btn-primary" id="p3-submit" style="margin-top:6px;">${qs.length}問まとめて採点する</button>
      <div id="p3-explain"></div>
    `;

    const speedsEl = root.querySelector('#p3-speeds');
    const curRate = Number(ToeicStorage.getSettings().ttsRate) || 1.0;
    speedsEl.innerHTML = '<span style="font-size:11px;color:var(--text-sub);font-weight:700;">速度:</span>' +
      ToeicTTS.RATES.map(r => `<button type="button" class="toeic-speed-chip ${r === curRate ? 'active' : ''}" data-rate="${r}">${r}x</button>`).join('');
    speedsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.toeic-speed-chip');
      if (!b) return;
      ToeicStorage.saveSettings({ ttsRate: Number(b.dataset.rate) });
      speedsEl.querySelectorAll('.toeic-speed-chip').forEach(x => x.classList.toggle('active', x === b));
    });

    function renderScript(activeTurnIdx) {
      const box = root.querySelector('#p3-script-box');
      box.classList.toggle('hidden', !showScript);
      if (!showScript) return;
      box.innerHTML = `<div style="font-size:12px;font-weight:800;color:var(--text-sub);margin-bottom:8px;">場面：${escapeHtml(data.scenarioJa || '')}</div>` +
        turns.map((t, i) => {
          const cls = ['toeic-turn'];
          if (i === activeTurnIdx) cls.push('speaking');
          if (graded && evidenceSet.has(i)) cls.push('evidence');
          return `
            <div class="${cls.join(' ')}" data-turn="${i}">
              <div class="toeic-turn-head">
                <span>${escapeHtml(t.speaker || (t.gender === 'female' ? 'Woman' : 'Man'))} ${graded && evidenceSet.has(i) ? '★根拠' : ''}</span>
                <button type="button" class="toeic-mini-play" data-idx="${i}">🔊 1文再生</button>
              </div>
              <div>${graded ? ToeicVocabLinker.linkifyText(t.textEn || '') : escapeHtml(t.textEn || '')}</div>
              ${graded ? `<div style="font-size:12px;color:var(--text-sub);margin-top:3px;">${escapeHtml(t.textJa || '')}</div>` : ''}
            </div>
          `;
        }).join('');
      box.querySelectorAll('.toeic-mini-play').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          ToeicTTS.speakSentence(turns[i].textEn, turns[i].gender, i % 2);
        });
      });
    }

    function renderQuestions() {
      const wrap = root.querySelector('#p3-questions');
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

    renderQuestions();

    const playAudio = () => ToeicTTS.playSequence(seq, (st) => {
      if (showScript) renderScript(st.currentItem ? st.currentItem.turnIndex : -1);
    });

    root.querySelector('#p3-play').addEventListener('click', playAudio);
    root.querySelector('#p3-pause').addEventListener('click', () => ToeicTTS.pauseOrResume());
    root.querySelector('#p3-stop').addEventListener('click', () => ToeicTTS.stop());
    root.querySelector('#p3-script-btn').addEventListener('click', () => {
      showScript = !showScript;
      renderScript(-1);
    });

    root.querySelector('#p3-questions').addEventListener('click', (e) => {
      if (graded) return;
      const btn = e.target.closest('.toeic-choice-btn');
      if (!btn) return;
      picks[Number(btn.dataset.qi)] = btn.dataset.letter;
      renderQuestions();
    });

    root.querySelector('#p3-submit').addEventListener('click', () => {
      if (graded) return;
      if (Object.keys(picks).length < qs.length) {
        if (typeof showToast === 'function') showToast(`全${qs.length}問の選択肢を選んでから採点してね`);
        return;
      }
      graded = true;
      showScript = true;
      ToeicTTS.stop();
      root.querySelector('#p3-submit').classList.add('hidden');
      renderScript(-1);
      renderQuestions();

      let correct = 0;
      const distractors = [];
      qs.forEach((q, qi) => {
        if (picks[qi] === q.answer) correct++;
        q.choices.filter(c => c.letter !== q.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `Q${qi + 1} (${c.letter})`, reason: c.whyWrong });
        });
      });

      const fullTrans = turns.map(t => `${t.speaker || ''}: ${t.textJa || ''}`).join('\n');
      ToeicExplainUI.render({
        container: root.querySelector('#p3-explain'),
        translationJa: fullTrans,
        rationaleJa: qs.map((q, i) => `Q${i + 1}（正解:${q.answer}）: ${q.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 3 (${data.scenarioJa || ''})\n` + turns.map(t => `${t.speaker || ''}: ${t.textEn || ''}`).join('\n')
      });

      onGraded({ correct, total: qs.length, summary: `Part 3: ${data.scenarioJa || '会話問題'}` });
    });

    if (ToeicStorage.getSettings().ttsAutoPlay) {
      setTimeout(playAudio, 250);
    }
  }

  return { part: 3, title: 'Part 3 会話問題', buildPrompt, render };
})();

window.ToeicPart4 = (() => {
  function buildPrompt(opts) {
    const vocabHint = (opts.targetVocab && opts.targetVocab.length)
      ? `Naturally weave 2-3 of these TOEIC vocabulary words into the talk: ${opts.targetVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Listening Part 4 short talk (announcement, voicemail, tour guide, radio broadcast, or meeting excerpt; 5-7 sentences) with 3 multiple-choice questions calibrated for target score ${opts.scoreBand}.
${vocabHint}
Return strictly this JSON schema:
{
  "talkTypeJa": "例：社内アナウンス / 留守番電話 / ツアー案内",
  "speakerGender": "female or male",
  "sentences": [
    { "textEn": "Sentence 1 in English.", "textJa": "文1の自然な日本語訳" }
  ],
  "questions": [
    {
      "qEn": "Question 1 in English",
      "qJa": "設問の日本語訳",
      "choices": [
        { "letter": "A", "textEn": "Choice A", "textJa": "訳A", "whyWrong": "不正解理由" },
        { "letter": "B", "textEn": "Choice B", "textJa": "訳B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Choice C", "textJa": "訳C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Choice D", "textJa": "訳D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidenceSentenceIndex": 1,
      "rationaleJa": "正解の根拠と聞き取りポイント（日本語）"
    }
  ],
  "keyVocabNote": "重要表現のまとめ（日本語）"
}`;
  }

  function render(root, data, { onGraded }) {
    const picks = {};
    let graded = false;
    let showScript = false;
    const sents = Array.isArray(data.sentences) ? data.sentences : [];
    const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => Object.assign({}, q, {
      answer: _normLetter(q.answer),
      choices: (Array.isArray(q.choices) ? q.choices : []).map((c, idx) => ({
        letter: _normLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
        textEn: c.textEn || '',
        textJa: c.textJa || '',
        whyWrong: c.whyWrong || ''
      }))
    }));
    const evidenceSet = new Set(qs.map(q => Number(q.evidenceSentenceIndex)).filter(n => !isNaN(n)));

    const seq = sents.map((s, i) => ({
      text: s.textEn || '',
      gender: data.speakerGender || 'male',
      speakerIdx: 0,
      sentIndex: i,
      pauseMs: 320
    }));

    root.innerHTML = `
      <div class="toeic-audio-bar">
        <div style="font-size:12px;font-weight:800;color:var(--accent);">形式：${escapeHtml(data.talkTypeJa || '説明文')}</div>
        <div class="toeic-audio-controls">
          <button type="button" class="toeic-audio-btn primary" id="p4-play">▶ トークを再生</button>
          <button type="button" class="toeic-audio-btn" id="p4-pause">⏯ 一時停止</button>
          <button type="button" class="toeic-audio-btn" id="p4-stop">⏹ 停止</button>
          <button type="button" class="toeic-audio-btn" id="p4-script-btn">スクリプト表示</button>
        </div>
        <div class="toeic-speed-row" id="p4-speeds"></div>
      </div>

      <div class="toeic-script-box hidden" id="p4-script-box"></div>
      <div id="p4-questions"></div>
      <button type="button" class="btn-primary" id="p4-submit" style="margin-top:6px;">${qs.length}問まとめて採点する</button>
      <div id="p4-explain"></div>
    `;

    const speedsEl = root.querySelector('#p4-speeds');
    const curRate = Number(ToeicStorage.getSettings().ttsRate) || 1.0;
    speedsEl.innerHTML = '<span style="font-size:11px;color:var(--text-sub);font-weight:700;">速度:</span>' +
      ToeicTTS.RATES.map(r => `<button type="button" class="toeic-speed-chip ${r === curRate ? 'active' : ''}" data-rate="${r}">${r}x</button>`).join('');
    speedsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.toeic-speed-chip');
      if (!b) return;
      ToeicStorage.saveSettings({ ttsRate: Number(b.dataset.rate) });
      speedsEl.querySelectorAll('.toeic-speed-chip').forEach(x => x.classList.toggle('active', x === b));
    });

    function renderScript(activeIdx) {
      const box = root.querySelector('#p4-script-box');
      box.classList.toggle('hidden', !showScript);
      if (!showScript) return;
      box.innerHTML = sents.map((s, i) => {
        const cls = ['toeic-turn'];
        if (i === activeIdx) cls.push('speaking');
        if (graded && evidenceSet.has(i)) cls.push('evidence');
        return `
          <div class="${cls.join(' ')}">
            <div class="toeic-turn-head">
              <span>文 ${i + 1} ${graded && evidenceSet.has(i) ? '★根拠' : ''}</span>
              <button type="button" class="toeic-mini-play" data-idx="${i}">🔊 1文再生</button>
            </div>
            <div>${graded ? ToeicVocabLinker.linkifyText(s.textEn || '') : escapeHtml(s.textEn || '')}</div>
            ${graded ? `<div style="font-size:12px;color:var(--text-sub);margin-top:3px;">${escapeHtml(s.textJa || '')}</div>` : ''}
          </div>
        `;
      }).join('');
      box.querySelectorAll('.toeic-mini-play').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          ToeicTTS.speakSentence(sents[i].textEn, data.speakerGender || 'male', 0);
        });
      });
    }

    function renderQuestions() {
      const wrap = root.querySelector('#p4-questions');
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

    renderQuestions();

    const playAudio = () => ToeicTTS.playSequence(seq, (st) => {
      if (showScript) renderScript(st.currentItem ? st.currentItem.sentIndex : -1);
    });

    root.querySelector('#p4-play').addEventListener('click', playAudio);
    root.querySelector('#p4-pause').addEventListener('click', () => ToeicTTS.pauseOrResume());
    root.querySelector('#p4-stop').addEventListener('click', () => ToeicTTS.stop());
    root.querySelector('#p4-script-btn').addEventListener('click', () => {
      showScript = !showScript;
      renderScript(-1);
    });

    root.querySelector('#p4-questions').addEventListener('click', (e) => {
      if (graded) return;
      const btn = e.target.closest('.toeic-choice-btn');
      if (!btn) return;
      picks[Number(btn.dataset.qi)] = btn.dataset.letter;
      renderQuestions();
    });

    root.querySelector('#p4-submit').addEventListener('click', () => {
      if (graded) return;
      if (Object.keys(picks).length < qs.length) {
        if (typeof showToast === 'function') showToast(`全${qs.length}問の選択肢を選んでから採点してね`);
        return;
      }
      graded = true;
      showScript = true;
      ToeicTTS.stop();
      root.querySelector('#p4-submit').classList.add('hidden');
      renderScript(-1);
      renderQuestions();

      let correct = 0;
      const distractors = [];
      qs.forEach((q, qi) => {
        if (picks[qi] === q.answer) correct++;
        q.choices.filter(c => c.letter !== q.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `Q${qi + 1} (${c.letter})`, reason: c.whyWrong });
        });
      });

      ToeicExplainUI.render({
        container: root.querySelector('#p4-explain'),
        translationJa: sents.map(s => s.textJa || '').join('\n'),
        rationaleJa: qs.map((q, i) => `Q${i + 1}（正解:${q.answer}）: ${q.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 4 (${data.talkTypeJa || ''})\n` + sents.map(s => s.textEn || '').join(' ')
      });

      onGraded({ correct, total: qs.length, summary: `Part 4: ${data.talkTypeJa || '説明文'}` });
    });

    if (ToeicStorage.getSettings().ttsAutoPlay) {
      setTimeout(playAudio, 250);
    }
  }

  return { part: 4, title: 'Part 4 説明文問題', buildPrompt, render };
})();
