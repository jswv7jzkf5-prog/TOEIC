'use strict';

/* app_modes.js : フラッシュカード・聞き流しモード */

/* =========================================================
   12. 高速フラッシュカード（2択仕分け）
   ========================================================= */
function startFlashcard(customPool) {
  ensureAudioContext();
  const pool = customPool || getFilteredWordsForHome().pool;
  if (!pool || pool.length === 0) return;

  const ordered = sortWordsForQuiz(pool);
  const reqCnt = Math.max(1, Math.floor(Number(settings.questionCount) || 10));
  const count = customPool
    ? ordered.length
    : (settings.questionCount === 'all' ? ordered.length : Math.min(reqCnt, ordered.length));

  fc = {
    cards: ordered.slice(0, count),
    index: 0,
    revealed: false,
    pausedForReview: false,
    okCount: 0,
    ngCount: 0,
    streak: 0,
    ngCards: [],
    isReviewMode: (settings.mode === 'level' && settings.levelKey === 'review')
  };

  showView('view-flashcard');
  syncQuizTopToggles();
  const playArea = document.getElementById('fc-play-area');
  const doneArea = document.getElementById('fc-done-area');
  if (playArea) playArea.classList.remove('hidden');
  if (doneArea) doneArea.classList.add('hidden');
  renderFlashcard();
}

function syncFlashcardFlags(id) {
  const bBm = document.getElementById('btn-fc-bookmark');
  const bMas = document.getElementById('btn-fc-mastered');
  const isBm = bookmarkedIds.includes(id);
  const isMas = masteredIds.includes(id);
  if (bBm) { bBm.classList.toggle('active-flag', isBm); bBm.textContent = isBm ? '★ ブックマーク済' : '☆ ブックマーク'; }
  if (bMas) { bMas.classList.toggle('active-flag', isMas); bMas.textContent = isMas ? '✓ 完全除外済' : '✓ 完全除外（覚えた）'; }
}

function renderFlashcard() {
  if (!fc) return;
  const w = fc.cards[fc.index];
  fc.revealed = false;
  fc.pausedForReview = false;
  fc.cardShownAt = Date.now();

  const actions2 = document.getElementById('fc-actions-2');
  const nextWrap = document.getElementById('fc-next-wrap');
  if (actions2) actions2.classList.remove('hidden');
  if (nextWrap) nextWrap.classList.add('hidden');

  const total = fc.cards.length;
  const progText = document.getElementById('fc-progress-text');
  const progFill = document.getElementById('fc-progress-fill');
  const streakText = document.getElementById('fc-streak-text');
  if (progText) progText.textContent = `${fc.index + 1} / ${total}`;
  if (progFill) progFill.style.width = `${(fc.index / total) * 100}%`;
  if (streakText) streakText.textContent = fc.streak >= 2 ? `${fc.streak}連続OK` : '';

  const idEl = document.getElementById('fc-word-id');
  const statEl = document.getElementById('fc-word-stat');
  const wordEl = document.getElementById('fc-word-text');
  const hintEl = document.getElementById('fc-tap-hint');
  const backEl = document.getElementById('fc-back');
  const meanEl = document.getElementById('fc-meaning-text');
  const posEl = document.getElementById('fc-pos-text');
  const exBox = document.getElementById('fc-ex-box');
  const exEn = document.getElementById('fc-example-en');
  const exJa = document.getElementById('fc-example-ja');
  const noteView = document.getElementById('fc-note-view');

  if (idEl) idEl.textContent = `No.${w.id}`;
  if (statEl) statEl.textContent = formatStatShort(w.id);
  if (wordEl) wordEl.textContent = w.word;
  const fcPhEl = document.getElementById('fc-phonetic-text');
  if (fcPhEl) {
    const ph = getWordPhonetic(w);
    fcPhEl.dataset.phoneticWord = normalizePhoneticKey(w.word);
    fcPhEl.textContent = ph;
    fcPhEl.classList.toggle('hidden', !ph);
    if (!ph) ensurePhoneticForWord(w);
  }
  if (hintEl) hintEl.classList.remove('hidden');
  if (backEl) backEl.classList.add('hidden');

  if (meanEl) meanEl.textContent = w.meaning;
  if (posEl) posEl.textContent = w.pos;
  if (exBox) exBox.classList.toggle('hidden', !w.example);
  if (exEn) exEn.textContent = w.example || '';
  if (exJa) exJa.textContent = w.exampleJa || '';

  const noteTxt = notes[w.id] || '';
  if (noteView) {
    noteView.classList.toggle('hidden', !noteTxt);
    noteView.textContent = noteTxt ? `✎ ${noteTxt}` : '';
  }

  syncFlashcardFlags(w.id);

  if (settings.autoSpeak) {
    speakEnglish(w.word, false);
  }
}

