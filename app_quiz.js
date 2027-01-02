'use strict';

/* app_quiz.js : 出題順・4択生成・クイズ進行・結果画面 */

/* =========================================================
   10. 忘却曲線ベース出題順 & 4択生成（同義語除外）
   ========================================================= */
function sortWordsForQuiz(pool) {
  if (settings.sortOrder === 'random') {
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  const now = Date.now();
  const scored = pool.map(w => {
    const s = getWordStat(w.id);
    let priority = 0;
    const elapsedMin = s.lastAnsweredAt ? (now - s.lastAnsweredAt) / 60000 : 999999;

    if (s.attempts === 0) {
      priority = 100;
    } else if (s.streak === 0) {
      priority = 95 + Math.min(elapsedMin / 60, 10);
    } else {
      const rate = s.correct / s.attempts;
      const intervals = [5, 15, 60, 360, 1440, 4320];
      const targetMin = intervals[Math.min(s.streak, intervals.length - 1)];
      const ratio = elapsedMin / targetMin;

      if (rate < 0.5 && elapsedMin > 5) {
        priority = 80 + Math.min(ratio * 10, 15);
      } else if (ratio >= 1) {
        priority = 55 + Math.min(ratio * 8, 25);
      } else {
        priority = 20 + ratio * 25;
      }
    }
    priority += Math.random() * 14;
    return { word: w, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  return scored.map(x => x.word);
}

function buildChoices(targetWord) {
  const chosen = [targetWord];
  const confusableIds = new Set();
  const allOthers = words.filter(w => w.id !== targetWord.id);

  const shuffleArr = (arr) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // 引っかけ強化モード（デフォルト有効・トグルなし）：スペル類似語候補があれば80%の確率で1〜2個優先投入
  const confCandidates = (typeof getConfusablesForWord === 'function')
    ? getConfusablesForWord(targetWord, 3)
    : [];
  const derivIds = new Set(
    (typeof getDerivativesForWord === 'function' ? getDerivativesForWord(targetWord) : []).map(d => d.id)
  );

  if (confCandidates.length > 0 && Math.random() < 0.8) {
    const shuffledConf = shuffleArr(confCandidates);
    const desiredTrapCount = shuffledConf.length >= 2 ? (Math.random() < 0.5 ? 1 : 2) : 1;
    for (let i = 0; i < shuffledConf.length && confusableIds.size < desiredTrapCount && chosen.length < 4; i++) {
      const cand = shuffledConf[i];
      if (!cand || cand.id === targetWord.id) continue;
      if (chosen.some(c => c.id === cand.id)) continue;
      if (chosen.some(c => isSynonymPair(c, cand))) continue;
      chosen.push(cand);
      confusableIds.add(cand.id);
    }
  }

  const shuffled = shuffleArr(allOthers);

  // 残り枠は類義語と派生語を除外して埋める
  for (let i = 0; i < shuffled.length && chosen.length < 4; i++) {
    const cand = shuffled[i];
    if (chosen.some(c => c.id === cand.id)) continue;
    if (derivIds.has(cand.id)) continue;
    if (!chosen.some(c => isSynonymPair(c, cand))) chosen.push(cand);
  }
  // 足りない場合：派生語除外を緩和（類義語のみ除外）
  if (chosen.length < 4) {
    for (let i = 0; i < shuffled.length && chosen.length < 4; i++) {
      const cand = shuffled[i];
      if (chosen.some(c => c.id === cand.id)) continue;
      if (!chosen.some(c => isSynonymPair(c, cand))) chosen.push(cand);
    }
  }
  // それでも足りない場合：ID重複のみ回避
  if (chosen.length < 4) {
    for (let i = 0; i < shuffled.length && chosen.length < 4; i++) {
      const cand = shuffled[i];
      if (!chosen.some(c => c.id === cand.id)) chosen.push(cand);
    }
  }

  const finalChoices = shuffleArr(chosen);
  finalChoices._confusableIds = confusableIds;
  return finalChoices;
}

/* =========================================================
   10-B. 問題画面 時間制限バー（requestAnimationFrame 制御）
   ========================================================= */
let quizTimerRaf = null;
let quizTimerState = null;

function stopQuizTimer() {
  if (quizTimerRaf !== null) {
    cancelAnimationFrame(quizTimerRaf);
    quizTimerRaf = null;
  }
  if (quizTimerState) {
    quizTimerState.active = false;
  }
}

function updateQuizTimerBarUI(ratio, remainMs, isExpired, isWaitingAudio) {
  const wrap = document.getElementById('quiz-timer-wrap');
  const fill = document.getElementById('quiz-timer-fill');
  const secEl = document.getElementById('quiz-timer-sec');
  if (!wrap || !fill) return;

  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  fill.style.transform = `scaleX(${clamped})`;

  fill.classList.remove('is-safe', 'is-warn', 'is-danger');
  if (isExpired || clamped < 0.25) {
    fill.classList.add('is-danger');
  } else if (clamped < 0.5) {
    fill.classList.add('is-warn');
  } else {
    fill.classList.add('is-safe');
  }
  wrap.classList.toggle('is-expired', !!isExpired);
  wrap.classList.toggle('is-waiting', !!isWaitingAudio);

  if (secEl) {
    if (isWaitingAudio) {
      secEl.textContent = '再生中';
    } else {
      secEl.textContent = `${(Math.max(0, remainMs) / 1000).toFixed(1)}s`;
    }
  }
}

function startQuizTimerCountdown() {
  if (!quiz || quiz.answered || quiz.currentDirection === 'writing') return;
  stopQuizTimer();

  const limitMs = getInstantThresholdMs();
  quiz.questionShownAt = Date.now();
  quiz.timerExpired = false;

  const startPerf = performance.now();
  quizTimerState = {
    startPerf,
    limitMs,
    active: true,
    expired: false
  };
  updateQuizTimerBarUI(1, limitMs, false, false);

  const tick = (nowPerf) => {
    if (!quizTimerState || !quizTimerState.active || !quiz || quiz.answered) {
      quizTimerRaf = null;
      return;
    }
    const elapsed = Math.max(0, nowPerf - quizTimerState.startPerf);
    const remain = Math.max(0, quizTimerState.limitMs - elapsed);
    const ratio = quizTimerState.limitMs > 0 ? remain / quizTimerState.limitMs : 0;

    if (remain <= 0) {
      quizTimerState.active = false;
      quizTimerState.expired = true;
      quiz.timerExpired = true;
      updateQuizTimerBarUI(0, 0, true, false);
      quizTimerRaf = null;
      return;
    }

    updateQuizTimerBarUI(ratio, remain, false, false);
    quizTimerRaf = requestAnimationFrame(tick);
  };

  quizTimerRaf = requestAnimationFrame(tick);
}

function resetQuizTimerForQuestion(dir) {
  stopQuizTimer();
  const wrap = document.getElementById('quiz-timer-wrap');
  if (!wrap) return;

  if (dir === 'writing') {
    wrap.classList.add('hidden');
    quizTimerState = null;
    if (quiz) quiz.timerExpired = false;
    return;
  }

  wrap.classList.remove('hidden');
  const limitMs = getInstantThresholdMs();
  if (quiz) quiz.timerExpired = false;

  if (dir === 'listening') {
    quizTimerState = { startPerf: 0, limitMs, active: false, expired: false };
    updateQuizTimerBarUI(1, limitMs, false, true);
  } else {
    startQuizTimerCountdown();
  }
}

function freezeQuizTimerOnAnswer() {
  if (quizTimerRaf !== null) {
    cancelAnimationFrame(quizTimerRaf);
    quizTimerRaf = null;
  }
  if (quizTimerState) {
    quizTimerState.active = false;
  }
}

/* =========================================================
   11. 4択クイズ進行・途中保存・フィードバック
   ========================================================= */
function getCurrentRangeLabel() {
  if (settings.mode === 'range') return `範囲 ${settings.rangeStart}〜${settings.rangeEnd}`;
  if (settings.levelKey === 'all') return '全単語';
  if (settings.levelKey === 'due') return '今日の復習';
  if (settings.levelKey === 'review') return '復習モード';
  if (settings.levelKey === 'acquired') return '習得済み復習';
  if (settings.levelKey === 'slow') return '反応が遅い単語復習';
  if (settings.levelKey === 'bookmark') return '★ブックマーク';
  const idx = Number(settings.levelKey);
  return `${idx * 100 + 1}〜${(idx + 1) * 100}`;
}

function persistQuizSession() {
  if (!quiz || quiz.isPracticeMode) return;
  const elapsedSec = quiz.elapsedBaseSec + Math.round((Date.now() - quiz.sessionStartedAt) / 1000);
  savedSession = {
    questionIds: quiz.questions.map(w => w.id),
    index: quiz.answered ? quiz.index + 1 : quiz.index,
    correctCount: quiz.correctCount,
    streak: quiz.streak,
    elapsedBaseSec: elapsedSec,
    isReviewMode: quiz.isReviewMode,
    label: quiz.label,
    quizType: quiz.quizType,
    results: quiz.results.map(r => ({ id: r.word.id, status: r.status, responseMs: r.responseMs, quizDir: r.quizDir || null }))
  };
  if (savedSession.index >= savedSession.questionIds.length) {
    clearQuizSession();
  } else {
    storageSet(KEYS.SESSION, savedSession);
  }
}

function clearQuizSession() {
  savedSession = null;
  storageRemove(KEYS.SESSION);
}

function startQuiz(customPool, customLabel, isReviewRun) {
  resultJumpReturn = null;
  ensureAudioContext();
  const pool = customPool || getFilteredWordsForHome().pool;
  if (!pool || pool.length === 0) return;

  const ordered = sortWordsForQuiz(pool);
  const reqCnt = Math.max(1, Math.floor(Number(settings.questionCount) || 10));
  const count = customPool
    ? ordered.length
    : (settings.questionCount === 'all' ? ordered.length : Math.min(reqCnt, ordered.length));
  const questions = ordered.slice(0, count);

  quiz = {
    questions,
    index: 0,
    correctCount: 0,
    streak: 0,
    sessionStartedAt: Date.now(),
    elapsedBaseSec: 0,
    answered: false,
    lastChoiceId: null,
    lastStatus: null,
    currentChoices: [],
    currentConfusableIds: new Set(),
    timerExpired: false,
    resultHiddenMeaningIds: new Set(),
    currentDirection: 'en2ja',
    quizType: settings.quizType,
    isReviewMode: (typeof isReviewRun === 'boolean') ? isReviewRun : (settings.mode === 'level' && settings.levelKey === 'review'),
    isPracticeMode: !!settings.practiceMode,
    label: customLabel || getCurrentRangeLabel(),
    results: [],
    memoryHidden: !!settings.memoryMode,
    synExpanded: false,
    posHintRevealed: false,
    writingHintLevel: 0,
    writingExHintRevealed: false,
    lastWritingInput: '',
    undoSnapshot: null,
    stepHistory: []
  };

  persistQuizSession();
  showView('view-quiz');
  syncQuizTopToggles();
  renderQuestion();
}

function resumeQuizSession() {
  if (!savedSession) return;
  resultJumpReturn = null;
  ensureAudioContext();
  const wordMap = new Map(words.map(w => [w.id, w]));
  const questions = savedSession.questionIds.map(id => wordMap.get(id)).filter(Boolean);
  if (questions.length === 0 || savedSession.index >= questions.length) {
    clearQuizSession();
    renderHome();
    return;
  }
  const results = (savedSession.results || []).map(r => {
    const w = wordMap.get(r.id);
    return w ? { word: w, status: r.status, responseMs: (typeof r.responseMs === 'number' ? r.responseMs : null), quizDir: r.quizDir || null } : null;
  }).filter(Boolean);

  quiz = {
    questions,
    index: savedSession.index,
    correctCount: savedSession.correctCount || 0,
    streak: savedSession.streak || 0,
    sessionStartedAt: Date.now(),
    elapsedBaseSec: savedSession.elapsedBaseSec || 0,
    answered: false,
    lastChoiceId: null,
    lastStatus: null,
    currentChoices: [],
    currentConfusableIds: new Set(),
    timerExpired: false,
    resultHiddenMeaningIds: new Set(),
    currentDirection: 'en2ja',
    quizType: savedSession.quizType || settings.quizType,
    isReviewMode: !!savedSession.isReviewMode,
    isPracticeMode: false,
    label: savedSession.label || '前回の続き',
    results,
    memoryHidden: !!settings.memoryMode,
    synExpanded: false,
    posHintRevealed: false,
    writingHintLevel: 0,
    writingExHintRevealed: false,
    lastWritingInput: '',
    undoSnapshot: null,
    stepHistory: []
  };

  showView('view-quiz');
  syncQuizTopToggles();
  renderQuestion();
}

function syncQuizTopToggles() {
  const soundSvg = settings.soundOn
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  const bSound = document.getElementById('btn-quiz-sound');
  const bFcSound = document.getElementById('btn-fc-sound');
  const bSmart = document.getElementById('btn-quiz-smart');
  const bMem = document.getElementById('btn-quiz-memory');
  if (bSound) { bSound.classList.toggle('active', !!settings.soundOn); bSound.innerHTML = soundSvg; }
  if (bFcSound) { bFcSound.classList.toggle('active', !!settings.soundOn); bFcSound.innerHTML = soundSvg; }
  if (bSmart) {
    bSmart.classList.toggle('active', !!settings.smartMode);
    bSmart.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
  }
  if (bMem) {
    bMem.classList.toggle('active', !!settings.memoryMode);
    bMem.innerHTML = settings.memoryMode
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  }
}

function updateMemoryUI() {
  const bar = document.getElementById('btn-memory-bar');
  const banner = document.getElementById('memory-mask-banner');
  if (!bar || !banner || !quiz) return;

  if (!settings.memoryMode || quiz.answered || quiz.currentDirection === 'writing') {
    bar.classList.add('hidden');
    banner.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  if (quiz.memoryHidden) {
    banner.classList.remove('hidden');
    bar.textContent = '▼ 選択肢を表示する';
  } else {
    banner.classList.add('hidden');
    bar.textContent = '▲ 選択肢を隠す';
  }
}

function setQuizPhoneticDisplay(w, allowShow) {
  const el = document.getElementById('quiz-phonetic-text');
  if (!el) return;
  if (!allowShow || !w) {
    applyPhoneticBlockElement(el, null);
    return;
  }
  applyPhoneticBlockElement(el, w);
}

function setQuizEtymologyDisplay(w, allowShow) {
  const el = document.getElementById('quiz-etymology-split');
  if (!el) return;
  if (!allowShow || !w || !settings.showQuizEtymology) {
    el.innerHTML = '';
    el.classList.add('hidden');
    return;
  }
  const html = renderEtymologySplitHtml(w);
  if (!html) {
    el.innerHTML = '';
    el.classList.add('hidden');
    return;
  }
  el.innerHTML = html;
  el.classList.remove('hidden');
}

function syncQuizPrevButton() {
  const wrap = document.getElementById('quiz-prev-wrap');
  const btn = document.getElementById('btn-quiz-prev');
  if (!wrap || !btn) return;
  const canGoPrev = !!(quiz && quiz.index > 0);
  wrap.classList.toggle('hidden', !canGoPrev);
  btn.disabled = !canGoPrev;
}

function handleWritingSubmit() {
  if (!quiz || quiz.answered || quiz.currentDirection !== 'writing') return;
  const inp = document.getElementById('input-writing-answer');
  const val = inp ? inp.value.trim() : '';
  if (!val) {
    showToast('英単語を入力するか、パスを押してください');
    if (inp) inp.focus();
    return;
  }
  handleAnswer(null, false, val);
}

function renderQuestion() {
  if (!quiz) return;
  clearTimeout(smartTimer);
  smartTimer = null;

  const w = quiz.questions[quiz.index];
  quiz.answered = false;
  quiz.lastChoiceId = null;
  quiz.lastStatus = null;
  quiz.lastResponseMs = null;
  quiz.questionShownAt = Date.now();
  quiz.synExpanded = false;
  quiz.posHintRevealed = false;
  quiz.writingHintLevel = 0;
  quiz.writingExHintRevealed = false;
  quiz.lastWritingInput = '';
  quiz.undoSnapshot = null;
  quiz.memoryHidden = !!settings.memoryMode;
  const builtChoices = (quiz.quizType === 'writing') ? [] : buildChoices(w);
  quiz.currentChoices = builtChoices;
  quiz.currentConfusableIds = (builtChoices && builtChoices._confusableIds) ? builtChoices._confusableIds : new Set();
  quiz.timerExpired = false;

  let dir = quiz.quizType;
  if (dir === 'random') dir = Math.random() < 0.5 ? 'en2ja' : 'ja2en';
  let clozeText = null;
  if (dir === 'cloze') {
    clozeText = makeClozeSentence(w.example, w.word);
    if (!clozeText) dir = 'en2ja';
  }
  quiz.currentDirection = dir;

  const total = quiz.questions.length;
  const progText = document.getElementById('quiz-progress-text');
  const progFill = document.getElementById('quiz-progress-fill');
  const streakText = document.getElementById('quiz-streak-text');
  if (progText) progText.textContent = `${quiz.index + 1} / ${total}`;
  if (progFill) progFill.style.width = `${(quiz.index / total) * 100}%`;
  if (streakText) streakText.textContent = quiz.streak >= 2 ? `${quiz.streak}連続正解中` : '';

  const idEl = document.getElementById('quiz-word-id');
  const statEl = document.getElementById('quiz-word-stat');
  const modeBadge = document.getElementById('quiz-mode-badge');
  const revBadge = document.getElementById('quiz-review-badge');
  const pracBadge = document.getElementById('quiz-practice-badge');
  const qText = document.getElementById('quiz-question-text');
  const speakBtn = document.getElementById('btn-quiz-speak');
  const speakLbl = document.getElementById('btn-quiz-speak-label');
  const passWrap = document.getElementById('pass-btn-wrap');

  if (idEl) idEl.textContent = `No.${w.id}`;
  if (statEl) statEl.textContent = formatStatShort(w.id);
  if (revBadge) revBadge.classList.toggle('hidden', !quiz.isReviewMode);
  if (pracBadge) pracBadge.classList.toggle('hidden', !quiz.isPracticeMode);
  if (passWrap) passWrap.classList.remove('hidden');
  const undoWrap = document.getElementById('undo-btn-wrap');
  if (undoWrap) undoWrap.classList.add('hidden');
  const posHintBtn = document.getElementById('btn-quiz-pos-hint');
  if (posHintBtn) {
    posHintBtn.classList.remove('revealed');
    posHintBtn.textContent = '品詞ヒント';
  }

  if (modeBadge) {
    if (dir === 'cloze') { modeBadge.textContent = '例文穴埋め'; modeBadge.classList.remove('hidden'); }
    else if (dir === 'listening') { modeBadge.textContent = 'リスニング'; modeBadge.classList.remove('hidden'); }
    else if (dir === 'writing') { modeBadge.textContent = 'ライティング'; modeBadge.classList.remove('hidden'); }
    else { modeBadge.classList.add('hidden'); }
  }

  if (qText) {
    qText.className = 'quiz-question-text';
    if (dir === 'en2ja') {
      qText.textContent = w.word;
    } else if (dir === 'ja2en' || dir === 'writing') {
      qText.textContent = w.meaning;
      qText.classList.add('ja-mode');
    } else if (dir === 'cloze') {
      qText.textContent = clozeText;
      qText.classList.add('cloze-mode');
    } else if (dir === 'listening') {
      qText.textContent = '音声を聞いて意味を選んでください';
      qText.classList.add('ja-mode');
    }
  }

  // 出題中の発音記号＆語源分割（ネタバレ防止のため英→日のみ表示）
  setQuizPhoneticDisplay(w, dir === 'en2ja');
  setQuizEtymologyDisplay(w, dir === 'en2ja');
  syncQuizPrevButton();

  if (speakBtn) {
    speakBtn.classList.remove('listen-main');
    if (dir === 'en2ja') {
      speakBtn.classList.remove('hidden');
      if (speakLbl) speakLbl.textContent = '発音を聞く';
    } else if (dir === 'listening') {
      speakBtn.classList.remove('hidden');
      speakBtn.classList.add('listen-main');
      if (speakLbl) speakLbl.textContent = 'もう一度聞く';
    } else {
      speakBtn.classList.add('hidden');
    }
  }

  const choicesContainer = document.getElementById('choices-container');
  const writingContainer = document.getElementById('writing-container');
  const isWriting = (dir === 'writing');
  if (choicesContainer) choicesContainer.classList.toggle('hidden', isWriting);
  if (writingContainer) writingContainer.classList.toggle('hidden', !isWriting);

  if (isWriting) {
    const wInput = document.getElementById('input-writing-answer');
    const wSubmit = document.getElementById('btn-writing-submit');
    const wHintBtn = document.getElementById('btn-writing-hint');
    const wExBtn = document.getElementById('btn-writing-ex-hint');
    const wSpeakBtn = document.getElementById('btn-writing-speak-hint');
    const wHintBar = document.getElementById('writing-hint-bar');
    const wExBox = document.getElementById('writing-ex-hint-box');
    const wDiffBox = document.getElementById('writing-diff-box');
    const clozePreview = makeClozeSentence(w.example, w.word);

    if (wInput) {
      wInput.value = '';
      wInput.disabled = false;
      wInput.classList.remove('is-correct', 'is-wrong');
      setTimeout(() => { try { wInput.focus(); } catch (e) {} }, 30);
    }
    if (wSubmit) wSubmit.disabled = false;
    if (wHintBtn) {
      wHintBtn.disabled = false;
      wHintBtn.textContent = 'ヒント（文字数・頭文字）';
    }
    if (wExBtn) {
      wExBtn.disabled = false;
      wExBtn.classList.toggle('hidden', !clozePreview);
      wExBtn.textContent = '例文ヒント';
    }
    if (wSpeakBtn) wSpeakBtn.disabled = false;
    if (wHintBar) { wHintBar.classList.add('hidden'); wHintBar.textContent = ''; }
    if (wExBox) { wExBox.classList.add('hidden'); wExBox.textContent = ''; }
    if (wDiffBox) { wDiffBox.classList.add('hidden'); wDiffBox.innerHTML = ''; }
  } else {
    const listEl = document.getElementById('choices-list');
    if (listEl) {
      const hideIdClass = settings.showChoiceId ? '' : ' hidden';
      listEl.innerHTML = quiz.currentChoices.map((c, idx) => {
        const label = (dir === 'en2ja' || dir === 'listening') ? c.meaning : c.word;
        return `<button type="button" class="choice-btn" data-choice-id="${c.id}">
          <span class="choice-num">${idx + 1}</span>
          <span class="choice-id-tag${hideIdClass}">No.${c.id}</span>
          <span>${escapeHtml(label)}</span>
          <span class="choice-mark" aria-hidden="true"></span>
        </button>`;
      }).join('');
    }
  }

  const fb = document.getElementById('quiz-feedback');
  if (fb) fb.classList.add('hidden');

  updateMemoryUI();
  persistQuizSession();
  resetQuizTimerForQuestion(dir);

  if (dir === 'listening') {
    const qIdx = quiz.index;
    const qId = w.id;
    speakEnglish(w.word, true, () => {
      if (quiz && !quiz.answered && quiz.index === qIdx && quiz.questions[qIdx] && quiz.questions[qIdx].id === qId && quiz.currentDirection === 'listening') {
        startQuizTimerCountdown();
      }
    });
  } else if (settings.autoSpeak && dir === 'en2ja') {
    speakEnglish(w.word, false);
  }
}

function handleAnswer(choiceId, isPass, writingInput) {
  if (!quiz || quiz.answered) return;
  freezeQuizTimerOnAnswer();
  ensureAudioContext();

  const target = quiz.questions[quiz.index];
  const isWriting = (quiz.currentDirection === 'writing');
  const status = isPass
    ? 'pass'
    : (isWriting
      ? (isWritingAnswerCorrect(writingInput, target.word) ? 'correct' : 'wrong')
      : (choiceId === target.id ? 'correct' : 'wrong'));
  const isCorrect = (status === 'correct');
  const rawResponseMs = quiz.questionShownAt ? Math.min(60000, Math.max(0, Date.now() - quiz.questionShownAt)) : null;
  let responseMs = isWriting ? null : rawResponseMs;
  if (!isWriting && quiz.timerExpired) {
    const minSlowMs = getInstantThresholdMs() + 100;
    responseMs = typeof responseMs === 'number' ? Math.max(responseMs, minSlowMs) : minSlowMs;
  }
  const isSlowAnswer = !isWriting && isCorrect && typeof responseMs === 'number' && responseMs > getInstantThresholdMs();

  // 取り消し（巻き戻し）用スナップショットを保存
  const todayKey = formatDateKey(new Date());
  const prevStat = stats[target.id] ? Object.assign({}, stats[target.id]) : null;
  const hadDaily = Object.prototype.hasOwnProperty.call(dailyLog, todayKey);
  const qTextEl = document.getElementById('quiz-question-text');
  quiz.undoSnapshot = {
    index: quiz.index,
    wordId: target.id,
    hadStat: !!prevStat,
    prevStat: prevStat,
    todayKey: todayKey,
    hadDaily: hadDaily,
    prevDailyVal: hadDaily ? dailyLog[todayKey] : 0,
    prevReviewIds: reviewIds.slice(),
    prevCorrectCount: quiz.correctCount,
    prevStreak: quiz.streak,
    prevResultsLen: quiz.results.length,
    prevQuestionText: qTextEl ? qTextEl.textContent : '',
    prevQuestionClass: qTextEl ? qTextEl.className : 'quiz-question-text',
    prevWritingInput: isWriting ? String(writingInput || '') : '',
    wasEn2Ja: quiz.currentDirection === 'en2ja'
  };
  if (!Array.isArray(quiz.stepHistory)) quiz.stepHistory = [];
  quiz.stepHistory.push(Object.assign({}, quiz.undoSnapshot));

  quiz.answered = true;
  quiz.lastChoiceId = isPass ? null : choiceId;
  quiz.lastStatus = status;
  quiz.lastResponseMs = responseMs;
  quiz.lastWritingInput = isWriting ? String(writingInput || '') : '';
  quiz.memoryHidden = false;
  updateMemoryUI();

  const passWrap = document.getElementById('pass-btn-wrap');
  if (passWrap) passWrap.classList.add('hidden');
  const undoWrap = document.getElementById('undo-btn-wrap');
  if (undoWrap) undoWrap.classList.remove('hidden');

  if (quiz.currentDirection === 'listening') {
    const qText = document.getElementById('quiz-question-text');
    if (qText) {
      qText.className = 'quiz-question-text';
      qText.textContent = target.word;
    }
  }
  // 回答後はどの形式でも発音記号＆語源分割を表示
  setQuizPhoneticDisplay(target, true);
  setQuizEtymologyDisplay(target, true);
  syncQuizPrevButton();

  if (isCorrect) {
    quiz.correctCount += 1;
    quiz.streak += 1;
  } else {
    quiz.streak = 0;
  }

  // 練習モードでない場合のみ、成績・復習リスト・日別ログへ記録
  if (!quiz.isPracticeMode) {
    const s = getWordStat(target.id);
    s.attempts += 1;
    s.lastAnsweredAt = Date.now();
    if (isWriting) {
      delete s.lastResponseMs;
      s.lastMode = 'writing';
    } else if (typeof responseMs === 'number') {
      s.lastResponseMs = responseMs;
      s.lastMode = quiz.currentDirection;
    }
    if (isCorrect) {
      s.correct += 1;
      s.streak += 1;
      if (typeof responseMs === 'number') {
        if (typeof s.bestResponseMs !== 'number' || responseMs < s.bestResponseMs) {
          s.bestResponseMs = responseMs;
        }
      }
      if (reviewIds.includes(target.id)) {
        reviewIds = reviewIds.filter(id => id !== target.id);
        storageSet(KEYS.REVIEW, reviewIds);
      }
    } else {
      s.streak = 0;
      if (!reviewIds.includes(target.id)) {
        reviewIds.push(target.id);
        storageSet(KEYS.REVIEW, reviewIds);
      }
    }
    stats[target.id] = s;
    storageSet(KEYS.STATS, stats);
    recordDailyAnswer();
  }

  quiz.results.push({ word: target, status, responseMs, quizDir: quiz.currentDirection });
  persistQuizSession();

  if (isCorrect) {
    const isMilestone = (quiz.streak > 0 && quiz.streak % 5 === 0);
    playSoundCorrect(quiz.streak);
    if (isMilestone) showToast(`${quiz.streak}連続正解！`, true);
  } else {
    playSoundWrong();
  }

  const streakText = document.getElementById('quiz-streak-text');
  if (streakText) streakText.textContent = quiz.streak >= 2 ? `${quiz.streak}連続正解中` : '';

  if (isWriting) {
    const wInput = document.getElementById('input-writing-answer');
    const wSubmit = document.getElementById('btn-writing-submit');
    const wHintBtn = document.getElementById('btn-writing-hint');
    const wExBtn = document.getElementById('btn-writing-ex-hint');
    const wDiffBox = document.getElementById('writing-diff-box');
    if (wInput) {
      wInput.disabled = true;
      wInput.blur();
      wInput.classList.toggle('is-correct', isCorrect);
      wInput.classList.toggle('is-wrong', !isCorrect);
    }
    if (wSubmit) wSubmit.disabled = true;
    if (wHintBtn) wHintBtn.disabled = true;
    if (wExBtn) wExBtn.disabled = true;
    if (wDiffBox) {
      const phHtml = renderPhoneticInlineHtml(target);
      const userRow = isPass
        ? `<div class="writing-diff-row"><div><span class="writing-diff-label">あなたの回答</span><span class="writing-diff-word" style="color:var(--text-muted);">（パス）</span></div></div>`
        : (!isCorrect
          ? `<div class="writing-diff-row"><div><span class="writing-diff-label">あなたの回答</span><span class="writing-diff-word">${renderWritingDiffHtml(writingInput, target.word)}</span></div></div>`
          : '');
      wDiffBox.innerHTML = `
        ${userRow}
        <div class="writing-diff-row">
          <div>
            <span class="writing-diff-label">正解</span>
            <span class="writing-diff-word diff-ok">${escapeHtml(target.word)}</span>${phHtml}
          </div>
          <button type="button" class="icon-btn" data-speak-btn="${escapeHtml(target.word)}" aria-label="発音" style="width:32px;height:32px;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
          </button>
        </div>
      `;
      wDiffBox.classList.remove('hidden');
    }
  } else {
    document.querySelectorAll('#choices-list .choice-btn').forEach(btn => {
      const cid = Number(btn.dataset.choiceId);
      const mark = btn.querySelector('.choice-mark');
      const idTag = btn.querySelector('.choice-id-tag');
      if (idTag) idTag.classList.remove('hidden');
      btn.disabled = true;
      if (cid === target.id) {
        btn.classList.add('is-correct');
        if (mark) mark.textContent = '○';
      } else if (!isPass && cid === choiceId && !isCorrect) {
        btn.classList.add('is-wrong');
        if (mark) mark.textContent = '×';
      }
    });
  }

  const progFill = document.getElementById('quiz-progress-fill');
  if (progFill) progFill.style.width = `${((quiz.index + 1) / quiz.questions.length) * 100}%`;

  if (settings.smartMode && isCorrect) {
    if (isSlowAnswer) {
      const secTxt = formatResponseSec(responseMs);
      showToast(settings.requireInstantForAcquired ? `悩んで正解（${secTxt}・未習得）` : `悩んで正解（${secTxt}）`);
    }
    const delay = Number(settings.smartDelay) || 500;
    smartTimer = setTimeout(() => {
      smartTimer = null;
      goNextQuestion();
    }, delay);
    return;
  }

  showFeedback(target, status);
}

function rollbackAnswerSnapshot(snap) {
  if (!snap || !quiz) return;
  if (!quiz.isPracticeMode) {
    if (snap.hadStat) {
      stats[snap.wordId] = snap.prevStat;
    } else {
      delete stats[snap.wordId];
    }
    storageSet(KEYS.STATS, stats);

    if (snap.hadDaily) {
      dailyLog[snap.todayKey] = snap.prevDailyVal;
    } else {
      delete dailyLog[snap.todayKey];
    }
    storageSet(KEYS.DAILY_LOG, dailyLog);

    reviewIds = snap.prevReviewIds;
    storageSet(KEYS.REVIEW, reviewIds);
  }

  quiz.correctCount = snap.prevCorrectCount;
  quiz.streak = snap.prevStreak;
  quiz.results = quiz.results.slice(0, snap.prevResultsLen);
}

function undoLastAnswer() {
  if (!quiz || !quiz.answered || !quiz.undoSnapshot) return;
  clearTimeout(smartTimer);
  smartTimer = null;

  const snap = quiz.undoSnapshot;
  quiz.undoSnapshot = null;
  if (Array.isArray(quiz.stepHistory) && quiz.stepHistory.length > 0 && quiz.stepHistory[quiz.stepHistory.length - 1].index === quiz.index) {
    quiz.stepHistory.pop();
  }

  rollbackAnswerSnapshot(snap);
  quiz.answered = false;
  quiz.lastChoiceId = null;
  quiz.lastStatus = null;
  quiz.lastResponseMs = null;
  quiz.questionShownAt = Date.now();
  quiz.synExpanded = false;
  quiz.memoryHidden = false;

  const total = quiz.questions.length;
  const progFill = document.getElementById('quiz-progress-fill');
  const streakText = document.getElementById('quiz-streak-text');
  const statEl = document.getElementById('quiz-word-stat');
  if (progFill) progFill.style.width = `${(quiz.index / total) * 100}%`;
  if (streakText) streakText.textContent = quiz.streak >= 2 ? `${quiz.streak}連続正解中` : '';
  if (statEl) statEl.textContent = formatStatShort(snap.wordId);

  const qText = document.getElementById('quiz-question-text');
  if (qText) {
    qText.className = snap.prevQuestionClass;
    qText.textContent = snap.prevQuestionText;
  }

  const curWord = quiz.questions[quiz.index];
  setQuizPhoneticDisplay(curWord, !!snap.wasEn2Ja);
  setQuizEtymologyDisplay(curWord, !!snap.wasEn2Ja);
  syncQuizPrevButton();

  if (quiz.currentDirection === 'writing') {
    const wInput = document.getElementById('input-writing-answer');
    const wSubmit = document.getElementById('btn-writing-submit');
    const wHintBtn = document.getElementById('btn-writing-hint');
    const wExBtn = document.getElementById('btn-writing-ex-hint');
    const wDiffBox = document.getElementById('writing-diff-box');
    if (wInput) {
      wInput.disabled = false;
      wInput.classList.remove('is-correct', 'is-wrong');
      wInput.value = snap.prevWritingInput || '';
      setTimeout(() => { try { wInput.focus(); } catch (e) {} }, 20);
    }
    if (wSubmit) wSubmit.disabled = false;
    if (wHintBtn) wHintBtn.disabled = false;
    if (wExBtn) wExBtn.disabled = false;
    if (wDiffBox) { wDiffBox.classList.add('hidden'); wDiffBox.innerHTML = ''; }
  } else {
    document.querySelectorAll('#choices-list .choice-btn').forEach(btn => {
      btn.disabled = false;
      btn.classList.remove('is-correct', 'is-wrong');
      const mark = btn.querySelector('.choice-mark');
      if (mark) mark.textContent = '';
      const idTag = btn.querySelector('.choice-id-tag');
      if (idTag) idTag.classList.toggle('hidden', !settings.showChoiceId);
    });
  }

  const fb = document.getElementById('quiz-feedback');
  if (fb) fb.classList.add('hidden');
  const undoWrap = document.getElementById('undo-btn-wrap');
  if (undoWrap) undoWrap.classList.add('hidden');
  const passWrap = document.getElementById('pass-btn-wrap');
  if (passWrap) passWrap.classList.remove('hidden');

  updateMemoryUI();
  persistQuizSession();
  resetQuizTimerForQuestion(quiz.currentDirection);
  if (quiz.currentDirection === 'listening') {
    const qIdx = quiz.index;
    const qId = curWord.id;
    speakEnglish(curWord.word, false, () => {
      if (quiz && !quiz.answered && quiz.index === qIdx && quiz.questions[qIdx] && quiz.questions[qIdx].id === qId && quiz.currentDirection === 'listening') {
        startQuizTimerCountdown();
      }
    });
  }
  showToast('直前の回答を取り消しました');
}

function syncFeedbackQuickButtons(targetId) {
  const bFuzzy = document.getElementById('btn-fb-fuzzy');
  const bBm = document.getElementById('btn-fb-bookmark');
  const bMaster = document.getElementById('btn-fb-mastered');
  const bNote = document.getElementById('btn-fb-note-toggle');

  const isRev = reviewIds.includes(targetId);
  const isBm = bookmarkedIds.includes(targetId);
  const isMas = masteredIds.includes(targetId);
  const hasNote = !!notes[targetId];

  if (bFuzzy) {
    bFuzzy.classList.toggle('active-flag', isRev);
    bFuzzy.textContent = isRev ? '✓ 復習リスト登録中' : 'あやふや（復習に入れる）';
  }
  if (bBm) {
    bBm.classList.toggle('active-flag', isBm);
    bBm.textContent = isBm ? '★ ブックマーク済' : '☆ ブックマーク';
  }
  if (bMaster) {
    bMaster.classList.toggle('active-flag', isMas);
    bMaster.textContent = isMas ? '✓ 覚えた（除外中）' : '覚えた（除外）';
  }
  if (bNote) {
    bNote.classList.toggle('active-flag', hasNote);
    bNote.textContent = hasNote ? '✎ メモあり' : '✎ マイメモ';
  }
}

function showFeedback(target, status) {
  const fb = document.getElementById('quiz-feedback');
  const judge = document.getElementById('feedback-judge');
  const statLatest = document.getElementById('feedback-stat-latest');
  const exEn = document.getElementById('feedback-example-en');
  const exJa = document.getElementById('feedback-example-ja');
  const choicesList = document.getElementById('feedback-choices-list');
  const nextBtn = document.getElementById('btn-quiz-next');
  const noteBox = document.getElementById('fb-note-box');
  const noteInput = document.getElementById('fb-note-input');

  if (judge) {
    judge.className = 'judge-banner ' + status;
    const ms = quiz ? quiz.lastResponseMs : null;
    const secTxt = formatResponseSec(ms);
    let label = '× 不正解';
    if (status === 'correct') {
      if (quiz && quiz.currentDirection === 'writing') {
        label = '○ 正解（時間制限なし）';
      } else if (typeof ms === 'number') {
        const isSlow = ms > getInstantThresholdMs();
        label = isSlow ? `○ 悩んで正解（${secTxt}）` : `○ 即答（${secTxt}）`;
      } else {
        label = '○ 正解';
      }
    } else if (status === 'pass') {
      label = (quiz && quiz.isPracticeMode) ? '— パス（練習・記録なし）' : '— パス（復習に追加）';
    }
    judge.innerHTML = `<span>${label}</span><span style="font-size:14px;text-align:right;">${escapeHtml(target.word)}${renderPhoneticInlineHtml(target)}</span>`;
  }
  if (statLatest) {
    statLatest.textContent = (quiz && quiz.isPracticeMode)
      ? `練習中（履歴保存なし）・累計 ${formatStatShort(target.id)}`
      : `累計 ${formatStatShort(target.id)}`;
  }
  if (exEn) exEn.textContent = target.example || '（例文なし）';
  if (exJa) exJa.textContent = target.exampleJa || '';

  if (noteBox) noteBox.classList.add('hidden');
  if (noteInput) noteInput.value = notes[target.id] || '';
  syncFeedbackQuickButtons(target.id);

  const choicesSec = document.getElementById('feedback-choices-section');
  const isWritingFb = quiz && quiz.currentDirection === 'writing';
  if (choicesSec) choicesSec.classList.toggle('hidden', isWritingFb);

  if (choicesList && !isWritingFb) {
    const trapSet = quiz.currentConfusableIds || new Set();
    choicesList.innerHTML = quiz.currentChoices.map(c => {
      const isTarget = c.id === target.id;
      const isTrap = !isTarget && trapSet.has(c.id);
      const trapTag = isTrap
        ? `<span class="trap-choice-badge" title="スペルが似た引っかけ選択肢">≠ スペル注意</span>`
        : '';
      return `<div class="choice-review-item${isTarget ? ' target' : ''}${isTrap ? ' is-confusable-trap' : ''}" data-speak="${escapeHtml(c.word)}">
        <div style="min-width:0;flex:1;">
          <div class="cr-word">${isTarget ? '○ ' : ''}<span class="vocab-id">No.${c.id}</span>${escapeHtml(c.word)}${renderPhoneticInlineHtml(c)}<span class="cr-pos">${escapeHtml(c.pos)}</span>${trapTag}</div>
          <div class="cr-meaning">${escapeHtml(c.meaning)}</div>
        </div>
        <button type="button" class="icon-btn" data-speak-btn="${escapeHtml(c.word)}" aria-label="発音" style="width:32px;height:32px;flex-shrink:0;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
        </button>
      </div>`;
    }).join('');
  }

  const etySec = document.getElementById('feedback-etymology-section');
  const etyBody = document.getElementById('feedback-etymology-body');
  if (etySec && etyBody) {
    const etyHtml = renderEtymologyDetailHtml(target);
    if (etyHtml) {
      etyBody.innerHTML = etyHtml;
      etySec.classList.remove('hidden');
    } else {
      etyBody.innerHTML = '';
      etySec.classList.add('hidden');
    }
  }

  renderFeedbackSynonyms(target);

  if (nextBtn) {
    nextBtn.textContent = (quiz.index + 1 >= quiz.questions.length) ? '結果を見る' : '次の問題へ';
  }
  if (fb) fb.classList.remove('hidden');

  if (settings.autoSpeak && (quiz.currentDirection === 'ja2en' || quiz.currentDirection === 'cloze' || quiz.currentDirection === 'writing')) {
    speakEnglish(target.word, false);
  }
}

function renderFeedbackSynonyms(target) {
  const sec = document.getElementById('feedback-syn-section');
  const title = document.getElementById('feedback-syn-title');
  const list = document.getElementById('feedback-syn-list');
  const moreBtn = document.getElementById('btn-feedback-syn-more');
  const relSec = document.getElementById('feedback-rel-section');

  if (sec && list && moreBtn) {
    const syns = getSynonymsForWord(target);
    if (syns.length === 0) {
      sec.classList.add('hidden');
    } else {
      sec.classList.remove('hidden');
      if (title) title.textContent = `≒ 類義語（${syns.length}件）`;

      const visible = (syns.length >= 6 && !quiz.synExpanded) ? syns.slice(0, 5) : syns;
      list.innerHTML = visible.map(sw => `
        <div class="syn-item" data-rel-word-id="${sw.id}" data-rel-ctx="feedback">
          <div style="min-width:0;flex:1;">
            <div class="cr-word"><span class="vocab-id">No.${sw.id}</span>${escapeHtml(sw.word)}${renderPhoneticInlineHtml(sw)}<span class="cr-pos">${escapeHtml(sw.pos)}</span></div>
            <div class="cr-meaning">${escapeHtml(sw.meaning)}</div>
          </div>
          <button type="button" class="icon-btn" data-speak-btn="${escapeHtml(sw.word)}" aria-label="発音" style="width:30px;height:30px;flex-shrink:0;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
          </button>
        </div>
      `).join('');

      if (syns.length >= 6) {
        moreBtn.classList.remove('hidden');
        moreBtn.textContent = quiz.synExpanded ? '折りたたむ' : `すべて表示（全${syns.length}件）`;
      } else {
        moreBtn.classList.add('hidden');
      }
    }
  }

  if (relSec) {
    const relHtml = (typeof renderWordRelationPanelsHtml === 'function')
      ? renderWordRelationPanelsHtml(target, { includeSynonyms: false, context: 'feedback' })
      : '';
    if (relHtml) {
      relSec.innerHTML = relHtml;
      relSec.classList.remove('hidden');
    } else {
      relSec.innerHTML = '';
      relSec.classList.add('hidden');
    }
  }
}

function goPrevQuestion() {
  if (!quiz || quiz.index <= 0) {
    showToast('最初の問題です');
    return;
  }
  clearTimeout(smartTimer);
  smartTimer = null;
  stopQuizTimer();

  // 今の問題をすでに回答済みなら、まず今の問題の記録も巻き戻す
  if (quiz.answered && quiz.undoSnapshot) {
    const curSnap = quiz.undoSnapshot;
    quiz.undoSnapshot = null;
    if (Array.isArray(quiz.stepHistory) && quiz.stepHistory.length > 0 && quiz.stepHistory[quiz.stepHistory.length - 1].index === quiz.index) {
      quiz.stepHistory.pop();
    }
    rollbackAnswerSnapshot(curSnap);
  }

  // 1つ前の問題へ戻る
  quiz.index -= 1;

  // 1つ前の問題の回答スナップショットがあれば完全ロールバックして解き直し可能にする
  if (Array.isArray(quiz.stepHistory) && quiz.stepHistory.length > 0 && quiz.stepHistory[quiz.stepHistory.length - 1].index === quiz.index) {
    const prevSnap = quiz.stepHistory.pop();
    rollbackAnswerSnapshot(prevSnap);
  } else if (quiz.results.length > quiz.index) {
    const removed = quiz.results.pop();
    if (removed && removed.status === 'correct' && quiz.correctCount > 0) {
      quiz.correctCount -= 1;
    }
    quiz.streak = 0;
  }

  renderQuestion();
  showToast(`前の問題（${quiz.index + 1}問目）に戻りました`);
}

function goNextQuestion() {
  if (!quiz) return;
  if (quiz.index + 1 < quiz.questions.length) {
    quiz.index += 1;
    renderQuestion();
  } else {
    finishQuiz();
  }
}

function getResultCategory(r) {
  if (r.status !== 'correct') return 'wrong';
  if (r.quizDir === 'writing') return 'instant';
  if (typeof r.responseMs === 'number' && r.responseMs > getInstantThresholdMs()) {
    return 'slow';
  }
  return 'instant';
}

function renderResultItems() {
  const listEl = document.getElementById('result-items-list');
  if (!listEl || !quiz) return;

  const thresholdSec = Number(settings.instantThresholdSec) || 3;
  const groups = { wrong: [], slow: [], instant: [] };

  quiz.results.forEach((r, idx) => {
    const cat = getResultCategory(r);
    groups[cat].push({ item: r, idx });
  });

  // 遅め正解は時間がかかった順（悩んだ順）に並べる
  groups.slow.sort((a, b) => (b.item.responseMs || 0) - (a.item.responseMs || 0));

  const isWritingSession = quiz.quizType === 'writing' || (quiz.results.length > 0 && quiz.results.every(r => r.quizDir === 'writing'));
  const summaryHtml = isWritingSession
    ? `<div class="result-summary-row">
        <span class="result-summary-pill is-wrong">× 間違い・パス ${groups.wrong.length}</span>
        <span class="result-summary-pill is-instant">○ 正解（時間制限なし） ${groups.instant.length}</span>
      </div>`
    : `<div class="result-summary-row">
        <span class="result-summary-pill is-wrong">× 間違い・パス ${groups.wrong.length}</span>
        <span class="result-summary-pill is-slow">△ ${thresholdSec}秒超え正解 ${groups.slow.length}</span>
        <span class="result-summary-pill is-instant">○ 即答正解 ${groups.instant.length}</span>
      </div>`;

  const groupMeta = [
    { key: 'wrong',   title: '× 間違えた・パスした問題', cls: 'is-wrong' },
    { key: 'slow',    title: `△ 即答時間（${thresholdSec}秒）を過ぎて正解`, cls: 'is-slow' },
    { key: 'instant', title: isWritingSession ? '○ 正解した問題（時間制限なし）' : `○ 即答で正解（${thresholdSec}秒以内）`, cls: 'is-instant' }
  ];

  const renderCard = (r, cat, cls) => {
    const w = r.word;
    const symbol = cat === 'wrong' ? (r.status === 'pass' ? '—' : '×') : (cat === 'slow' ? '△' : '○');
    const secTxt = (r.quizDir !== 'writing' && typeof r.responseMs === 'number') ? formatResponseSec(r.responseMs) : '';
    const statusLabel = cat === 'wrong'
      ? (r.status === 'pass' ? 'パス' : '不正解')
      : (cat === 'slow' ? '遅め正解' : (r.quizDir === 'writing' ? '正解' : '即答'));
    const badgeText = secTxt ? `${statusLabel} ${secTxt}` : statusLabel;

    const isRev = reviewIds.includes(w.id);
    const isBm = bookmarkedIds.includes(w.id);
    const isMas = masteredIds.includes(w.id);
    const isMasked = !!(quiz.resultHiddenMeaningIds && quiz.resultHiddenMeaningIds.has(w.id));

    return `<div class="result-item-card ${cls}" id="result-item-${w.id}">
      <div class="result-item-top">
        <div class="result-item-main" data-toggle-res-meaning="${w.id}" role="button" tabindex="0" aria-pressed="${isMasked ? 'true' : 'false'}" aria-label="${escapeHtml(w.word)}の日本語訳の表示を切替">
          <div class="cr-word">
            <span class="res-symbol ${cls}">${symbol}</span>
            <span class="res-word-text ${cls}">${escapeHtml(w.word)}</span>${renderPhoneticInlineHtml(w)}
            <span class="cr-pos">${escapeHtml(w.pos)}</span>
            <span class="res-status-badge ${cls}">${badgeText}</span>
          </div>
          <div class="res-meaning-box${isMasked ? ' is-masked' : ''}" data-res-meaning-box="${w.id}">
            <span class="res-meaning-text">${escapeHtml(w.meaning)}<span class="res-meaning-stat">（累計 ${formatStatShort(w.id)}）</span></span>
            <span class="res-meaning-mask-label" aria-hidden="true">タップで日本語訳を表示</span>
          </div>
        </div>
        <button type="button" class="icon-btn" data-speak-btn="${escapeHtml(w.word)}" aria-label="発音" style="width:32px;height:32px;flex-shrink:0;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
        </button>
      </div>
      <div class="result-item-flags">
        <button type="button" class="btn-sm${isRev ? ' active-flag' : ''}" data-res-flag="review" data-id="${w.id}">${isRev ? '✓ 復習中' : 'あやふや'}</button>
        <button type="button" class="btn-sm${isBm ? ' active-flag' : ''}" data-res-flag="bookmark" data-id="${w.id}">${isBm ? '★ 登録済' : '☆ ★'}</button>
        <button type="button" class="btn-sm${isMas ? ' active-flag' : ''}" data-res-flag="mastered" data-id="${w.id}">${isMas ? '✓ 覚えた' : '覚えた'}</button>
        <button type="button" class="btn-sm res-jump-btn" data-jump-vocab="${w.id}" aria-label="${escapeHtml(w.word)}を単語帳で見る">単語帳 No.${w.id} →</button>
      </div>
    </div>`;
  };

  let bodyHtml = '';
  groupMeta.forEach(g => {
    const arr = groups[g.key];
    if (arr.length === 0) return;
    bodyHtml += `<div class="result-group-header ${g.cls}">${g.title}（${arr.length}問）</div>`;
    bodyHtml += arr.map(x => renderCard(x.item, g.key, g.cls)).join('');
  });

  const tapHintHtml = '<div class="result-tap-hint">単語タップで日本語訳を隠す／再表示</div>';
  listEl.innerHTML = summaryHtml + tapHintHtml + bodyHtml;
}

function finishQuiz() {
  if (!quiz) return;
  stopQuizTimer();
  if (!quiz.resultHiddenMeaningIds) quiz.resultHiddenMeaningIds = new Set();
  else quiz.resultHiddenMeaningIds.clear();
  const durationSec = Math.max(1, quiz.elapsedBaseSec + Math.round((Date.now() - quiz.sessionStartedAt) / 1000));
  const total = quiz.questions.length;
  const rate = Math.round((quiz.correctCount / total) * 100);

  if (!quiz.isPracticeMode) {
    clearQuizSession();
  }
  resultJumpReturn = null;

  if (!quiz.isPracticeMode) {
    historyList.unshift({
      id: Date.now(),
      date: new Date().toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      label: quiz.label,
      correct: quiz.correctCount,
      total,
      rate,
      durationSec
    });
    if (historyList.length > 200) historyList = historyList.slice(0, 200);
    storageSet(KEYS.HISTORY, historyList);
  }

  const lbl = document.getElementById('result-label');
  const score = document.getElementById('result-score');
  const rateEl = document.getElementById('result-rate');
  const durEl = document.getElementById('result-duration');
  const wrongBtn = document.getElementById('btn-result-review-wrong');
  const wrongSlowBtn = document.getElementById('btn-result-review-wrong-slow');

  if (lbl) {
    lbl.textContent = quiz.isPracticeMode
      ? `${quiz.label}（練習モード・履歴保存なし）`
      : quiz.label;
  }
  if (score) score.textContent = `${quiz.correctCount} / ${total}`;
  if (rateEl) rateEl.textContent = `正答率 ${rate}%`;
  if (durEl) durEl.textContent = `所要時間 ${formatDuration(durationSec)}`;

  const wrongWords = quiz.results.filter(r => r.status !== 'correct').map(r => r.word);
  const slowWords = quiz.results.filter(r => getResultCategory(r) === 'slow').map(r => r.word);

  if (wrongBtn) {
    wrongBtn.classList.toggle('hidden', wrongWords.length === 0);
    wrongBtn.textContent = `このセットの間違いだけ復習（${wrongWords.length}語）`;
  }

  if (wrongSlowBtn) {
    wrongSlowBtn.classList.toggle('hidden', slowWords.length === 0);
    if (slowWords.length > 0) {
      if (wrongWords.length > 0) {
        wrongSlowBtn.textContent = `間違い＋遅め正解をまとめて復習（${wrongWords.length + slowWords.length}語）`;
      } else {
        wrongSlowBtn.textContent = `このセットの遅め正解だけ復習（${slowWords.length}語）`;
      }
    }
  }

  renderResultItems();
  showView('view-result');
}

let jumpHighlightTimer = null;
function pulseHighlightElement(el) {
  if (!el) return;
  if (jumpHighlightTimer) {
    clearTimeout(jumpHighlightTimer);
    jumpHighlightTimer = null;
  }
  document.querySelectorAll('.jump-highlight').forEach(x => x.classList.remove('jump-highlight'));
  void el.offsetWidth; // アニメーション再トリガー用リフロー
  el.classList.add('jump-highlight');
  jumpHighlightTimer = setTimeout(() => {
    el.classList.remove('jump-highlight');
    jumpHighlightTimer = null;
  }, 2400);
}

function jumpFromResultToVocab(wordId) {
  const id = Number(wordId);
  const target = words.find(w => w.id === id);
  if (!target) {
    showToast('この単語は単語帳に見つかりませんでした');
    return;
  }

  const currentScroll = window.scrollY || window.pageYOffset || 0;
  const prevState = (resultJumpReturn && resultJumpReturn.active && resultJumpReturn.prevVocabState)
    ? resultJumpReturn.prevVocabState
    : Object.assign({}, vocabState, { hiddenMeaningIds: new Set(vocabState.hiddenMeaningIds) });

  resultJumpReturn = {
    active: true,
    scrollY: currentScroll,
    wordId: id,
    prevVocabState: prevState
  };

  // 対象単語の100語レベルを番号順・フィルタ解除で開いて確実に表示
  const targetLevel = Math.max(0, Math.floor((id - 1) / 100));
  vocabState.search = '';
  vocabState.pos = 'all';
  vocabState.flag = 'all';
  vocabState.sort = 'id-asc';
  vocabState.level = String(targetLevel);

  const { filtered } = getVocabFilteredList();
  const targetIdx = filtered.findIndex(w => w.id === id);
  vocabState.limit = Math.max(100, targetIdx >= 0 ? targetIdx + 10 : 100);

  renderVocab();
  showView('view-vocab', true);

  setTimeout(() => {
    const card = document.getElementById(`vocab-card-${id}`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      pulseHighlightElement(card);
    } else {
      window.scrollTo(0, 0);
    }
  }, 60);
}

function returnFromVocabToResult() {
  if (!resultJumpReturn || !quiz) {
    resultJumpReturn = null;
    syncResultReturnBar('view-home');
    renderHome();
    showView('view-home');
    return;
  }

  const backScrollY = Number(resultJumpReturn.scrollY) || 0;
  const backWordId = resultJumpReturn.wordId;
  if (resultJumpReturn.prevVocabState) {
    vocabState = Object.assign({}, resultJumpReturn.prevVocabState, {
      hiddenMeaningIds: new Set(resultJumpReturn.prevVocabState.hiddenMeaningIds || [])
    });
  }
  resultJumpReturn = null;

  renderResultItems();
  showView('view-result', true);

  const restoreScroll = () => {
    window.scrollTo(0, backScrollY);
  };
  restoreScroll();
  setTimeout(() => {
    restoreScroll();
    const row = document.getElementById(`result-item-${backWordId}`);
    if (row) pulseHighlightElement(row);
  }, 60);
}
