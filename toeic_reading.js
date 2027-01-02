'use strict';

/* toeic_reading.js : Part 5（短文穴埋め）・Part 6（長文穴埋め）・Part 7（長文読解）プロンプト＆専用UI (v2) */

function _normReadLetter(val) {
  return String(val || '').replace(/[^A-D]/gi, '').toUpperCase().slice(0, 1);
}

window.ToeicPart5 = (() => {
  function buildPrompt(opts) {
    const o = opts || {};
    const seed = o.diversitySeed || ToeicStorage.pickDiversitySeed(5);
    const diversityBlock = ToeicStorage.formatDiversityPrompt(seed);
    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, 2);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (use 1 word only if it fits the assigned grammar/scenario naturally): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Reading Part 5 (Incomplete Sentences) question calibrated for target score ${o.scoreBand}.
${diversityBlock}
${vocabHint}
Use "_______" for the single blank.
For ALL 4 choices, always provide concise Japanese meaning WITH part of speech (e.g., "承認する（動）", "承認（名）").
Return strictly this JSON schema:
{
  "categoryJa": "品詞問題 / 語彙問題 / 動詞の形・時制 / 接続詞・前置詞 / 代名詞・関係詞 のいずれか",
  "sentenceEn": "Business English sentence with _______ for the blank.",
  "completedSentenceEn": "Full sentence with the correct answer filled in.",
  "translationJa": "完成文の自然な日本語訳",
  "choices": [
    { "letter": "A", "textEn": "option A", "meaningJa": "意味・品詞", "whyWrong": "不正解理由（正解なら空文字）" },
    { "letter": "B", "textEn": "option B", "meaningJa": "意味・品詞", "whyWrong": "不正解理由" },
    { "letter": "C", "textEn": "option C", "meaningJa": "意味・品詞", "whyWrong": "不正解理由" },
    { "letter": "D", "textEn": "option D", "meaningJa": "意味・品詞", "whyWrong": "不正解理由" }
  ],
  "answer": "A or B or C or D",
  "evidencePhrase": "空所の前後で正解の決め手になる短い英語フレーズ",
  "rationaleJa": "正解の決め手（結論ファースト・日本語でわかりやすく）",
  "svocNote": "完成文のSVOC・チャンク構造分解（必ず [S] [V] [O] [C] [M] のタグを使ってわかりやすく）",
  "keyVocabNote": "重要語句・コロケーション（日本語）"
}`;
  }

  function render(root, data, opts) {
    const { onGraded, mode = 'solve', initialPicks = {}, isPinned = false, onTogglePin } = opts || {};
    const isReviewGraded = mode === 'review_graded';
    let answered = isReviewGraded;
    let picked = isReviewGraded ? (initialPicks[0] || initialPicks['0'] || null) : null;

    const answerLetter = _normReadLetter(data.answer);
    const choices = (Array.isArray(data.choices) ? data.choices : []).map((c, idx) => ({
      letter: _normReadLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
      textEn: c.textEn || '',
      meaningJa: c.meaningJa || c.textJa || '',
      whyWrong: c.whyWrong || ''
    }));

    root.innerHTML = `
      <div class="toeic-q-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap;">
          <span class="toeic-pill accent" id="p5-cat">Part 5 短文穴埋め</span>
          <div style="display:flex;gap:5px;">
            <button type="button" class="toeic-mini-play" id="p5-speak">🔊 英文を聞く</button>
            <button type="button" class="toeic-mini-play ${answered ? '' : 'hidden'}" id="p5-jump-exp">↓ 解説へ</button>
          </div>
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
        const enHtml = ToeicVocabLinker.linkifyText(data.completedSentenceEn || data.sentenceEn || '', data.evidencePhrase);
        const jaHtml = data.translationJa ? `<div class="toeic-stem-ja">${escapeHtml(data.translationJa)}</div>` : '';
        el.innerHTML = `<div>${enHtml}</div>${jaHtml}`;
      }
    }

    function renderChoices() {
      const box = root.querySelector('#p5-choices');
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
              <div><strong>${ToeicVocabLinker.linkifyText(c.textEn)}</strong>${c.meaningJa ? `<span class="toeic-sum-sep">—</span><span class="toeic-sum-ja">${escapeHtml(c.meaningJa)}</span>` : ''}${statusNote ? `<span style="font-size:11px;font-weight:900;margin-left:6px;">${statusNote}</span>` : ''}</div>
            </div>
          </div>`;
        }
        return `<button type="button" class="${cls}" data-letter="${c.letter}">
          <span class="toeic-choice-letter">${c.letter}</span>
          <div style="font-weight:700;">${escapeHtml(c.textEn)}</div>
        </button>`;
      }).join('');
    }

    function renderExplain() {
      const isCorrect = picked === answerLetter;
      ToeicExplainUI.render({
        container: root.querySelector('#p5-explain'),
        allCorrect: isCorrect,
        correctCount: isCorrect ? 1 : 0,
        totalCount: 1,
        actualScoreBand: data._actualScoreBand || data._scoreBand,
        isMixMode: data._requestedMode === 'real_mix',
        choiceGroups: [{
          header: data.categoryJa ? `Part 5（${data.categoryJa}）` : 'Part 5（4択まとめ）',
          isCorrect: picked ? isCorrect : undefined,
          choices: choices.map(c => ({
            letter: c.letter,
            textEn: c.textEn,
            textJa: c.meaningJa,
            isCorrect: c.letter === answerLetter,
            isUserPick: c.letter === picked
          }))
        }],
        translationTitle: '完成文の対訳',
        translationLines: [{
          textEn: data.completedSentenceEn || data.sentenceEn || '',
          textJa: data.translationJa || ''
        }],
        translationJa: data.translationJa || '',
        englishFullText: data.completedSentenceEn || data.sentenceEn || '',
        evidencePhrases: data.evidencePhrase || '',
        rationaleJa: data.rationaleJa,
        distractors: choices.filter(c => c.letter !== answerLetter).map(c => ({
          label: `(${c.letter}) ${c.textEn}${c.meaningJa ? `（${c.meaningJa}）` : ''}`,
          reason: c.whyWrong
        })),
        svocNote: data.svocNote,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 5 (${data.categoryJa || ''})\n${data.sentenceEn || ''}\nChoices: ${choices.map(c => `${c.letter}:${c.textEn}`).join(', ')}\nAnswer: ${answerLetter}`,
        isPinned,
        onTogglePin
      });
    }

    renderStem();
    renderChoices();
    if (answered) renderExplain();

    root.querySelector('#p5-speak').addEventListener('click', () => {
      const txt = answered ? (data.completedSentenceEn || data.sentenceEn || '') : String(data.sentenceEn || '').replace(/_+/g, 'blank');
      ToeicTTS.speakSentence(txt);
    });
    root.querySelector('#p5-jump-exp').addEventListener('click', () => {
      root.querySelector('#p5-explain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    root.querySelector('#p5-choices').addEventListener('click', (e) => {
      if (answered) return;
      const btn = e.target.closest('button.toeic-choice-btn');
      if (!btn) return;
      answered = true;
      picked = btn.dataset.letter;
      const isCorrect = picked === answerLetter;
      renderStem();
      renderChoices();
      root.querySelector('#p5-jump-exp').classList.remove('hidden');
      renderExplain();

      if (typeof onGraded === 'function') {
        onGraded({
          correct: isCorrect ? 1 : 0,
          total: 1,
          userPicks: { 0: picked },
          summary: `Part 5 [${data.categoryJa || '文法'}]: ${(data.sentenceEn || '').slice(0, 56)}`,
          summaryJa: data.translationJa || (Array.isArray(data.translationLines) ? data.translationLines.map(l => l.textJa || '').join(' ') : '')
        });
      }
      setTimeout(() => root.querySelector('#p5-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });
  }

  function buildBatchPrompt(opts, count) {
    const o = opts || {};
    const n = Math.max(1, Math.min(3, Number(count) || 3));
    const seeds = (Array.isArray(o.diversitySeeds) && o.diversitySeeds.length >= n)
      ? o.diversitySeeds.slice(0, n)
      : ToeicStorage.buildBatchSeeds(5, n);
    const seedLines = seeds.map((s, i) => `  Item ${i + 1}: Scenario="${s.scenario}" | Grammar/Category="${s.pattern}" | Trap="${s.traps.join(' / ')}"`).join('\n');
    const ng = seeds[0] && seeds[0].ngList ? seeds[0].ngList : null;
    const ngText = ng && (ng.topics.length || ng.words.length)
      ? `Avoid repeating recent topics/answer words: ${[...ng.topics.slice(0, 8), ...ng.words.slice(0, 12)].join(', ')}.`
      : '';

    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, n);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (spread across items only if natural): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    const diffInstr = o.scoreBand === 'real_mix'
      ? `Vary difficulty across the ${n} items (mixing from 500, 600, 730, 860+). Set each item's "difficultyBand" accurately to one of "500", "600", "730", "860+".`
      : `Calibrate all ${n} items for target score ${o.scoreBand} and set "difficultyBand": "${o.scoreBand}".`;
    return `Create ${n} distinct authentic TOEIC Reading Part 5 (Incomplete Sentences) questions in one JSON object.
${diffInstr}
Assign EACH item a completely different scenario, grammar category, and trap:
${seedLines}
${ngText}
${vocabHint}
Use "_______" for the single blank. For ALL 4 choices in every item, provide concise Japanese meaning WITH part of speech (e.g., "承認する（動）"). Keep explanations concise.
Return strictly this JSON schema:
{
  "items": [
    {
      "difficultyBand": "730",
      "categoryJa": "品詞問題 / 語彙問題 / 動詞の形・時制 / 接続詞・前置詞 / 代名詞・関係詞",
      "sentenceEn": "Business sentence with _______ for the blank.",
      "completedSentenceEn": "Full completed sentence.",
      "translationJa": "完成文の自然な日本語訳",
      "choices": [
        { "letter": "A", "textEn": "option A", "meaningJa": "意味・品詞", "whyWrong": "短い不正解理由（正解は空文字）" },
        { "letter": "B", "textEn": "option B", "meaningJa": "意味・品詞", "whyWrong": "短い不正解理由" },
        { "letter": "C", "textEn": "option C", "meaningJa": "意味・品詞", "whyWrong": "短い不正解理由" },
        { "letter": "D", "textEn": "option D", "meaningJa": "意味・品詞", "whyWrong": "短い不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidencePhrase": "正解の決め手になる短い英語フレーズ",
      "rationaleJa": "正解の決め手（簡潔）",
      "svocNote": "完成文のSVOC（[S] [V] [O] [C] [M]タグ付き）",
      "keyVocabNote": "重要語句（簡潔）"
    }
  ]
}`;
  }

  return { part: 5, title: 'Part 5 短文穴埋め', buildPrompt, buildBatchPrompt, render };
})();

window.ToeicPart6 = (() => {
  function buildPrompt(opts) {
    const o = opts || {};
    const seed = o.diversitySeed || ToeicStorage.pickDiversitySeed(6);
    const diversityBlock = ToeicStorage.formatDiversityPrompt(seed);
    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, 2);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (include 1-2 words only if natural for this document): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Reading Part 6 (Text Completion) business document with 4 numbered blanks [1], [2], [3], [4], calibrated for target score ${o.scoreBand}.
${diversityBlock}
Make blank [3] or [4] a full-sentence insertion question (文挿入問題), and the others grammar/vocabulary/discourse marker questions.
Provide concise Japanese meaning/translation ("textJa") for EVERY SINGLE choice in EVERY blank.
${vocabHint}
Return strictly this JSON schema:
{
  "docType": "Email / Notice / Memo / Letter",
  "docHeader": "To: All Staff\\nFrom: Operations\\nSubject: ...",
  "passageEn": "Passage text containing exact markers [1], [2], [3], [4].",
  "translationLines": [
    { "textEn": "Completed English sentence (with blanks filled in)", "textJa": "その文の自然な日本語訳" }
  ],
  "blanks": [
    {
      "num": 1,
      "typeJa": "品詞 / 語彙 / 接続副詞 / 文挿入",
      "choices": [
        { "letter": "A", "textEn": "Option A", "textJa": "日本語訳/意味・品詞A", "whyWrong": "不正解理由" },
        { "letter": "B", "textEn": "Option B", "textJa": "日本語訳/意味・品詞B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Option C", "textJa": "日本語訳/意味・品詞C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Option D", "textJa": "日本語訳/意味・品詞D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidencePhrase": "文脈判断の根拠になる本文中の英語フレーズ",
      "rationaleJa": "文脈を踏まえた正解の解説（日本語）"
    }
  ],
  "keyVocabNote": "本文中の重要表現（日本語）"
}`;
  }

  function render(root, data, opts) {
    const { onGraded, mode = 'solve', initialPicks = {}, isPinned = false, onTogglePin } = opts || {};
    const isReviewGraded = mode === 'review_graded';
    const picks = Object.assign({}, initialPicks || {});
    let graded = isReviewGraded;

    const blanks = (Array.isArray(data.blanks) ? data.blanks : []).map((b, idx) => Object.assign({}, b, {
      num: Number(b.num) || (idx + 1),
      answer: _normReadLetter(b.answer),
      choices: (Array.isArray(b.choices) ? b.choices : []).map((c, ci) => ({
        letter: _normReadLetter(c.letter) || ['A', 'B', 'C', 'D'][ci] || 'A',
        textEn: c.textEn || '',
        textJa: c.textJa || c.meaningJa || '',
        whyWrong: c.whyWrong || ''
      }))
    }));

    root.innerHTML = `
      <div class="toeic-q-jump-row ${graded ? '' : 'hidden'}" id="p6-jump-row"></div>
      <div class="toeic-doc">
        <div class="toeic-doc-header">
          <div class="toeic-doc-title">${escapeHtml(data.docType || 'Document')}</div>
          <div style="white-space:pre-wrap;color:var(--text-sub);">${escapeHtml(data.docHeader || '')}</div>
        </div>
        <div class="toeic-doc-body" id="p6-passage"></div>
      </div>
      <div id="p6-blanks"></div>
      <button type="button" class="btn-primary ${graded ? 'hidden' : ''}" id="p6-submit" style="margin-top:6px;">${blanks.length}問まとめて採点する</button>
      <div id="p6-explain"></div>
    `;

    function renderJumpBar() {
      const row = root.querySelector('#p6-jump-row');
      row.classList.toggle('hidden', !graded);
      if (!graded) return;
      row.innerHTML = blanks.map(b => {
        const ok = picks[b.num] === b.answer;
        return `<button type="button" class="toeic-pill ${ok ? 'ok' : 'ng'}" data-jump-b="${b.num}">[${b.num}] ${ok ? '○' : '×'}</button>`;
      }).join('') + `<button type="button" class="toeic-pill accent" data-jump-exp="1">↓ まとめ・全訳・解説</button>`;
      row.querySelectorAll('[data-jump-b]').forEach(btn => {
        btn.addEventListener('click', () => {
          const el = root.querySelector(`#p6-blank-card-${btn.dataset.jumpB}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
      const expBtn = row.querySelector('[data-jump-exp]');
      if (expBtn) expBtn.addEventListener('click', () => root.querySelector('#p6-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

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
        if (b) {
          if (graded) {
            const ansCh = b.choices.find(c => c.letter === b.answer);
            cls += (pick === b.answer) ? ' filled-correct' : ' filled-wrong';
            label = `[${n}] ${ansCh ? ansCh.textEn : b.answer}`;
          } else if (pick) {
            const ch = b.choices.find(c => c.letter === pick);
            label = (ch && ch.textEn.length <= 24) ? `[${n}] ${ch.textEn}` : `[${n}] ${pick}`;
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
                  cls += ' is-static';
                  if (c.letter === b.answer) cls += ' correct';
                  else if (picks[n] === c.letter) cls += ' wrong';
                  return `<div class="${cls}" data-num="${n}" data-letter="${c.letter}">
                    <span class="toeic-choice-letter">${c.letter}</span>
                    <div style="flex:1;min-width:0;">
                      <div><strong>${ToeicVocabLinker.linkifyText(c.textEn)}</strong>${c.textJa ? `<span class="toeic-sum-sep">—</span><span class="toeic-sum-ja">${escapeHtml(c.textJa)}</span>` : ''}</div>
                    </div>
                  </div>`;
                }
                return `<button type="button" class="${cls}" data-num="${n}" data-letter="${c.letter}">
                  <span class="toeic-choice-letter">${c.letter}</span>
                  <span>${escapeHtml(c.textEn)}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    function renderExplain() {
      let correct = 0;
      const distractors = [];
      const choiceGroups = blanks.map(b => {
        const isOk = picks[b.num] === b.answer;
        if (isOk) correct++;
        b.choices.filter(c => c.letter !== b.answer && c.whyWrong).forEach(c => {
          distractors.push({ label: `[${b.num}] (${c.letter})`, reason: c.whyWrong });
        });
        return {
          header: `空所 [${b.num}]${b.typeJa ? `（${b.typeJa}）` : ''}`,
          isCorrect: picks[b.num] ? isOk : undefined,
          choices: b.choices.map(c => ({
            letter: c.letter,
            textEn: c.textEn,
            textJa: c.textJa,
            isCorrect: c.letter === b.answer,
            isUserPick: c.letter === picks[b.num]
          }))
        };
      });

      const p6Lines = Array.isArray(data.translationLines) && data.translationLines.length
        ? data.translationLines.map(l => ({ textEn: l.textEn || '', textJa: l.textJa || '' }))
        : null;
      const p6FullJa = data.translationJa || (p6Lines ? p6Lines.map(l => l.textJa).filter(Boolean).join('\n') : '');
      const p6Evs = blanks.map(b => b.evidencePhrase).filter(Boolean);
      const p6CompletedEn = String(data.passageEn || '').replace(/\[([1-4])\]/g, (_, numStr) => {
        const b = blanks.find(x => x.num === Number(numStr));
        const ansCh = b && b.choices.find(c => c.letter === b.answer);
        return ansCh ? ansCh.textEn : `[${numStr}]`;
      });

      ToeicExplainUI.render({
        container: root.querySelector('#p6-explain'),
        allCorrect: correct === blanks.length,
        correctCount: correct,
        totalCount: blanks.length,
        actualScoreBand: data._actualScoreBand || data._scoreBand,
        isMixMode: data._requestedMode === 'real_mix',
        choiceGroups,
        translationTitle: '文書の対訳（文ごと）',
        translationLines: p6Lines,
        translationJa: p6FullJa,
        englishFullText: p6CompletedEn,
        evidencePhrases: p6Evs,
        rationaleJa: blanks.map(b => `[${b.num}]（正解:${b.answer} / ${b.typeJa || ''}）: ${b.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 6 (${data.docType || ''})\n${data.passageEn || ''}`,
        isPinned,
        onTogglePin
      });
      return correct;
    }

    renderPassage();
    renderBlankCards();
    if (graded) {
      renderJumpBar();
      renderExplain();
    }

    root.querySelector('#p6-blanks').addEventListener('click', (e) => {
      if (graded) return;
      const btn = e.target.closest('button.toeic-choice-btn');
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
      renderJumpBar();
      const correct = renderExplain();

      if (typeof onGraded === 'function') {
        onGraded({
          correct,
          total: blanks.length,
          userPicks: Object.assign({}, picks),
          summary: `Part 6: ${data.docType || '長文穴埋め'} (${(data.docHeader || '').replace(/\s+/g, ' ').slice(0, 40)})`,
          summaryJa: data.translationJa || (data.docStyle === 'chat' && Array.isArray(data.chatMessages) ? data.chatMessages.map(m => m.textJa || '').join(' ') : (Array.isArray(data.translationLines) ? data.translationLines.map(l => l.textJa || '').join(' ') : ''))
        });
      }
      setTimeout(() => root.querySelector('#p6-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });
  }

  return { part: 6, title: 'Part 6 長文穴埋め', buildPrompt, render };
})();

window.ToeicPart7 = (() => {
  function buildPrompt(opts) {
    const o = opts || {};
    const seed = o.diversitySeed || ToeicStorage.pickDiversitySeed(7);
    const style = seed.docStyle || ['email', 'article', 'chat', 'notice'][Math.floor(Math.random() * 4)];
    const diversityBlock = ToeicStorage.formatDiversityPrompt(seed);
    const mixedVocab = ToeicStorage.mixTargetVocab(o.targetVocab, 2);
    const vocabHint = mixedVocab.length
      ? `Optional natural vocabulary hint (weave 1-2 words only if natural for this passage): ${mixedVocab.map(w => w.word).join(', ')}.`
      : '';
    return `Create 1 authentic TOEIC Reading Part 7 single-passage set (style: "${style}", 130-190 English words) with 3 multiple-choice comprehension questions (including at least 1 paraphrase or inference question) calibrated for target score ${o.scoreBand}.
${diversityBlock}
Provide concise Japanese translation ("textJa") for EVERY SINGLE choice in EVERY question.
${vocabHint}
Return strictly this JSON schema:
{
  "docStyle": "${style}",
  "docTitle": "Subject line, Headline, or Chat Channel Title",
  "docMeta": "From/To/Date or Author/Date (empty if chat)",
  "bodyText": "Full English passage text (used for email/article/notice; empty if chat)",
  "chatMessages": [
    { "sender": "Name", "time": "9:12 AM", "textEn": "Message text", "textJa": "自然な日本語訳" }
  ],
  "translationLines": [
    { "textEn": "English sentence or short paragraph from bodyText (empty array if chat)", "textJa": "対応する自然な日本語訳" }
  ],
  "questions": [
    {
      "qEn": "Comprehension question in English",
      "qJa": "設問の日本語訳",
      "choices": [
        { "letter": "A", "textEn": "Option A", "textJa": "日本語訳A", "whyWrong": "不正解理由" },
        { "letter": "B", "textEn": "Option B", "textJa": "日本語訳B", "whyWrong": "不正解理由" },
        { "letter": "C", "textEn": "Option C", "textJa": "日本語訳C", "whyWrong": "不正解理由" },
        { "letter": "D", "textEn": "Option D", "textJa": "日本語訳D", "whyWrong": "不正解理由" }
      ],
      "answer": "A or B or C or D",
      "evidencePhrase": "本文からそのまま抜き出した正解根拠の英文フレーズ（完全一致）",
      "rationaleJa": "言い換えポイントと正解の根拠（日本語）"
    }
  ],
  "keyVocabNote": "本文の頻出表現・言い換えペア（日本語）"
}`;
  }

  function render(root, data, opts) {
    const { onGraded, mode = 'solve', initialPicks = {}, isPinned = false, onTogglePin } = opts || {};
    const isReviewGraded = mode === 'review_graded';
    const picks = Object.assign({}, initialPicks || {});
    let graded = isReviewGraded;
    let activePane = isReviewGraded ? 'both' : 'passage';

    const qs = (Array.isArray(data.questions) ? data.questions : []).map(q => Object.assign({}, q, {
      answer: _normReadLetter(q.answer),
      choices: (Array.isArray(q.choices) ? q.choices : []).map((c, idx) => ({
        letter: _normReadLetter(c.letter) || ['A', 'B', 'C', 'D'][idx] || 'A',
        textEn: c.textEn || '',
        textJa: c.textJa || c.meaningJa || '',
        whyWrong: c.whyWrong || ''
      }))
    }));

    root.innerHTML = `
      <div class="toeic-p7-tabs">
        <button type="button" class="toeic-audio-btn primary" id="p7-tab-passage">📄 本文を見る</button>
        <button type="button" class="toeic-audio-btn" id="p7-tab-questions">❓ 設問 (${qs.length}問)</button>
      </div>
      <div class="toeic-q-jump-row ${graded ? '' : 'hidden'}" id="p7-jump-row"></div>
      <div id="p7-doc-wrap"></div>
      <div id="p7-q-wrap"></div>
      <button type="button" class="btn-primary ${graded ? 'hidden' : ''}" id="p7-submit" style="margin-top:6px;">全${qs.length}問を採点する</button>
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

    function renderJumpBar() {
      const row = root.querySelector('#p7-jump-row');
      row.classList.toggle('hidden', !graded);
      if (!graded) return;
      row.innerHTML = qs.map((q, qi) => {
        const ok = picks[qi] === q.answer;
        return `<button type="button" class="toeic-pill ${ok ? 'ok' : 'ng'}" data-jump-q="${qi}">Q${qi + 1} ${ok ? '○' : '×'}</button>`;
      }).join('') + `<button type="button" class="toeic-pill accent" data-jump-exp="1">↓ まとめ・全訳・解説</button>`;
      row.querySelectorAll('[data-jump-q]').forEach(b => {
        b.addEventListener('click', () => {
          const el = root.querySelector(`#p7-q-${b.dataset.jumpQ}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
      const expBtn = row.querySelector('[data-jump-exp]');
      if (expBtn) expBtn.addEventListener('click', () => root.querySelector('#p7-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }));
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
                  ${graded && m.textJa ? `<div class="toeic-chat-ja">${escapeHtml(m.textJa)}</div>` : ''}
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
        <div class="toeic-q-card" id="p7-q-${qi}">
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

      const docBodyPlain = data.docStyle === 'chat'
        ? (data.chatMessages || []).map(m => `${m.sender || ''}: ${m.textEn || ''}`).join('\n')
        : (data.bodyText || '');
      const p7Evs = qs.map(q => q.evidencePhrase).filter(Boolean);

      let p7Lines = null;
      if (data.docStyle === 'chat' && Array.isArray(data.chatMessages) && data.chatMessages.some(m => m && m.textJa)) {
        p7Lines = data.chatMessages.map(m => ({
          speaker: `${m.sender || ''}${m.time ? ` (${m.time})` : ''}`,
          textEn: m.textEn || '',
          textJa: m.textJa || ''
        }));
      } else if (Array.isArray(data.translationLines) && data.translationLines.length) {
        p7Lines = data.translationLines.map(l => ({
          speaker: l.speaker || '',
          textEn: l.textEn || '',
          textJa: l.textJa || ''
        }));
      }
      const p7FullJa = data.translationJa || (p7Lines ? p7Lines.map(l => l.textJa).filter(Boolean).join('\n') : '');

      ToeicExplainUI.render({
        container: root.querySelector('#p7-explain'),
        allCorrect: correct === qs.length,
        correctCount: correct,
        totalCount: qs.length,
        actualScoreBand: data._actualScoreBand || data._scoreBand,
        isMixMode: data._requestedMode === 'real_mix',
        choiceGroups,
        translationTitle: data.docStyle === 'chat' ? 'チャットの対訳' : '本文の対訳（文・段落ごと）',
        translationLines: p7Lines,
        translationJa: p7FullJa,
        englishFullText: docBodyPlain,
        evidencePhrases: p7Evs,
        rationaleJa: qs.map((q, i) => `Q${i + 1}（正解:${q.answer}）: ${q.rationaleJa || ''}`).join('\n'),
        distractors,
        keyVocabNote: data.keyVocabNote,
        contextText: `Part 7 (${data.docTitle || ''})\n${docBodyPlain}`,
        isPinned,
        onTogglePin
      });
      return correct;
    }

    renderDoc();
    renderQuestions();
    syncPane();
    if (graded) {
      renderJumpBar();
      renderExplain();
    }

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
      const btn = e.target.closest('button.toeic-choice-btn');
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
      renderJumpBar();
      syncPane();
      const correct = renderExplain();

      if (typeof onGraded === 'function') {
        onGraded({
          correct,
          total: qs.length,
          userPicks: Object.assign({}, picks),
          summary: `Part 7: ${data.docTitle || '長文読解'}`,
          summaryJa: data.translationJa || ''
        });
      }
      setTimeout(() => root.querySelector('#p7-explain').scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });
  }

  return { part: 7, title: 'Part 7 長文読解', buildPrompt, render };
})();