function revealFlashcard() {
  if (!fc || fc.revealed) return;
  fc.revealed = true;
  const hintEl = document.getElementById('fc-tap-hint');
  const backEl = document.getElementById('fc-back');
  if (hintEl) hintEl.classList.add('hidden');
  if (backEl) backEl.classList.remove('hidden');
}

function goNextFlashcard() {
  if (!fc) return;
  if (fc.index + 1 < fc.cards.length) {
    fc.index += 1;
    renderFlashcard();
  } else {
    const progFill = document.getElementById('fc-progress-fill');
    if (progFill) progFill.style.width = '100%';
    const playArea = document.getElementById('fc-play-area');
    const doneArea = document.getElementById('fc-done-area');
    const doneScore = document.getElementById('fc-done-score');
    const retryNg = document.getElementById('btn-fc-retry-ng');
    if (playArea) playArea.classList.add('hidden');
    if (doneArea) doneArea.classList.remove('hidden');
    if (doneScore) doneScore.textContent = `OK ${fc.okCount}枚 / まだ ${fc.ngCount}枚`;
    if (retryNg) {
      retryNg.classList.toggle('hidden', fc.ngCards.length === 0);
      retryNg.textContent = `「まだ」だけもう一度（${fc.ngCards.length}枚）`;
    }
  }
}

function handleFlashcardAnswer(isOk) {
  if (!fc || fc.pausedForReview) return;
  ensureAudioContext();
  const w = fc.cards[fc.index];
  const responseMs = fc.cardShownAt ? Math.min(60000, Math.max(0, Date.now() - fc.cardShownAt)) : null;
  const s = getWordStat(w.id);
  s.attempts += 1;
  s.lastAnsweredAt = Date.now();
  if (typeof responseMs === 'number') {
    s.lastResponseMs = responseMs;
  }

  if (isOk) {
    s.correct += 1;
    s.streak += 1;
    if (typeof responseMs === 'number') {
      if (typeof s.bestResponseMs !== 'number' || responseMs < s.bestResponseMs) {
        s.bestResponseMs = responseMs;
      }
    }
    fc.okCount += 1;
    fc.streak += 1;
    if (reviewIds.includes(w.id)) {
      reviewIds = reviewIds.filter(id => id !== w.id);
      storageSet(KEYS.REVIEW, reviewIds);
    }
    const isMilestone = (fc.streak > 0 && fc.streak % 5 === 0);
    playSoundCorrect(fc.streak);
    if (isMilestone) showToast(`${fc.streak}連続OK！`, true);
  } else {
    s.streak = 0;
    fc.ngCount += 1;
    fc.streak = 0;
    fc.ngCards.push(w);
    if (!reviewIds.includes(w.id)) {
      reviewIds.push(w.id);
      storageSet(KEYS.REVIEW, reviewIds);
    }
    playSoundWrong();
  }
  stats[w.id] = s;
  storageSet(KEYS.STATS, stats);
  recordDailyAnswer();

  if (isOk) {
    goNextFlashcard();
    return;
  }

  // 「× まだ（復習）」時は裏面を自動展開して一時停止
  fc.pausedForReview = true;
  revealFlashcard();

  const statEl = document.getElementById('fc-word-stat');
  if (statEl) statEl.textContent = formatStatShort(w.id);
  const streakText = document.getElementById('fc-streak-text');
  if (streakText) streakText.textContent = '';
  const progFill = document.getElementById('fc-progress-fill');
  if (progFill) progFill.style.width = `${((fc.index + 1) / fc.cards.length) * 100}%`;

  const actions2 = document.getElementById('fc-actions-2');
  const nextWrap = document.getElementById('fc-next-wrap');
  const nextBtn = document.getElementById('btn-fc-next');
  if (actions2) actions2.classList.add('hidden');
  if (nextWrap) nextWrap.classList.remove('hidden');
  if (nextBtn) nextBtn.textContent = (fc.index + 1 >= fc.cards.length) ? '結果を見る' : '次のカードへ';
}

