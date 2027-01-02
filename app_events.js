'use strict';

/* app_events.js : イベント登録・アプリ起動 */

/* =========================================================
   16. イベント登録（nullチェック徹底）
   ========================================================= */
function bindEvents() {
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };

  // テーマ切替
  on('btn-theme-toggle', 'click', () => {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    storageSet(KEYS.SETTINGS, settings);
    applyTheme();
  });

  // 途中再開・破棄
  on('btn-resume-session', 'click', resumeQuizSession);
  on('btn-discard-session', 'click', () => {
    clearQuizSession();
    renderHome();
    showToast('前回の途中データを破棄しました');
  });

  // ボトムナビ
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === 'home') { renderHome(); showView('view-home'); }
      if (tab === 'history') { renderHistory(); showView('view-history'); }
      if (tab === 'vocab') { renderVocab(); showView('view-vocab'); }
    });
  });

  // ホーム：モード切替
  on('tab-mode-level', 'click', () => { settings.mode = 'level'; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('tab-mode-range', 'click', () => { settings.mode = 'range'; storageSet(KEYS.SETTINGS, settings); renderHome(); });

  on('level-grid', 'click', (e) => {
    const btn = e.target.closest('.level-btn');
    if (!btn) return;
    settings.levelKey = btn.dataset.level;
    storageSet(KEYS.SETTINGS, settings);
    renderHome();
  });

  on('btn-level-all', 'click', () => { settings.levelKey = 'all'; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('btn-level-due', 'click', () => { settings.levelKey = 'due'; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('btn-level-review', 'click', () => { settings.levelKey = 'review'; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('btn-level-acquired', 'click', () => { settings.levelKey = 'acquired'; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('btn-level-slow', 'click', () => { settings.levelKey = 'slow'; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('btn-level-bookmark', 'click', () => { settings.levelKey = 'bookmark'; storageSet(KEYS.SETTINGS, settings); renderHome(); });

  on('input-range-start', 'input', (e) => { settings.rangeStart = e.target.value; storageSet(KEYS.SETTINGS, settings); renderHome(); });
  on('input-range-end', 'input', (e) => { settings.rangeEnd = e.target.value; storageSet(KEYS.SETTINGS, settings); renderHome(); });

  const bindChipRow = (rowId, attr, key, isNum, extraFn) => {
    on(rowId, 'click', (e) => {
      const c = e.target.closest('.chip');
      if (!c) return;
      settings[key] = isNum ? Number(c.dataset[attr]) : c.dataset[attr];
      storageSet(KEYS.SETTINGS, settings);
      if (extraFn) extraFn();
      else renderHome();
    });
  };
  bindChipRow('pos-filter-row', 'pos', 'posFilter', false);
  bindChipRow('quiz-type-row', 'type', 'quizType', false);
  bindChipRow('question-count-row', 'count', 'questionCount', false, () => {
    const inp = document.getElementById('input-custom-question-count');
    if (inp) inp.value = '';
    renderHome();
  });
  on('input-custom-question-count', 'input', (e) => {
    const raw = e.target.value.trim();
    if (!raw) {
      settings.questionCount = '10';
      storageSet(KEYS.SETTINGS, settings);
      renderHome();
      return;
    }
    const n = Math.floor(Number(raw));
    if (!isNaN(n) && n >= 1) {
      settings.questionCount = String(n);
      storageSet(KEYS.SETTINGS, settings);
      renderHome();
    }
  });
  bindChipRow('sort-order-row', 'order', 'sortOrder', false);
  bindChipRow('speech-rate-row', 'rate', 'speechRate', true);
  bindChipRow('smart-delay-row', 'delay', 'smartDelay', true);
  bindChipRow('instant-threshold-row', 'sec', 'instantThresholdSec', true);
  bindChipRow('audio-gap-row', 'gap', 'audioGap', true, syncAudioSettingsUI);

  const bindToggle = (id, key, extraFn) => {
    on(id, 'change', (e) => {
      settings[key] = e.target.checked;
      storageSet(KEYS.SETTINGS, settings);
      if (extraFn) extraFn();
    });
  };
  bindToggle('toggle-home-exclude-acquired', 'excludeAcquired', renderHome);
  bindToggle('toggle-home-require-instant', 'requireInstantForAcquired', renderHome);
  bindToggle('toggle-home-exclude-mastered', 'excludeMastered', renderHome);
  bindToggle('toggle-home-autospeak', 'autoSpeak');
  bindToggle('toggle-home-sound', 'soundOn', syncQuizTopToggles);
  bindToggle('toggle-home-smart', 'smartMode', syncQuizTopToggles);
  bindToggle('toggle-home-memory', 'memoryMode', syncQuizTopToggles);
  bindToggle('toggle-home-choice-id', 'showChoiceId');
  bindToggle('toggle-home-etymology', 'showQuizEtymology');
  bindToggle('toggle-home-practice', 'practiceMode', () => {
    renderHome();
    showToast(settings.practiceMode ? '練習モード：ON（履歴を残しません）' : '練習モード：OFF（通常記録）');
  });
  bindToggle('toggle-home-contrast', 'highContrast', applyTheme);

  // 起動ボタン
  on('btn-start-quiz', 'click', () => startQuiz());
  on('btn-start-flashcard', 'click', () => startFlashcard());
  on('btn-start-audio', 'click', () => startAudioView());

  // クイズ画面：戻る
  on('btn-quiz-back', 'click', () => {
    clearTimeout(smartTimer);
    smartTimer = null;
    if (typeof stopQuizTimer === 'function') stopQuizTimer();
    persistQuizSession();
    quiz = null;
    renderHome();
    showView('view-home');
  });

  const toggleSoundHandler = () => {
    settings.soundOn = !settings.soundOn;
    storageSet(KEYS.SETTINGS, settings);
    syncQuizTopToggles();
    showToast(settings.soundOn ? '効果音：ON' : '効果音：OFF');
  };
  on('btn-quiz-sound', 'click', toggleSoundHandler);
  on('btn-fc-sound', 'click', toggleSoundHandler);

  on('btn-quiz-smart', 'click', () => {
    settings.smartMode = !settings.smartMode;
    storageSet(KEYS.SETTINGS, settings);
    syncQuizTopToggles();
    showToast(settings.smartMode ? 'スマートモード：ON' : 'スマートモード：OFF');
    if (!settings.smartMode && smartTimer && quiz && quiz.answered) {
      clearTimeout(smartTimer);
      smartTimer = null;
      showFeedback(quiz.questions[quiz.index], quiz.lastStatus);
    }
  });

  on('btn-quiz-memory', 'click', () => {
    settings.memoryMode = !settings.memoryMode;
    storageSet(KEYS.SETTINGS, settings);
    syncQuizTopToggles();
    if (quiz && !quiz.answered) {
      quiz.memoryHidden = !!settings.memoryMode;
      updateMemoryUI();
    }
    showToast(settings.memoryMode ? '暗記モード：ON' : '暗記モード：OFF');
  });

  on('btn-memory-bar', 'click', () => {
    if (!quiz || quiz.answered) return;
    quiz.memoryHidden = !quiz.memoryHidden;
    updateMemoryUI();
  });
  on('memory-mask-banner', 'click', () => {
    if (!quiz || quiz.answered) return;
    quiz.memoryHidden = false;
    updateMemoryUI();
  });

  on('btn-quiz-speak', 'click', () => { if (quiz) speakEnglish(quiz.questions[quiz.index].word, true); });
  on('btn-feedback-speak-ex', 'click', () => { if (quiz) speakEnglish(quiz.questions[quiz.index].example, true); });

  on('choices-list', 'click', (e) => {
    const btn = e.target.closest('.choice-btn');
    if (!btn || btn.disabled) return;
    handleAnswer(Number(btn.dataset.choiceId), false);
  });

  // ライティングモードイベント
  on('btn-writing-submit', 'click', handleWritingSubmit);
  on('input-writing-answer', 'keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      handleWritingSubmit();
    }
  });
  on('btn-writing-hint', 'click', () => {
    if (!quiz || quiz.answered || quiz.currentDirection !== 'writing') return;
    const w = quiz.questions[quiz.index];
    quiz.writingHintLevel = Math.min(3, (quiz.writingHintLevel || 0) + 1);
    const bar = document.getElementById('writing-hint-bar');
    const btn = document.getElementById('btn-writing-hint');
    if (bar) {
      bar.textContent = buildWritingHintText(w.word, quiz.writingHintLevel);
      bar.classList.remove('hidden');
    }
    if (btn) {
      btn.textContent = quiz.writingHintLevel >= 3 ? 'ヒント最大表示中' : `ヒントを増やす（${quiz.writingHintLevel}/3）`;
    }
    const inp = document.getElementById('input-writing-answer');
    if (inp) inp.focus();
  });
  on('btn-writing-ex-hint', 'click', () => {
    if (!quiz || quiz.answered || quiz.currentDirection !== 'writing') return;
    const w = quiz.questions[quiz.index];
    const cloze = makeClozeSentence(w.example, w.word);
    const box = document.getElementById('writing-ex-hint-box');
    const btn = document.getElementById('btn-writing-ex-hint');
    if (box && cloze) {
      box.textContent = cloze;
      box.classList.remove('hidden');
      quiz.writingExHintRevealed = true;
      if (btn) btn.textContent = '例文表示中';
    }
    const inp = document.getElementById('input-writing-answer');
    if (inp) inp.focus();
  });
  on('btn-writing-speak-hint', 'click', () => {
    if (!quiz || quiz.currentDirection !== 'writing') return;
    speakEnglish(quiz.questions[quiz.index].word, true);
    const inp = document.getElementById('input-writing-answer');
    if (inp && !quiz.answered) inp.focus();
  });

  on('btn-quiz-pass', 'click', () => handleAnswer(null, true));
  on('btn-quiz-undo', 'click', undoLastAnswer);
  on('btn-quiz-prev', 'click', goPrevQuestion);
  on('btn-quiz-pos-hint', 'click', () => {
    if (!quiz) return;
    const w = quiz.questions[quiz.index];
    const btn = document.getElementById('btn-quiz-pos-hint');
    if (!btn) return;
    quiz.posHintRevealed = true;
    btn.classList.add('revealed');
    btn.textContent = w.pos ? `品詞：${w.pos}` : '品詞：なし';
  });

  // 解説画面クイック操作
  on('btn-fb-fuzzy', 'click', () => {
    if (!quiz) return;
    const id = quiz.questions[quiz.index].id;
    const added = toggleIdInArray(reviewIds, id, KEYS.REVIEW);
    syncFeedbackQuickButtons(id);
    showToast(added ? '復習リストに追加しました' : '復習リストから解除しました');
  });
  on('btn-fb-bookmark', 'click', () => {
    if (!quiz) return;
    const id = quiz.questions[quiz.index].id;
    const added = toggleIdInArray(bookmarkedIds, id, KEYS.BOOKMARKS);
    syncFeedbackQuickButtons(id);
    showToast(added ? '★ブックマークに登録しました' : 'ブックマークを解除しました');
  });
  on('btn-fb-mastered', 'click', () => {
    if (!quiz) return;
    const id = quiz.questions[quiz.index].id;
    const added = toggleIdInArray(masteredIds, id, KEYS.MASTERED);
    syncFeedbackQuickButtons(id);
    showToast(added ? '覚えた（除外）に登録しました' : '覚えた除外を解除しました');
  });
  on('btn-fb-note-toggle', 'click', () => {
    const box = document.getElementById('fb-note-box');
    if (box) box.classList.toggle('hidden');
  });
  on('btn-fb-note-save', 'click', () => {
    if (!quiz) return;
    const id = quiz.questions[quiz.index].id;
    const inp = document.getElementById('fb-note-input');
    saveWordNote(id, inp ? inp.value : '');
    syncFeedbackQuickButtons(id);
    const box = document.getElementById('fb-note-box');
    if (box) box.classList.add('hidden');
    showToast('マイメモを保存しました');
  });

  on('btn-feedback-syn-more', 'click', () => {
    if (!quiz) return;
    quiz.synExpanded = !quiz.synExpanded;
    renderFeedbackSynonyms(quiz.questions[quiz.index]);
  });
  on('btn-quiz-next', 'click', goNextQuestion);

  // フラッシュカードイベント
  on('btn-fc-back', 'click', () => { fc = null; renderHome(); showView('view-home'); });
  on('fc-card', 'click', (e) => {
    if (e.target.closest('button')) return;
    revealFlashcard();
  });
  on('btn-fc-speak', 'click', (e) => {
    e.stopPropagation();
    if (fc) speakEnglish(fc.cards[fc.index].word, true);
  });
  on('btn-fc-speak-ex', 'click', (e) => {
    e.stopPropagation();
    if (fc) speakEnglish(fc.cards[fc.index].example, true);
  });
  on('btn-fc-ng', 'click', () => handleFlashcardAnswer(false));
  on('btn-fc-ok', 'click', () => handleFlashcardAnswer(true));
  on('btn-fc-next', 'click', goNextFlashcard);
  on('btn-fc-bookmark', 'click', () => {
    if (!fc) return;
    const id = fc.cards[fc.index].id;
    toggleIdInArray(bookmarkedIds, id, KEYS.BOOKMARKS);
    syncFlashcardFlags(id);
  });
  on('btn-fc-mastered', 'click', () => {
    if (!fc) return;
    const id = fc.cards[fc.index].id;
    toggleIdInArray(masteredIds, id, KEYS.MASTERED);
    syncFlashcardFlags(id);
  });
  on('btn-fc-retry-ng', 'click', () => {
    if (fc && fc.ngCards.length > 0) startFlashcard(fc.ngCards.slice());
  });
  on('btn-fc-home', 'click', () => { fc = null; renderHome(); showView('view-home'); });

  // 聞き流しモードイベント
  on('btn-audio-back', 'click', () => {
    stopAudioPlayer();
    renderHome();
    showView('view-home');
  });
  on('btn-audio-play', 'click', () => {
    if (!audioPlayer.list.length) return;
    if (audioPlayer.playing) {
      stopAudioPlayer();
    } else {
      audioPlayer.playing = true;
      const playBtn = document.getElementById('btn-audio-play');
      if (playBtn) playBtn.textContent = '⏸ 一時停止';
      playCurrentAudioItem();
    }
  });
  on('btn-audio-prev', 'click', () => {
    if (!audioPlayer.list.length) return;
    const wasPlaying = audioPlayer.playing;
    stopAudioPlayer();
    audioPlayer.index = (audioPlayer.index - 1 + audioPlayer.list.length) % audioPlayer.list.length;
    renderAudioCard();
    if (wasPlaying) {
      audioPlayer.playing = true;
      const playBtn = document.getElementById('btn-audio-play');
      if (playBtn) playBtn.textContent = '⏸ 一時停止';
      playCurrentAudioItem();
    }
  });
  on('btn-audio-next', 'click', () => {
    if (!audioPlayer.list.length) return;
    const wasPlaying = audioPlayer.playing;
    stopAudioPlayer();
    audioPlayer.index = (audioPlayer.index + 1) % audioPlayer.list.length;
    renderAudioCard();
    if (wasPlaying) {
      audioPlayer.playing = true;
      const playBtn = document.getElementById('btn-audio-play');
      if (playBtn) playBtn.textContent = '⏸ 一時停止';
      playCurrentAudioItem();
    }
  });
  bindToggle('toggle-audio-ja', 'audioJa');
  bindToggle('toggle-audio-ex', 'audioEx');
  bindToggle('toggle-audio-loop', 'audioLoop');
  bindToggle('toggle-audio-shuffle', 'audioShuffle', () => {
    if (!audioPlayer.list.length) return;
    if (settings.audioShuffle) {
      for (let i = audioPlayer.list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [audioPlayer.list[i], audioPlayer.list[j]] = [audioPlayer.list[j], audioPlayer.list[i]];
      }
      audioPlayer.index = 0;
      renderAudioCard();
    }
  });
  on('btn-audio-bm', 'click', () => {
    if (!audioPlayer.list.length) return;
    const id = audioPlayer.list[audioPlayer.index].id;
    toggleIdInArray(bookmarkedIds, id, KEYS.BOOKMARKS);
    syncAudioFlags(id);
  });
  on('btn-audio-rev', 'click', () => {
    if (!audioPlayer.list.length) return;
    const id = audioPlayer.list[audioPlayer.index].id;
    toggleIdInArray(reviewIds, id, KEYS.REVIEW);
    syncAudioFlags(id);
  });
  on('btn-audio-mas', 'click', () => {
    if (!audioPlayer.list.length) return;
    const id = audioPlayer.list[audioPlayer.index].id;
    toggleIdInArray(masteredIds, id, KEYS.MASTERED);
    syncAudioFlags(id);
  });

  // グローバル発音・関連語（≠スペル注意 / ⑂派生語 / ≒類義語）委譲
  document.addEventListener('click', (e) => {
    const sp = e.target.closest('[data-speak-btn]');
    if (sp) {
      e.stopPropagation();
      speakEnglish(sp.dataset.speakBtn, true);
      return;
    }

    const relMoreBtn = e.target.closest('[data-rel-more]');
    if (relMoreBtn) {
      e.stopPropagation();
      const targetId = relMoreBtn.dataset.relMore;
      const box = targetId ? document.getElementById(targetId) : null;
      if (box) {
        const expanded = relMoreBtn.dataset.expanded === '1';
        const nextExpanded = !expanded;
        box.querySelectorAll('.rel-extra-item').forEach(el => {
          el.classList.toggle('hidden', !nextExpanded);
        });
        relMoreBtn.dataset.expanded = nextExpanded ? '1' : '0';
        const cnt = relMoreBtn.dataset.moreCount || '';
        relMoreBtn.textContent = nextExpanded ? '折りたたむ' : `他${cnt}件を表示`;
      }
      return;
    }

    const relWordBtn = e.target.closest('[data-rel-word-id]');
    if (relWordBtn) {
      e.stopPropagation();
      const wid = Number(relWordBtn.dataset.relWordId);
      if (wid) {
        if (window.ToeicVocabModal && typeof window.ToeicVocabModal.open === 'function') {
          window.ToeicVocabModal.open(wid);
        } else {
          jumpFromResultToVocab(wid);
        }
      }
      return;
    }

    const rowSp = e.target.closest('.choice-review-item[data-speak]');
    if (rowSp) speakEnglish(rowSp.dataset.speak, false);
  });

  // キーボード操作（クイズ & フラッシュカード）
  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

    const quizView = document.getElementById('view-quiz');
    if (quiz && quizView && quizView.classList.contains('active')) {
      if (['1', '2', '3', '4'].includes(e.key)) {
        if (quiz.currentDirection === 'writing' || quiz.answered || (settings.memoryMode && quiz.memoryHidden)) return;
        const idx = Number(e.key) - 1;
        if (quiz.currentChoices[idx]) handleAnswer(quiz.currentChoices[idx].id, false);
      } else if ((e.key === 'Enter' || e.key === ' ') && quiz.answered && !smartTimer) {
        e.preventDefault();
        goNextQuestion();
      } else if (e.key === 'ArrowLeft' && quiz.index > 0) {
        e.preventDefault();
        goPrevQuestion();
      }
      return;
    }

    const fcView = document.getElementById('view-flashcard');
    const fcPlay = document.getElementById('fc-play-area');
    if (fc && fcView && fcView.classList.contains('active') && fcPlay && !fcPlay.classList.contains('hidden')) {
      if (fc.pausedForReview) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          goNextFlashcard();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        revealFlashcard();
      } else if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleFlashcardAnswer(false);
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleFlashcardAnswer(true);
      }
    }
  });

  // 結果画面
  on('btn-result-review-wrong', 'click', () => {
    if (!quiz) return;
    const wrongWords = quiz.results.filter(r => r.status !== 'correct').map(r => r.word);
    if (wrongWords.length > 0) startQuiz(wrongWords, '間違い復習', true);
  });
  on('btn-result-review-wrong-slow', 'click', () => {
    if (!quiz) return;
    const targetWords = quiz.results
      .filter(r => getResultCategory(r) !== 'instant')
      .map(r => r.word);
    if (targetWords.length > 0) {
      const hasWrong = quiz.results.some(r => r.status !== 'correct');
      const label = hasWrong ? '間違い＋遅め復習' : '遅め正解復習';
      startQuiz(targetWords, label, true);
    }
  });
  on('btn-result-retry', 'click', () => startQuiz());
  on('btn-result-home', 'click', () => { resultJumpReturn = null; renderHome(); showView('view-home'); });

  const toggleResultMeaningByEl = (el) => {
    if (!el || !quiz) return;
    const id = Number(el.dataset.toggleResMeaning);
    if (!id) return;
    if (!quiz.resultHiddenMeaningIds) quiz.resultHiddenMeaningIds = new Set();
    let nowHidden;
    if (quiz.resultHiddenMeaningIds.has(id)) {
      quiz.resultHiddenMeaningIds.delete(id);
      nowHidden = false;
    } else {
      quiz.resultHiddenMeaningIds.add(id);
      nowHidden = true;
    }
    el.setAttribute('aria-pressed', nowHidden ? 'true' : 'false');
    const box = el.querySelector(`[data-res-meaning-box="${id}"]`) || el.querySelector('.res-meaning-box');
    if (box) box.classList.toggle('is-masked', nowHidden);
  };

  on('result-items-list', 'click', (e) => {
    const btn = e.target.closest('[data-res-flag]');
    if (btn) {
      e.stopPropagation();
      const id = Number(btn.dataset.id);
      const type = btn.dataset.resFlag;
      if (type === 'review') toggleIdInArray(reviewIds, id, KEYS.REVIEW);
      if (type === 'bookmark') toggleIdInArray(bookmarkedIds, id, KEYS.BOOKMARKS);
      if (type === 'mastered') toggleIdInArray(masteredIds, id, KEYS.MASTERED);
      renderResultItems();
      return;
    }
    const jumpBtn = e.target.closest('[data-jump-vocab]');
    if (jumpBtn) {
      e.stopPropagation();
      jumpFromResultToVocab(Number(jumpBtn.dataset.jumpVocab));
      return;
    }
    if (e.target.closest('[data-speak-btn]')) return;
    const toggleTarget = e.target.closest('[data-toggle-res-meaning]');
    if (toggleTarget) {
      toggleResultMeaningByEl(toggleTarget);
    }
  });
  on('result-items-list', 'keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const jumpBtn = e.target.closest('[data-jump-vocab]');
    if (jumpBtn) {
      e.preventDefault();
      jumpFromResultToVocab(Number(jumpBtn.dataset.jumpVocab));
      return;
    }
    const toggleTarget = e.target.closest('[data-toggle-res-meaning]');
    if (!toggleTarget) return;
    e.preventDefault();
    toggleResultMeaningByEl(toggleTarget);
  });
  on('btn-return-to-result', 'click', returnFromVocabToResult);

  // カレンダーマスタップ
  on('study-calendar-grid', 'click', (e) => {
    const cell = e.target.closest('.cal-cell');
    if (!cell) return;
    const detail = document.getElementById('study-calendar-detail');
    if (detail) detail.textContent = `${cell.dataset.calDate}：${cell.dataset.calCnt}問`;
  });

  // 履歴リセット
  on('btn-history-reset-open', 'click', () => openModal('modal-reset-history'));
  on('btn-reset-history-only', 'click', () => {
    historyList = [];
    storageSet(KEYS.HISTORY, historyList);
    closeModal('modal-reset-history');
    renderHistory();
    showToast('スコア履歴をリセットしました');
  });
  on('btn-reset-history-and-stats', 'click', () => {
    historyList = [];
    stats = {};
    storageSet(KEYS.HISTORY, historyList);
    storageSet(KEYS.STATS, stats);
    closeModal('modal-reset-history');
    renderHistory();
    showToast('履歴と単語成績をリセットしました');
  });

  // JSONバックアップ書き出し・復元
  on('btn-backup-export', 'click', exportJsonBackup);
  on('btn-backup-import-open', 'click', () => {
    pendingBackupData = null;
    const f = document.getElementById('backup-file-input');
    const pv = document.getElementById('backup-preview-box');
    const btn = document.getElementById('btn-confirm-backup-restore');
    if (f) f.value = '';
    if (pv) pv.classList.add('hidden');
    if (btn) btn.disabled = true;
    openModal('modal-backup-import');
  });
  on('backup-file-input', 'change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || typeof parsed.schemaVersion !== 'number') {
          throw new Error('invalid');
        }
        pendingBackupData = parsed;
        const pv = document.getElementById('backup-preview-box');
        const btn = document.getElementById('btn-confirm-backup-restore');
        const hCnt = Array.isArray(parsed.historyList) ? parsed.historyList.length : 0;
        const sCnt = parsed.stats && typeof parsed.stats === 'object' ? Object.keys(parsed.stats).length : 0;
        const cCnt = Array.isArray(parsed.customWords) ? parsed.customWords.length : 0;
        const nCnt = parsed.notes && typeof parsed.notes === 'object' ? Object.keys(parsed.notes).length : 0;
        const dCnt = parsed.dailyLog && typeof parsed.dailyLog === 'object' ? Object.keys(parsed.dailyLog).length : 0;
        if (pv) {
          pv.textContent = `復元対象：履歴 ${hCnt}件 / 成績 ${sCnt}語 / メモ ${nCnt}件 / 日別 ${dCnt}日 / カスタム ${cCnt}語`;
          pv.classList.remove('hidden');
        }
        if (btn) btn.disabled = false;
      } catch (err) {
        pendingBackupData = null;
        const btn = document.getElementById('btn-confirm-backup-restore');
        if (btn) btn.disabled = true;
        showToast('不正なバックアップファイルです');
      }
    };
    reader.readAsText(file, 'UTF-8');
  });
  on('btn-confirm-backup-restore', 'click', () => {
    if (!pendingBackupData) return;
    const d = pendingBackupData;
    if (d.settings && typeof d.settings === 'object') {
      settings = Object.assign({}, DEFAULT_SETTINGS, d.settings);
      storageSet(KEYS.SETTINGS, settings);
    }
    stats = (d.stats && typeof d.stats === 'object') ? d.stats : {};
    reviewIds = Array.isArray(d.reviewIds) ? d.reviewIds.map(Number).filter(n => !isNaN(n)) : [];
    bookmarkedIds = Array.isArray(d.bookmarkedIds) ? d.bookmarkedIds.map(Number).filter(n => !isNaN(n)) : [];
    masteredIds = Array.isArray(d.masteredIds) ? d.masteredIds.map(Number).filter(n => !isNaN(n)) : [];
    notes = (d.notes && typeof d.notes === 'object') ? d.notes : {};
    historyList = Array.isArray(d.historyList) ? d.historyList : [];
    dailyLog = (d.dailyLog && typeof d.dailyLog === 'object') ? d.dailyLog : {};
    customWords = Array.isArray(d.customWords) ? d.customWords : [];
    deletedIds = Array.isArray(d.deletedIds) ? d.deletedIds.map(Number).filter(n => !isNaN(n)) : [];
    if (d.phoneticCache && typeof d.phoneticCache === 'object') {
      phoneticCache = d.phoneticCache;
      storageSet(KEYS.PHONETICS, phoneticCache);
    }

    storageSet(KEYS.STATS, stats);
    storageSet(KEYS.REVIEW, reviewIds);
    storageSet(KEYS.BOOKMARKS, bookmarkedIds);
    storageSet(KEYS.MASTERED, masteredIds);
    storageSet(KEYS.NOTES, notes);
    storageSet(KEYS.HISTORY, historyList);
    storageSet(KEYS.DAILY_LOG, dailyLog);
    storageSet(KEYS.CUSTOM_WORDS, customWords);
    storageSet(KEYS.DELETED_IDS, deletedIds);
    clearQuizSession();
    resultJumpReturn = null;

    rebuildWordsList();
    applyTheme();
    renderHome();
    renderHistory();
    closeModal('modal-backup-import');
    showToast('バックアップを復元しました');
  });

  // 単語帳フィルタ
  on('vocab-search', 'input', (e) => { vocabState.search = e.target.value; vocabState.limit = 50; renderVocab(); });
  on('vocab-filter-level', 'change', (e) => { vocabState.level = e.target.value; vocabState.limit = 50; renderVocab(); });
  on('vocab-filter-pos', 'change', (e) => { vocabState.pos = e.target.value; vocabState.limit = 50; renderVocab(); });
  on('vocab-filter-flag', 'change', (e) => { vocabState.flag = e.target.value; vocabState.limit = 50; renderVocab(); });
  on('vocab-sort', 'change', (e) => { vocabState.sort = e.target.value; vocabState.limit = 50; renderVocab(); });
  on('btn-vocab-more', 'click', () => { vocabState.limit += 50; renderVocab(); });
  on('vocab-status-summary', 'click', (e) => {
    const pill = e.target.closest('[data-vocab-quick-flag]');
    if (!pill) return;
    const key = pill.dataset.vocabQuickFlag;
    vocabState.flag = (vocabState.flag === key) ? 'all' : key;
    vocabState.limit = 50;
    renderVocab();
  });
  on('btn-vocab-fetch-phonetics', 'click', () => runBulkFetchPhonetics(false));
  on('btn-vocab-verify-phonetics', 'click', () => runBulkFetchPhonetics(true));
  on('btn-vocab-toggle-all-meanings', 'click', () => {
    vocabState.hideAllMeanings = !vocabState.hideAllMeanings;
    vocabState.hiddenMeaningIds.clear();
    renderVocab();
    showToast(vocabState.hideAllMeanings ? '意味をすべて隠しました（タップで個別表示）' : '意味をすべて表示しました');
  });

  on('vocab-list', 'click', (e) => {
    const meanBtn = e.target.closest('[data-toggle-meaning]');
    if (meanBtn) {
      const id = Number(meanBtn.dataset.toggleMeaning);
      if (vocabState.hiddenMeaningIds.has(id)) {
        vocabState.hiddenMeaningIds.delete(id);
      } else {
        vocabState.hiddenMeaningIds.add(id);
      }
      const nowHidden = vocabState.hideAllMeanings
        ? !vocabState.hiddenMeaningIds.has(id)
        : vocabState.hiddenMeaningIds.has(id);
      meanBtn.classList.toggle('is-masked', nowHidden);
      meanBtn.setAttribute('aria-pressed', nowHidden ? 'true' : 'false');
      return;
    }

    const bmBtn = e.target.closest('[data-vocab-bm]');
    if (bmBtn) { toggleIdInArray(bookmarkedIds, Number(bmBtn.dataset.vocabBm), KEYS.BOOKMARKS); renderVocab(); return; }

    const masBtn = e.target.closest('[data-vocab-mas]');
    if (masBtn) { toggleIdInArray(masteredIds, Number(masBtn.dataset.vocabMas), KEYS.MASTERED); renderVocab(); return; }

    const noteBtn = e.target.closest('[data-vocab-note]');
    if (noteBtn) {
      const id = Number(noteBtn.dataset.vocabNote);
      const w = words.find(x => x.id === id);
      if (!w) return;
      document.getElementById('note-editor-title').textContent = `マイメモ（No.${w.id} ${w.word}）`;
      document.getElementById('note-editor-word-id').value = id;
      document.getElementById('note-editor-text').value = notes[id] || '';
      openModal('modal-note-editor');
      return;
    }

    const synBtn = e.target.closest('[data-toggle-syn]');
    if (synBtn) {
      const id = Number(synBtn.dataset.toggleSyn);
      const box = document.getElementById(`vocab-syn-${id}`);
      if (!box) return;
      if (!box.classList.contains('hidden')) { box.classList.add('hidden'); return; }
      const target = words.find(w => w.id === id);
      if (!target) return;
      const syns = getSynonymsForWord(target);
      box.innerHTML = syns.map(sw => `
        <div class="syn-item">
          <div>
            <div class="cr-word"><span class="vocab-id">No.${sw.id}</span>${escapeHtml(sw.word)}${renderPhoneticInlineHtml(sw)}<span class="cr-pos">${escapeHtml(sw.pos)}</span></div>
            <div class="cr-meaning">${escapeHtml(sw.meaning)}</div>
          </div>
          <button type="button" class="icon-btn" data-speak-btn="${escapeHtml(sw.word)}" style="width:30px;height:30px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
          </button>
        </div>
      `).join('');
      box.classList.remove('hidden');
      return;
    }

    const editBtn = e.target.closest('[data-edit-word]');
    if (editBtn) {
      const w = words.find(x => x.id === Number(editBtn.dataset.editWord));
      if (!w) return;
      document.getElementById('word-editor-title').textContent = '単語を編集';
      document.getElementById('edit-word-original-id').value = w.id;
      document.getElementById('edit-word-id').value = w.id;
      document.getElementById('edit-word-en').value = w.word;
      document.getElementById('edit-word-phonetic').value = getWordPhonetic(w);
      const editCand = document.getElementById('edit-phonetic-candidates');
      if (editCand) { editCand.classList.add('hidden'); editCand.innerHTML = ''; }
      document.getElementById('edit-word-meaning').value = w.meaning;
      document.getElementById('edit-word-pos').value = w.pos;
      document.getElementById('edit-word-ex').value = w.example;
      document.getElementById('edit-word-exja').value = w.exampleJa;
      openModal('modal-word-editor');
      return;
    }

    const delBtn = e.target.closest('[data-delete-word]');
    if (delBtn) {
      const w = words.find(x => x.id === Number(delBtn.dataset.deleteWord));
      if (!w) return;
      pendingDeleteId = w.id;
      const msg = document.getElementById('delete-word-msg');
      if (msg) msg.textContent = `No.${w.id}「${w.word}」を削除しますか？`;
      openModal('modal-delete-word');
    }
  });

  on('btn-save-modal-note', 'click', () => {
    const id = Number(document.getElementById('note-editor-word-id').value);
    const txt = document.getElementById('note-editor-text').value;
    saveWordNote(id, txt);
    closeModal('modal-note-editor');
    renderVocab();
    showToast('マイメモを保存しました');
  });

  on('btn-vocab-add', 'click', () => {
    document.getElementById('word-editor-title').textContent = '単語を追加';
    document.getElementById('edit-word-original-id').value = '';
    document.getElementById('edit-word-id').value = getMaxWordId() + 1;
    document.getElementById('edit-word-en').value = '';
    document.getElementById('edit-word-phonetic').value = '';
    const addCand = document.getElementById('edit-phonetic-candidates');
    if (addCand) { addCand.classList.add('hidden'); addCand.innerHTML = ''; }
    document.getElementById('edit-word-meaning').value = '';
    document.getElementById('edit-word-pos').value = '動詞';
    document.getElementById('edit-word-ex').value = '';
    document.getElementById('edit-word-exja').value = '';
    openModal('modal-word-editor');
  });

  on('btn-fetch-phonetic', 'click', async () => {
    const wordInp = document.getElementById('edit-word-en');
    const posInp = document.getElementById('edit-word-pos');
    const meanInp = document.getElementById('edit-word-meaning');
    const phInp = document.getElementById('edit-word-phonetic');
    const candBox = document.getElementById('edit-phonetic-candidates');
    const btn = document.getElementById('btn-fetch-phonetic');
    const wVal = wordInp ? wordInp.value.trim() : '';
    const pVal = posInp ? posInp.value.trim() : '';
    const mVal = meanInp ? meanInp.value.trim() : '';
    if (!wVal) {
      showToast('先に英単語を入力してください');
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '照合中...'; }
    if (candBox) {
      candBox.classList.remove('hidden');
      candBox.innerHTML = '<div class="ph-cand-empty">内蔵US辞書 / Wiktionary / DictAPI / CMUdict を照合中...</div>';
    }
    try {
      const res = await fetchPhoneticOnline(wVal, true, pVal, mVal, { mode: 'deep', returnCandidates: true });
      if (btn) { btn.disabled = false; btn.textContent = '高精度取得'; }
      const best = res && res.best;
      const cands = (res && Array.isArray(res.candidates)) ? res.candidates : [];
      if (best && best.ipa) {
        if (phInp) phInp.value = best.ipa;
        showToast(`最有力候補をセット：${best.ipa}`);
      } else {
        showToast('発音記号が見つかりませんでした（手入力も可能です）');
      }
      if (candBox) {
        if (cands.length === 0) {
          candBox.innerHTML = '<div class="ph-cand-empty">候補が見つかりませんでした。手入力して保存できます。</div>';
        } else {
          const curVal = phInp ? phInp.value.trim() : '';
          candBox.innerHTML =
            `<div class="ph-cand-header"><span>候補比較（${cands.length}件・タップで適用）</span></div>` +
            cands.map(c => {
              const bInfo = getPhoneticBadgeInfo(c);
              const sel = (c.ipa === curVal) ? ' is-selected' : '';
              const playBtn = c.audioUrl
                ? `<button type="button" class="icon-btn" data-ph-audio="${escapeHtml(c.audioUrl)}" data-ph-word="${escapeHtml(wVal)}" title="米音サンプル再生" style="width:28px;height:28px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg></button>`
                : '';
              return `<div class="ph-cand-item${sel}" data-pick-ipa="${escapeHtml(c.ipa)}">
                <div class="ph-cand-main">
                  <div class="ph-cand-ipa">${escapeHtml(c.ipa)}</div>
                  <div class="ph-cand-meta">
                    <span class="ph-badge ${bInfo.cls}" style="margin-left:0;">${escapeHtml(bInfo.text || 'US')}</span>
                    <span>${escapeHtml(c.note || c.src)}</span>
                  </div>
                </div>
                <div class="ph-cand-actions">${playBtn}</div>
              </div>`;
            }).join('');
        }
      }
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = '高精度取得'; }
      if (candBox) candBox.innerHTML = '<div class="ph-cand-empty">取得に失敗しました。少し待ってから再試行してね。</div>';
      showToast('通信エラーまたは制限により取得できませんでした');
    }
  });

  on('edit-phonetic-candidates', 'click', (e) => {
    const audioBtn = e.target.closest('[data-ph-audio]');
    if (audioBtn) {
      e.stopPropagation();
      playPhoneticAudioUrl(audioBtn.dataset.phAudio, audioBtn.dataset.phWord);
      return;
    }
    const item = e.target.closest('[data-pick-ipa]');
    if (!item) return;
    const phInp = document.getElementById('edit-word-phonetic');
    if (phInp) phInp.value = item.dataset.pickIpa;
    document.querySelectorAll('#edit-phonetic-candidates .ph-cand-item').forEach(el => {
      el.classList.toggle('is-selected', el === item);
    });
    showToast(`適用：${item.dataset.pickIpa}`);
  });

  on('btn-save-word', 'click', () => {
    const origId = document.getElementById('edit-word-original-id').value;
    const id = Number(document.getElementById('edit-word-id').value);
    const word = document.getElementById('edit-word-en').value.trim();
    const phInpEl = document.getElementById('edit-word-phonetic');
    const phonetic = phInpEl ? phInpEl.value.trim() : '';
    const meaning = document.getElementById('edit-word-meaning').value.trim();
    const pos = document.getElementById('edit-word-pos').value.trim();
    const example = document.getElementById('edit-word-ex').value.trim();
    const exampleJa = document.getElementById('edit-word-exja').value.trim();

    if (!id || id < 1 || !word || !meaning) {
      showToast('番号・英単語・意味は必須です');
      return;
    }
    if (origId && Number(origId) !== id) {
      const oid = Number(origId);
      customWords = customWords.filter(w => w.id !== oid);
      if (builtInWords.some(w => w.id === oid) && !deletedIds.includes(oid)) deletedIds.push(oid);
    }
    customWords = customWords.filter(w => w.id !== id);
    customWords.push({ id, word, phonetic, meaning, pos, example, exampleJa, isCustom: true });
    deletedIds = deletedIds.filter(d => d !== id);

    if (phonetic) {
      phoneticCache[getPhoneticCacheKey(word, pos)] = {
        ipa: phonetic,
        src: 'manual',
        dialect: 'US',
        confidence: 'high',
        pos: getPrimaryPos(pos),
        note: '手動/候補選択',
        audioUrl: '',
        checkedAt: Date.now()
      };
      storageSet(KEYS.PHONETICS, phoneticCache);
    }

    storageSet(KEYS.CUSTOM_WORDS, customWords);
    storageSet(KEYS.DELETED_IDS, deletedIds);
    rebuildWordsList();
    closeModal('modal-word-editor');
    renderHome();
    renderVocab();
    showToast('単語を保存しました');

    // 発音記号が空欄だった場合はバックグラウンドで高精度自動取得（品詞・意味照合）
    if (!phonetic) {
      fetchPhoneticOnline(word, true, pos, meaning, { mode: 'deep' }).then(fetchedPh => {
        if (!fetchedPh) return;
        const targetCw = customWords.find(cw => cw.id === id);
        if (targetCw && !targetCw.phonetic) {
          rebuildWordsList();
          renderVocab();
          showToast(`発音記号を自動設定しました：${fetchedPh}`);
        }
      }).catch(() => {});
    }
  });

  on('btn-confirm-delete-word', 'click', () => {
    if (pendingDeleteId !== null) {
      const id = pendingDeleteId;
      customWords = customWords.filter(w => w.id !== id);
      if (builtInWords.some(w => w.id === id) && !deletedIds.includes(id)) deletedIds.push(id);
      reviewIds = reviewIds.filter(x => x !== id);
      storageSet(KEYS.CUSTOM_WORDS, customWords);
      storageSet(KEYS.DELETED_IDS, deletedIds);
      storageSet(KEYS.REVIEW, reviewIds);
      pendingDeleteId = null;
      rebuildWordsList();
      renderHome();
      renderVocab();
      showToast('単語を削除しました');
    }
    closeModal('modal-delete-word');
  });

  // CSV入出力
  on('btn-csv-export', 'click', exportCsv);
  on('btn-csv-import-open', 'click', () => {
    const f = document.getElementById('csv-file-input');
    const t = document.getElementById('csv-text-input');
    if (f) f.value = '';
    if (t) t.value = '';
    openModal('modal-csv-import');
  });
  on('csv-file-input', 'change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const t = document.getElementById('csv-text-input');
      if (t) t.value = String(reader.result || '');
    };
    reader.readAsText(file, 'UTF-8');
  });
  on('btn-run-csv-import', 'click', () => {
    const t = document.getElementById('csv-text-input');
    if (t) importCsv(t.value);
  });

  // モーダル閉じ
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach(bg => {
    bg.addEventListener('click', (e) => {
      if (e.target === bg) bg.classList.remove('open');
    });
  });
}

/* =========================================================
   17. 起動
   ========================================================= */
initData();
applyTheme();
bindEvents();
renderHome();
