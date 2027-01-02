'use strict';

/* toeic_listening.js : Part 2（応答）・Part 3（会話）・Part 4（説明文）プロンプト＆専用UI (v2) */

function _normListenLetter(val) {
  return String(val || '').replace(/[^A-D]/gi, '').toUpperCase().slice(0, 1);
}

window.ToeicPart2 = (() => {
  function buildPrompt(opts) {
    const o = opts || {};
    const seed = o.diversitySeed || ToeicStorage.pickDiversitySeed(2);
    const diversityBlock = ToeicStorage.formatDiversityPrompt(seed);
    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, 2);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (use 1 word only if it fits the scenario naturally): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Listening Part 2 (Question-Response) item calibrated for target score ${o.scoreBand}.
${diversityBlock}
${vocabHint}
Return strictly this JSON schema:
{
  "questionEn": "Spoken question or statement in natural business English",
  "questionJa": "Natural Japanese translation of question",
  "speakerGender": "female or male",
  "choices": [
    { "letter": "A", "textEn": "Response A", "textJa": "自然な日本語訳A", "whyWrongOrRight": "なぜ正解/不正解か（日本語で簡潔に）" },
    { "letter": "B", "textEn": "Response B", "textJa": "自然な日本語訳B", "whyWrongOrRight": "なぜ正解/不正解か（日本語で簡潔に）" },
    { "letter": "C", "textEn": "Response C", "textJa": "自然な日本語訳C", "whyWrongOrRight": "なぜ正解/不正解か（日本語で簡潔に）" }
  ],
  "answer": "A or B or C",
  "trapType": "例: 遠回しな応答 / 類似音のひっかけ / 疑問詞Where",
  "rationaleJa": "正解の決め手と聞き取りポイント（日本語・わかりやすく）",
  "svocNote": "設問英文のチャンク・構造解説（[S]/[V]/[O]/[C]/[M]タグ付き）",
  "keyVocabNote": "押さえるべき表現（日本語）"
}`;
  }

  function render(root, data, opts) {
    const { onGraded, mode = 'solve', initialPicks = {}, isPinned = false, onTogglePin } = opts || {};
    const isReviewGraded = mode === 'review_graded';
    let answered = isReviewGraded;
    let showScript = isReviewGraded;
    let picked = isReviewGraded ? (initialPicks[0] || initialPicks['0'] || null) : null;

    const answerLetter = _normListenLetter(data.answer);
    const choices = (Array.isArray(data.choices) ? data.choices : []).map((c, idx) => ({
      letter: _normListenLetter(c.letter) || ['A', 'B', 'C'][idx] || 'A',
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
          <button type="button" class="toeic-audio-btn" id="p2-toggle-script">${showScript ? 'スクリプト隠す' : 'スクリプト表示'}</button>
        </div>
        <div class="toeic-speed-row" id="p2-speeds"></div>
      </div>

      <div class="toeic-script-box ${showScript ? '' : 'hidden'}" id="p2-script-box"></div>

      <div class="toeic-q-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap;">
          <div class="toeic-q-stem" style="margin-bottom:0;">音声を聞いて、最も適切な応答を選んでください</div>
          <button type="button" class="toeic-mini-play ${answered ? '' : 'hidden'}" id="p2-jump-exp">↓ 解説へ</button>
        </div>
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
      const tBtn = root.querySelector('#p2-toggle-script');
      box.classList.toggle('hidden', !showScript);
      if (tBtn) tBtn.textContent = showScript ? 'スクリプト隠す' : 'スクリプト表示';
      if (!showScript) return;
      box.innerHTML = `
        <div class="toeic-turn">
          <div class="toeic-turn-head">
            <span>Question</span>
            <button type="button" class="toeic-mini-play" data-speak="${escapeHtml(data.questionEn || '')}">🔊 再生</button>
          </div>
          <div>${ToeicVocabLinker.linkifyText(data.questionEn || '')}</div>
          ${answered ? `<div style="font-size:12px;color:var(--text-sub);margin-top:3px;">${escapeHtml(data.questionJa || '')}</div>` : ''}
        </div>
        ${choices.map(c => `
          <div class="toeic-turn ${answered && c.letter === answerLetter ? 'evidence' : ''}">
            <div class="toeic-turn-head">
              <span>(${c.letter}) ${answered && c.letter === answerLetter ? '★正解' : ''}</span>
              <button type="button" class="toeic-mini-play" data-speak="${escapeHtml(c.textEn)}">🔊 再生</button>
            </div>
            <div>${ToeicVocabLinker.linkifyText(c.textEn)}</div>
            ${answered ? `<div style="font-size:12px;color:var(--text-sub);margin-top:3px;">${escapeHtml(c.textJa)}</div>` : ''}
          </div>
        `).join('')}
      `;
      box.querySelectorAll('.toeic-mini-play').forEach(btn => {
        btn.addEventListener('click', () => ToeicTTS.speakSentence(btn.dataset.speak));
      });
    }

    function renderChoices() {
      const box = root.querySelector('#p2-choices');
      box.innerHTML = choices.map(c => {
        let cls = 'toeic-choice-btn';
        if (answered) {
          cls += ' is-static';
          if (c.letter === answerLetter) cls += ' correct';
          else if (c.letter === picked) cls += ' wrong';
          const statusNote = c.letter === answerLetter ? ' ○正解' : (c.letter === picked ? ' ×あなた' : '');
          return `<div class="${cls}" data-letter="${c.letter}">
            <span class="toeic-choice-letter">${c.letter}</span>
            <div style="flex:1;min-width:0;">
              <div><strong>${ToeicVocabLinker.linkifyText(c.textEn)}</strong>${statusNote ? `<span style="font-size:11px;font-weight:900;margin-left:6px;">${statusNote}</span>` : ''}</div>
              <div style="font-size:12px;color:var(--text-sub);">${escapeHtml(c.textJa)}</div>
            </div>
          </div>`;
        }
        return `<button type="button" class="${cls}" data-letter="${c.letter}">
          <span class="toeic-choice-letter">${c.letter}</span>
          <span>応答 (${c.letter}) を選択</span>
        </button>`;
      }).join('');
    }

    function renderExplain() {
      const isCorrect = picked === answerLetter;
      const transLines = [
        { speaker: 'Q', textEn: data.questionEn || '', textJa: data.questionJa || '' },
        ...choices.map(c => ({ speaker: `(${c.letter})`, textEn: c.textEn, textJa: c.textJa }))
      ];
      ToeicExplainUI.render({
        container: root.querySelector('#p2-explain'),
        allCorrect: isCorrect,
        correctCount: isCorrect ? 1 : 0,
        totalCount: 1,
        actualScoreBand: data._actualScoreBand || data._scoreBand,
        isMixMode: data._requestedMode === 'real_mix',
        choiceGroups: [{
          header: `設問: ${data.questionEn || ''}`,
          qJa: data.questionJa || '',
          isCorrect: picked ? isCorrect : undefined,
          choices: choices.map(c => ({
            letter: c.letter,
            textEn: c.textEn,
            textJa: c.textJa,
            isCorrect: c.letter === answerLetter,
            isUserPick: c.letter === picked
          }))
        }],
        translationTitle: '設問・選択肢の対訳',
        translationLines: transLines,
        translationJa: transLines.map(l => `${l.speaker}: ${l.textJa}`).join('\n'),
        rationaleJa: `【${data.trapType || 'Part 2 応答'}】\n${data.rationaleJa || ''}`,
        distractors: choices.filter(c => c.letter !== answerLetter).map(c => ({ label: `(${c.letter}) ${c.textEn}`, reason: c.whyWrongOrRight })),
        svocNote: data.svocNote,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 2\nQ: ${data.questionEn || ''}\n` + choices.map(c => `(${c.letter}) ${c.textEn}`).join('\n') + `\nAnswer: ${answerLetter}`,
        isPinned,
        onTogglePin
      });
    }

    renderChoices();
    if (showScript) renderScriptBox();
    if (answered) renderExplain();

    root.querySelector('#p2-play').addEventListener('click', () => ToeicTTS.playSequence(seq));
    root.querySelector('#p2-pause').addEventListener('click', () => ToeicTTS.pauseOrResume());
    root.querySelector('#p2-q-only').addEventListener('click', () => ToeicTTS.speakSentence(data.questionEn || '', data.speakerGender));
    root.querySelector('#p2-toggle-script').addEventListener('click', () => {
      showScript = !showScript;
      renderScriptBox();
    });
    root.querySelector('#p2-jump-exp').addEventListener('click', () => {
      root.querySelector('#p2-explain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    root.querySelector('#p2-choices').addEventListener('click', (e) => {
      if (answered) return;
      const btn = e.target.closest('button.toeic-choice-btn');
      if (!btn) return;
      answered = true;
      showScript = true;
      picked = btn.dataset.letter;
      const isCorrect = picked === answerLetter;
      ToeicTTS.stop();
      renderChoices();
      renderScriptBox();
      root.querySelector('#p2-jump-exp').classList.remove('hidden');
      renderExplain();

      if (typeof onGraded === 'function') {
        onGraded({
          correct: isCorrect ? 1 : 0,
          total: 1,
          userPicks: { 0: picked },
          summary: `Part 2: ${(data.questionEn || '').slice(0, 60)}`,
          summaryJa: data.questionJa || ''
        });
      }
      setTimeout(() => {
        const exp = root.querySelector('#p2-explain');
        if (exp) exp.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    });

    if (!isReviewGraded && ToeicStorage.getSettings().ttsAutoPlay) {
      setTimeout(() => ToeicTTS.playSequence(seq), 250);
    }
  }

  function buildBatchPrompt(opts, count) {
    const o = opts || {};
    const n = Math.max(1, Math.min(3, Number(count) || 2));
    const seeds = (Array.isArray(o.diversitySeeds) && o.diversitySeeds.length >= n)
      ? o.diversitySeeds.slice(0, n)
      : ToeicStorage.buildBatchSeeds(2, n);
    const seedLines = seeds.map((s, i) => `  Item ${i + 1}: Scenario="${s.scenario}" | Pattern="${s.pattern}" | Trap="${s.traps.join(' / ')}"`).join('\n');
    const ng = seeds[0] && seeds[0].ngList ? seeds[0].ngList : null;
    const ngText = ng && (ng.topics.length || ng.words.length)
      ? `Avoid repeating recent topics/words: ${[...ng.topics.slice(0, 8), ...ng.words.slice(0, 10)].join(', ')}.`
      : '';

    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, n);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (spread across items only when natural): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    const diffInstr = o.scoreBand === 'real_mix'
      ? `Vary difficulty across the ${n} items (mixing from 500, 600, 730, 860+). Set each item's "difficultyBand" accurately to one of "500", "600", "730", "860+".`
      : `Calibrate all ${n} items for target score ${o.scoreBand} and set "difficultyBand": "${o.scoreBand}".`;
    return `Create ${n} distinct authentic TOEIC Listening Part 2 (Question-Response) items in one JSON object.
${diffInstr}
Assign EACH item a completely different scenario, question type, and trap:
${seedLines}
${ngText}
${vocabHint}
Keep explanations concise.
Return strictly this JSON schema:
{
  "items": [
    {
      "difficultyBand": "600",
      "questionEn": "Spoken question or statement",
      "questionJa": "日本語訳",
      "speakerGender": "female or male",
      "choices": [
        { "letter": "A", "textEn": "Response A", "textJa": "日本語訳A", "whyWrongOrRight": "短い理由" },
        { "letter": "B", "textEn": "Response B", "textJa": "日本語訳B", "whyWrongOrRight": "短い理由" },
        { "letter": "C", "textEn": "Response C", "textJa": "日本語訳C", "whyWrongOrRight": "短い理由" }
      ],
      "answer": "A or B or C",
      "trapType": "ひっかけ種別",
      "rationaleJa": "正解の決め手（簡潔）",
      "svocNote": "チャンク・構造解説（[S]/[V]/[O]/[C]/[M]タグ付き）",
      "keyVocabNote": "重要表現（簡潔）"
    }
  ]
}`;
  }

  return { part: 2, title: 'Part 2 応答問題', buildPrompt, buildBatchPrompt, render };
})();