/* =========================================================
   13. 聞き流しモード（自動再生プレイヤー）
   ========================================================= */
function stopAudioPlayer() {
  audioPlayer.playing = false;
  audioPlayer.token += 1;
  audioPlayer.step = 'idle';
  clearTimeout(audioPlayer.timer);
  audioPlayer.timer = null;
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  const playBtn = document.getElementById('btn-audio-play');
  const badge = document.getElementById('audio-step-badge');
  if (playBtn) playBtn.textContent = '▶ 再生';
  if (badge) badge.textContent = '一時停止中';
}

function startAudioView() {
  const pool = getFilteredWordsForHome().pool;
  if (!pool || pool.length === 0) return;

  let list = pool.slice();
  if (settings.audioShuffle) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  audioPlayer.list = list;
  audioPlayer.index = 0;
  audioPlayer.label = getCurrentRangeLabel();
  stopAudioPlayer();

  showView('view-audio');
  syncAudioSettingsUI();
  renderAudioCard();
}

function syncAudioSettingsUI() {
  const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
  setChk('toggle-audio-ja', settings.audioJa);
  setChk('toggle-audio-ex', settings.audioEx);
  setChk('toggle-audio-shuffle', settings.audioShuffle);
  setChk('toggle-audio-loop', settings.audioLoop);
  document.querySelectorAll('#audio-gap-row .chip').forEach(c => {
    c.classList.toggle('active', Number(c.dataset.gap) === Number(settings.audioGap));
  });
}

function syncAudioFlags(id) {
  const bBm = document.getElementById('btn-audio-bm');
  const bRev = document.getElementById('btn-audio-rev');
  const bMas = document.getElementById('btn-audio-mas');
  const isBm = bookmarkedIds.includes(id);
  const isRev = reviewIds.includes(id);
  const isMas = masteredIds.includes(id);
  if (bBm) { bBm.classList.toggle('active-flag', isBm); bBm.textContent = isBm ? '★ 登録済' : '☆ ブックマーク'; }
  if (bRev) { bRev.classList.toggle('active-flag', isRev); bRev.textContent = isRev ? '✓ 復習中' : '復習に入れる'; }
  if (bMas) { bMas.classList.toggle('active-flag', isMas); bMas.textContent = isMas ? '✓ 覚えた' : '覚えた（除外）'; }
}

function renderAudioCard() {
  if (!audioPlayer.list.length) return;
  const w = audioPlayer.list[audioPlayer.index];
  const total = audioPlayer.list.length;

  const prog = document.getElementById('audio-progress-text');
  const lbl = document.getElementById('audio-label-text');
  const fill = document.getElementById('audio-progress-fill');
  const idEl = document.getElementById('audio-word-id');
  const posEl = document.getElementById('audio-word-pos');
  const wordEl = document.getElementById('audio-word-text');
  const meanEl = document.getElementById('audio-meaning-text');
  const exBox = document.getElementById('audio-ex-box');
  const exEn = document.getElementById('audio-example-en');
  const exJa = document.getElementById('audio-example-ja');

  if (prog) prog.textContent = `${audioPlayer.index + 1} / ${total}`;
  if (lbl) lbl.textContent = audioPlayer.label;
  if (fill) fill.style.width = `${((audioPlayer.index + 1) / total) * 100}%`;
  if (idEl) idEl.textContent = `No.${w.id}`;
  if (posEl) posEl.textContent = w.pos || '';
  if (wordEl) wordEl.textContent = w.word;
  const audioPhEl = document.getElementById('audio-phonetic-text');
  if (audioPhEl) {
    const ph = getWordPhonetic(w);
    audioPhEl.dataset.phoneticWord = normalizePhoneticKey(w.word);
    audioPhEl.textContent = ph;
    audioPhEl.classList.toggle('hidden', !ph);
    if (!ph) ensurePhoneticForWord(w);
  }
  if (meanEl) meanEl.textContent = w.meaning;
  if (exBox) exBox.classList.toggle('hidden', !w.example);
  if (exEn) exEn.textContent = w.example || '';
  if (exJa) exJa.textContent = w.exampleJa || '';

  syncAudioFlags(w.id);
}

function speakAudioUtterance(text, lang, token, onDone) {
  if (!('speechSynthesis' in window)) {
    showToast('このブラウザは音声読み上げに非対応です');
    stopAudioPlayer();
    return;
  }
  let finished = false;
  const finishOnce = () => {
    if (finished || token !== audioPlayer.token || !audioPlayer.playing) return;
    finished = true;
    clearTimeout(fallbackTimer);
    onDone();
  };

  // Safari等でonendが発火しない場合の安全フォールバック
  const estMs = Math.min(15000, Math.max(4000, text.length * 160));
  const fallbackTimer = setTimeout(finishOnce, estMs);

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = lang === 'en-US' ? (Number(settings.speechRate) || 1.0) : 1.05;
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(x => x.lang === lang) || voices.find(x => x.lang && x.lang.startsWith(lang.slice(0, 2)));
    if (v) utter.voice = v;
    utter.onend = finishOnce;
    utter.onerror = finishOnce;
    window.speechSynthesis.speak(utter);
  } catch (e) {
    finishOnce();
  }
}

function playCurrentAudioItem() {
  if (!audioPlayer.playing || !audioPlayer.list.length) return;
  const token = ++audioPlayer.token;
  const w = audioPlayer.list[audioPlayer.index];
  const gap = Number(settings.audioGap) || 1000;
  const badge = document.getElementById('audio-step-badge');

  renderAudioCard();

  const steps = [{ name: '英単語', text: w.word, lang: 'en-US' }];
  if (settings.audioJa && w.meaning) {
    const cleanJa = w.meaning.replace(/（[^）]*）/g, '').replace(/［[^］]*］/g, '').replace(/≒[^\s；;、,]*/g, '').trim();
    if (cleanJa) steps.push({ name: '意味', text: cleanJa, lang: 'ja-JP' });
  }
  if (settings.audioEx && w.example) {
    steps.push({ name: '例文', text: w.example, lang: 'en-US' });
  }

  let sIdx = 0;
  const runStep = () => {
    if (token !== audioPlayer.token || !audioPlayer.playing) return;
    if (sIdx >= steps.length) {
      audioPlayer.timer = setTimeout(() => {
        if (token !== audioPlayer.token || !audioPlayer.playing) return;
        if (audioPlayer.index + 1 < audioPlayer.list.length) {
          audioPlayer.index += 1;
          playCurrentAudioItem();
        } else if (settings.audioLoop) {
          audioPlayer.index = 0;
          playCurrentAudioItem();
        } else {
          stopAudioPlayer();
          showToast('聞き流し再生が完了しました');
        }
      }, gap);
      return;
    }

    const cur = steps[sIdx++];
    if (badge) badge.textContent = `再生中：${cur.name}`;
    speakAudioUtterance(cur.text, cur.lang, token, () => {
      audioPlayer.timer = setTimeout(runStep, gap);
    });
  };

  runStep();
}