window.ToeicPart3 = (() => {
  function buildPrompt(opts) {
    const o = opts || {};
    const seed = o.diversitySeed || ToeicStorage.pickDiversitySeed(3);
    const diversityBlock = ToeicStorage.formatDiversityPrompt(seed);
    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, 2);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (weave 1-2 words only if natural for this scenario): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Listening Part 3 conversation (6-8 turns, 2 speakers: a woman and a man in a workplace/daily business scenario) with 3 multiple-choice questions calibrated for target score ${o.scoreBand}.
${diversityBlock}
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
        { "letter": "A", "textEn": "Choice A", "textJa": "日本語訳A", "whyWrong": "不正解理由（正解なら空文字）" },
        { "letter": "B", "textEn": "Choice B", "textJa": "日本語訳B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Choice C", "textJa": "日本語訳C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Choice D", "textJa": "日本語訳D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidenceTurnIndex": 2,
      "rationaleJa": "正解の根拠と聞き取りポイント（日本語）"
    }
  ],
  "keyVocabNote": "重要表現のまとめ（日本語）"
}`;
  }

  function render(root, data, opts) {
    const { onGraded, mode = 'solve', initialPicks = {}, isPinned = false, onTogglePin } = opts || {};
    const isReviewGraded = mode === 'review_graded';
    const picks = Object.assign({}, initialPicks || {});
    let graded = isReviewGraded;
    let showScript = isReviewGraded;
    const turns = Array.isArray(data.turns) ? data.turns : [];
    const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => Object.assign({}, q, {
      answer: _normListenLetter(q.answer),
      choices: (Array.isArray(q.choices) ? q.choices : []).map((c, idx) => ({
        letter: _normListenLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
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
          <button type="button" class="toeic-audio-btn" id="p3-script-btn">${showScript ? 'スクリプト隠す' : 'スクリプト表示'}</button>
        </div>
        <div class="toeic-speed-row" id="p3-speeds"></div>
      </div>

      <div class="toeic-q-jump-row ${graded ? '' : 'hidden'}" id="p3-jump-row"></div>
      <div class="toeic-script-box ${showScript ? '' : 'hidden'}" id="p3-script-box"></div>
      <div id="p3-questions"></div>
      <button type="button" class="btn-primary ${graded ? 'hidden' : ''}" id="p3-submit" style="margin-top:6px;">${qs.length}問まとめて採点する</button>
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

    function renderJumpBar() {
      const row = root.querySelector('#p3-jump-row');
      row.classList.toggle('hidden', !graded);
      if (!graded) return;
      row.innerHTML = qs.map((q, qi) => {
        const ok = picks[qi] === q.answer;
        return `<button type="button" class="toeic-pill ${ok ? 'ok' : 'ng'}" data-jump-q="${qi}">Q${qi + 1} ${ok ? '○' : '×'}</button>`;
      }).join('') + `<button type="button" class="toeic-pill accent" data-jump-exp="1">↓ まとめ・全訳・解説</button>`;
      row.querySelectorAll('[data-jump-q]').forEach(b => {
        b.addEventListener('click', () => {
          const el = root.querySelector(`#p3-q-${b.dataset.jumpQ}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
      const expBtn = row.querySelector('[data-jump-exp]');
      if (expBtn) expBtn.addEventListener('click', () => root.querySelector('#p3-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    function renderScript(activeTurnIdx) {
      const box = root.querySelector('#p3-script-box');
      const sBtn = root.querySelector('#p3-script-btn');
      box.classList.toggle('hidden', !showScript);
      if (sBtn) sBtn.textContent = showScript ? 'スクリプト隠す' : 'スクリプト表示';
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
              <div>${ToeicVocabLinker.linkifyText(t.textEn || '')}</div>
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
        <div class="toeic-q-card" id="p3-q-${qi}">
          <div class="toeic-q-stem">Q${qi + 1}. ${graded ? ToeicVocabLinker.linkifyText(q.qEn || '') : escapeHtml(q.qEn || '')}</div>
          ${graded ? `<div style="font-size:12px;color:var(--text-sub);margin:-6px 0 8px;">${escapeHtml(q.qJa || '')}</div>` : ''}
          <div class="toeic-choices">
            ${q.choices.map(c => {
              let cls = 'toeic-choice-btn';
              if (!graded && picks[qi] === c.letter) cls += ' selected';
              if (graded) {
                cls += ' is-static';
                if (c.letter === q.answer) cls += ' correct';
                else if (picks[qi] === c.letter) cls += ' wrong';
                return `<div class="${cls}" data-qi="${qi}" data-letter="${c.letter}">
                  <span class="toeic-choice-letter">${c.letter}</span>
                  <div style="flex:1;min-width:0;">
                    <div><strong>${ToeicVocabLinker.linkifyText(c.textEn)}</strong></div>
                    <div style="font-size:12px;color:var(--text-sub);">${escapeHtml(c.textJa)}</div>
                  </div>
                </div>`;
              }
              return `<button type="button" class="${cls}" data-qi="${qi}" data-letter="${c.letter}">
                <span class="toeic-choice-letter">${c.letter}</span>
                <div>${escapeHtml(c.textEn)}</div>
              </button>`;
            }).join('')}
          </div>
        </div>
      `).join('');
    }

    function renderExplain() {
      let correct = 0;
      const distractors = [];
      const choiceGroups = qs.map((q, qi) => {
        const isOk = picks[qi] === q.answer;
        if (isOk) correct++;
        q.choices.filter(c => c.letter !== q.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `Q${qi + 1} (${c.letter})`, reason: c.whyWrong });
        });
        return {
          header: `Q${qi + 1}. ${q.qEn || ''}`,
          qJa: q.qJa || '',
          isCorrect: picks[qi] ? isOk : undefined,
          choices: q.choices.map(c => ({
            letter: c.letter,
            textEn: c.textEn,
            textJa: c.textJa,
            isCorrect: c.letter === q.answer,
            isUserPick: c.letter === picks[qi]
          }))
        };
      });

      const transLines = turns.map((t, i) => ({
        speaker: t.speaker || (t.gender === 'female' ? 'Woman' : 'Man'),
        textEn: t.textEn || '',
        textJa: t.textJa || '',
        isEvidence: evidenceSet.has(i)
      }));

      ToeicExplainUI.render({
        container: root.querySelector('#p3-explain'),
        allCorrect: correct === qs.length,
        correctCount: correct,
        totalCount: qs.length,
        actualScoreBand: data._actualScoreBand || data._scoreBand,
        isMixMode: data._requestedMode === 'real_mix',
        choiceGroups,
        translationTitle: '会話スクリプト対訳',
        translationLines: transLines,
        translationJa: transLines.map(l => `${l.speaker}: ${l.textJa}`).join('\n'),
        rationaleJa: qs.map((q, i) => `Q${i + 1}（正解:${q.answer}）: ${q.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 3 (${data.scenarioJa || ''})\n` + turns.map(t => `${t.speaker || ''}: ${t.textEn || ''}`).join('\n'),
        isPinned,
        onTogglePin
      });
      return correct;
    }

    renderQuestions();
    if (showScript) renderScript(-1);
    if (graded) {
      renderJumpBar();
      renderExplain();
    }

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
      const btn = e.target.closest('button.toeic-choice-btn');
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
      renderJumpBar();
      const correct = renderExplain();

      if (typeof onGraded === 'function') {
        onGraded({
          correct,
          total: qs.length,
          userPicks: Object.assign({}, picks),
          summary: `Part 3: ${data.scenarioJa || '会話問題'}`,
          summaryJa: qs[0] ? (qs[0].qJa || '') : ''
        });
      }
      setTimeout(() => root.querySelector('#p3-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });

    if (!isReviewGraded && ToeicStorage.getSettings().ttsAutoPlay) {
      setTimeout(playAudio, 250);
    }
  }

  return { part: 3, title: 'Part 3 会話問題', buildPrompt, render };
})();

window.ToeicPart4 = (() => {
  function buildPrompt(opts) {
    const o = opts || {};
    const seed = o.diversitySeed || ToeicStorage.pickDiversitySeed(4);
    const diversityBlock = ToeicStorage.formatDiversityPrompt(seed);
    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, 2);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (weave 1-2 words only if natural for this talk): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Listening Part 4 short talk (5-7 sentences) with 3 multiple-choice questions calibrated for target score ${o.scoreBand}.
${diversityBlock}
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
        { "letter": "A", "textEn": "Choice A", "textJa": "日本語訳A", "whyWrong": "不正解理由" },
        { "letter": "B", "textEn": "Choice B", "textJa": "日本語訳B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Choice C", "textJa": "日本語訳C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Choice D", "textJa": "日本語訳D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidenceSentenceIndex": 1,
      "rationaleJa": "正解の根拠と聞き取りポイント（日本語）"
    }
  ],
  "keyVocabNote": "重要表現のまとめ（日本語）"
}`;
  }

  function render(root, data, opts) {
    const { onGraded, mode = 'solve', initialPicks = {}, isPinned = false, onTogglePin } = opts || {};
    const isReviewGraded = mode === 'review_graded';
    const picks = Object.assign({}, initialPicks || {});
    let graded = isReviewGraded;
    let showScript = isReviewGraded;
    const sents = Array.isArray(data.sentences) ? data.sentences : [];
    const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => Object.assign({}, q, {
      answer: _normListenLetter(q.answer),
      choices: (Array.isArray(q.choices) ? q.choices : []).map((c, idx) => ({
        letter: _normListenLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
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
          <button type="button" class="toeic-audio-btn" id="p4-script-btn">${showScript ? 'スクリプト隠す' : 'スクリプト表示'}</button>
        </div>
        <div class="toeic-speed-row" id="p4-speeds"></div>
      </div>

      <div class="toeic-q-jump-row ${graded ? '' : 'hidden'}" id="p4-jump-row"></div>
      <div class="toeic-script-box ${showScript ? '' : 'hidden'}" id="p4-script-box"></div>
      <div id="p4-questions"></div>
      <button type="button" class="btn-primary ${graded ? 'hidden' : ''}" id="p4-submit" style="margin-top:6px;">${qs.length}問まとめて採点する</button>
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

    function renderJumpBar() {
      const row = root.querySelector('#p4-jump-row');
      row.classList.toggle('hidden', !graded);
      if (!graded) return;
      row.innerHTML = qs.map((q, qi) => {
        const ok = picks[qi] === q.answer;
        return `<button type="button" class="toeic-pill ${ok ? 'ok' : 'ng'}" data-jump-q="${qi}">Q${qi + 1} ${ok ? '○' : '×'}</button>`;
      }).join('') + `<button type="button" class="toeic-pill accent" data-jump-exp="1">↓ まとめ・全訳・解説</button>`;
      row.querySelectorAll('[data-jump-q]').forEach(b => {
        b.addEventListener('click', () => {
          const el = root.querySelector(`#p4-q-${b.dataset.jumpQ}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
      const expBtn = row.querySelector('[data-jump-exp]');
      if (expBtn) expBtn.addEventListener('click', () => root.querySelector('#p4-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    function renderScript(activeIdx) {
      const box = root.querySelector('#p4-script-box');
      const sBtn = root.querySelector('#p4-script-btn');
      box.classList.toggle('hidden', !showScript);
      if (sBtn) sBtn.textContent = showScript ? 'スクリプト隠す' : 'スクリプト表示';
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
            <div>${ToeicVocabLinker.linkifyText(s.textEn || '')}</div>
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
        <div class="toeic-q-card" id="p4-q-${qi}">
          <div class="toeic-q-stem">Q${qi + 1}. ${graded ? ToeicVocabLinker.linkifyText(q.qEn || '') : escapeHtml(q.qEn || '')}</div>
          ${graded ? `<div style="font-size:12px;color:var(--text-sub);margin:-6px 0 8px;">${escapeHtml(q.qJa || '')}</div>` : ''}
          <div class="toeic-choices">
            ${q.choices.map(c => {
              let cls = 'toeic-choice-btn';
              if (!graded && picks[qi] === c.letter) cls += ' selected';
              if (graded) {
                cls += ' is-static';
                if (c.letter === q.answer) cls += ' correct';
                else if (picks[qi] === c.letter) cls += ' wrong';
                return `<div class="${cls}" data-qi="${qi}" data-letter="${c.letter}">
                  <span class="toeic-choice-letter">${c.letter}</span>
                  <div style="flex:1;min-width:0;">
                    <div><strong>${ToeicVocabLinker.linkifyText(c.textEn)}</strong></div>
                    <div style="font-size:12px;color:var(--text-sub);">${escapeHtml(c.textJa)}</div>
                  </div>
                </div>`;
              }
              return `<button type="button" class="${cls}" data-qi="${qi}" data-letter="${c.letter}">
                <span class="toeic-choice-letter">${c.letter}</span>
                <div>${escapeHtml(c.textEn)}</div>
              </button>`;
            }).join('')}
          </div>
        </div>
      `).join('');
    }

    function renderExplain() {
      let correct = 0;
      const distractors = [];
      const choiceGroups = qs.map((q, qi) => {
        const isOk = picks[qi] === q.answer;
        if (isOk) correct++;
        q.choices.filter(c => c.letter !== q.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `Q${qi + 1} (${c.letter})`, reason: c.whyWrong });
        });
        return {
          header: `Q${qi + 1}. ${q.qEn || ''}`,
          qJa: q.qJa || '',
          isCorrect: picks[qi] ? isOk : undefined,
          choices: q.choices.map(c => ({
            letter: c.letter,
            textEn: c.textEn,
            textJa: c.textJa,
            isCorrect: c.letter === q.answer,
            isUserPick: c.letter === picks[qi]
          }))
        };
      });

      const transLines = sents.map((s, i) => ({
        speaker: `文${i + 1}`,
        textEn: s.textEn || '',
        textJa: s.textJa || '',
        isEvidence: evidenceSet.has(i)
      }));

      ToeicExplainUI.render({
        container: root.querySelector('#p4-explain'),
        allCorrect: correct === qs.length,
        correctCount: correct,
        totalCount: qs.length,
        actualScoreBand: data._actualScoreBand || data._scoreBand,
        isMixMode: data._requestedMode === 'real_mix',
        choiceGroups,
        translationTitle: '説明文スクリプト対訳',
        translationLines: transLines,
        translationJa: sents.map(s => s.textJa || '').join('\n'),
        rationaleJa: qs.map((q, i) => `Q${i + 1}（正解:${q.answer}）: ${q.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 4 (${data.talkTypeJa || ''})\n` + sents.map(s => s.textEn || '').join(' '),
        isPinned,
        onTogglePin
      });
      return correct;
    }

    renderQuestions();
    if (showScript) renderScript(-1);
    if (graded) {
      renderJumpBar();
      renderExplain();
    }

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
      const btn = e.target.closest('button.toeic-choice-btn');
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
      renderJumpBar();
      const correct = renderExplain();

      if (typeof onGraded === 'function') {
        onGraded({
          correct,
          total: qs.length,
          userPicks: Object.assign({}, picks),
          summary: `Part 4: ${data.talkTypeJa || '説明文'}`,
          summaryJa: sents[0] ? (sents[0].textJa || '') : ''
        });
      }
      setTimeout(() => root.querySelector('#p4-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });

    if (!isReviewGraded && ToeicStorage.getSettings().ttsAutoPlay) {
      setTimeout(playAudio, 250);
    }
  }

  return { part: 4, title: 'Part 4 説明文問題', buildPrompt, render };
})();
