'use strict';

/* app_home.js : テーマ・画面切替・モーダル・ホーム画面 */

/* =========================================================
   7. テーマ & コントラスト切替
   ========================================================= */
function applyTheme() {
  const isDark = settings.theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-contrast', settings.highContrast ? 'high' : 'normal');

  const metaTheme = document.getElementById('meta-theme-color');
  const metaStatus = document.getElementById('meta-status-bar');
  const themeBg = settings.highContrast ? (isDark ? '#000000' : '#ffffff') : (isDark ? '#191c23' : '#ffffff');
  if (metaTheme) metaTheme.setAttribute('content', themeBg);
  if (metaStatus) metaStatus.setAttribute('content', isDark ? 'black-translucent' : 'default');

  const btn = document.getElementById('btn-theme-toggle');
  if (btn) {
    btn.innerHTML = isDark
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }
}

/* =========================================================
   8. 画面切替 & モーダル
   ========================================================= */
function syncResultReturnBar(viewId) {
  const bar = document.getElementById('result-return-bar');
  const lbl = document.getElementById('return-to-result-label');
  const vocabView = document.getElementById('view-vocab');
  const show = !!(viewId === 'view-vocab' && resultJumpReturn && resultJumpReturn.active && quiz);
  if (bar) bar.classList.toggle('hidden', !show);
  if (vocabView) vocabView.classList.toggle('has-return-bar', show);
  if (show && lbl) {
    lbl.textContent = `見直し画面に戻る（No.${resultJumpReturn.wordId}）`;
  }
}

function showView(viewId, skipScrollTop) {
  if (viewId !== 'view-audio') {
    stopAudioPlayer();
  }
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById(viewId);
  if (target) target.classList.add('active');

  const isFullMode = (viewId === 'view-quiz' || viewId === 'view-result' || viewId === 'view-flashcard' || viewId === 'view-audio');
  const bottomNav = document.getElementById('bottom-nav');
  const startBar = document.getElementById('fixed-start-bar');
  if (bottomNav) bottomNav.classList.toggle('hidden', isFullMode);
  if (startBar) startBar.classList.toggle('hidden', viewId !== 'view-home');
  syncResultReturnBar(viewId);

  if (!isFullMode) {
    const tabMap = { 'view-home': 'home', 'view-history': 'history', 'view-vocab': 'vocab' };
    const activeTab = tabMap[viewId] || 'home';
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });
  }
  if (!skipScrollTop) {
    window.scrollTo(0, 0);
  }
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

/* =========================================================
   9. ホーム画面ロジック
   ========================================================= */
function getMaxWordId() {
  if (words.length === 0) return 0;
  return words.reduce((max, w) => Math.max(max, w.id), 0);
}

function getFilteredWordsForHome() {
  let pool = [];
  let rangeError = '';

  if (settings.mode === 'level') {
    if (settings.levelKey === 'all') {
      pool = words.slice();
    } else if (settings.levelKey === 'due') {
      pool = words.filter(w => isDueForReview(w.id));
    } else if (settings.levelKey === 'review') {
      const revSet = new Set(reviewIds);
      pool = words.filter(w => revSet.has(w.id));
    } else if (settings.levelKey === 'acquired') {
      pool = words.filter(w => isAcquiredWord(w.id));
    } else if (settings.levelKey === 'slow') {
      pool = words.filter(w => isSlowWord(w.id));
    } else if (settings.levelKey === 'bookmark') {
      const bmSet = new Set(bookmarkedIds);
      pool = words.filter(w => bmSet.has(w.id));
    } else {
      const idx = Number(settings.levelKey);
      const start = idx * 100 + 1;
      const end = (idx + 1) * 100;
      pool = words.filter(w => w.id >= start && w.id <= end);
    }
  } else {
    const s = Number(settings.rangeStart);
    const e = Number(settings.rangeEnd);
    const maxId = getMaxWordId();
    if (!settings.rangeStart || !settings.rangeEnd || isNaN(s) || isNaN(e)) {
      rangeError = '開始番号と終了番号を入力してください。';
    } else if (s < 1 || e < 1) {
      rangeError = '1以上の番号を入力してください。';
    } else if (s > e) {
      rangeError = '開始番号は終了番号以下にしてください。';
    } else if (maxId > 0 && s > maxId) {
      rangeError = `現在の最大番号は ${maxId} です。`;
    } else {
      pool = words.filter(w => w.id >= s && w.id <= e);
      if (pool.length === 0) {
        rangeError = '指定範囲に該当する単語がありません。';
      }
    }
  }

  if (!rangeError && settings.posFilter !== 'all') {
    pool = pool.filter(w => normalizePos(w.pos) === settings.posFilter);
  }

  const skipExcludeAcquired = (settings.mode === 'level' && (settings.levelKey === 'acquired' || settings.levelKey === 'due' || settings.levelKey === 'slow'));
  if (!rangeError && settings.excludeAcquired && !skipExcludeAcquired) {
    pool = pool.filter(w => !isAcquiredWord(w.id));
  }

  if (!rangeError && settings.excludeMastered) {
    const masterSet = new Set(masteredIds);
    pool = pool.filter(w => !masterSet.has(w.id));
  }

  return { pool, rangeError };
}

function renderHome() {
  const countBadge = document.getElementById('header-word-count');
  if (countBadge) countBadge.textContent = `${words.length}語`;

  const noWordsBanner = document.getElementById('no-words-banner');
  if (noWordsBanner) noWordsBanner.classList.toggle('hidden', words.length > 0);

  const homeDebug = document.getElementById('home-debug-line');
  if (homeDebug) homeDebug.textContent = `読込済：${words.length}語（${chunkCounts.length}ファイル）`;

  // 途中再開バナー
  const resumeBanner = document.getElementById('resume-banner');
  if (resumeBanner) {
    if (savedSession && savedSession.index < savedSession.questionIds.length) {
      resumeBanner.classList.remove('hidden');
      const titleEl = document.getElementById('resume-banner-title');
      const subEl = document.getElementById('resume-banner-sub');
      if (titleEl) titleEl.textContent = `前回の続きから再開（${savedSession.index + 1}/${savedSession.questionIds.length}問目）`;
      if (subEl) subEl.textContent = `${savedSession.label || 'クイズ'} ・ 正解 ${savedSession.correctCount || 0}問`;
    } else {
      resumeBanner.classList.add('hidden');
    }
  }

  // モードタブ
  const tabLevel = document.getElementById('tab-mode-level');
  const tabRange = document.getElementById('tab-mode-range');
  const panelLevel = document.getElementById('panel-mode-level');
  const panelRange = document.getElementById('panel-mode-range');
  if (tabLevel) tabLevel.classList.toggle('active', settings.mode === 'level');
  if (tabRange) tabRange.classList.toggle('active', settings.mode === 'range');
  if (panelLevel) panelLevel.classList.toggle('hidden', settings.mode !== 'level');
  if (panelRange) panelRange.classList.toggle('hidden', settings.mode !== 'range');

  // 動的100語レベルボタン ＋ 習熟率ミニバー
  const grid = document.getElementById('level-grid');
  const masterSet = new Set(masteredIds);
  if (grid) {
    const maxId = getMaxWordId();
    const numLevels = maxId > 0 ? Math.ceil(maxId / 100) : 0;
    let html = '';
    for (let i = 0; i < numLevels; i++) {
      const start = i * 100 + 1;
      const end = (i + 1) * 100;
      const group = words.filter(w => w.id >= start && w.id <= end);
      const total = group.length;
      let seen = 0, attSum = 0, corSum = 0, mastered = 0;
      group.forEach(w => {
        const s = getWordStat(w.id);
        if (s.attempts > 0) {
          seen++;
          attSum += s.attempts;
          corSum += s.correct;
        }
        if (masterSet.has(w.id)) mastered++;
      });
      const seenPct = total ? Math.round((seen / total) * 100) : 0;
      const accPct = attSum ? Math.round((corSum / attSum) * 100) : 0;
      const active = (settings.levelKey === String(i)) ? ' active' : '';
      html += `<button type="button" class="level-btn${active}" data-level="${i}">
        <div class="level-btn-head">
          <span class="level-btn-title">${start}〜${end}</span>
          <span class="level-btn-cnt">${total}語</span>
        </div>
        <div class="level-mini-bar"><div class="level-mini-fill-seen" style="width:${seenPct}%"></div></div>
        <div class="level-mini-meta">着手${seenPct}% 正答${accPct}% 済${mastered}</div>
      </button>`;
    }
    grid.innerHTML = html;
  }

  const btnAll = document.getElementById('btn-level-all');
  const btnDue = document.getElementById('btn-level-due');
  const btnRev = document.getElementById('btn-level-review');
  const btnAcq = document.getElementById('btn-level-acquired');
  const btnSlow = document.getElementById('btn-level-slow');
  const btnBm = document.getElementById('btn-level-bookmark');
  const lblAll = document.getElementById('label-all-count');
  const lblDue = document.getElementById('label-due-count');
  const lblRev = document.getElementById('label-review-count');
  const lblAcq = document.getElementById('label-acquired-count');
  const lblSlow = document.getElementById('label-slow-count');
  const lblBm = document.getElementById('label-bookmark-count');

  const validDueCount = words.filter(w => isDueForReview(w.id) && (!settings.excludeMastered || !masterSet.has(w.id))).length;
  const validRevCount = words.filter(w => reviewIds.includes(w.id)).length;
  const validAcqCount = words.filter(w => isAcquiredWord(w.id)).length;
  const validSlowCount = words.filter(w => isSlowWord(w.id)).length;
  const validBmCount = words.filter(w => bookmarkedIds.includes(w.id)).length;
  const validMasterCount = words.filter(w => masterSet.has(w.id)).length;

  if (btnAll) btnAll.classList.toggle('active', settings.levelKey === 'all');
  if (btnDue) btnDue.classList.toggle('active', settings.levelKey === 'due');
  if (btnRev) btnRev.classList.toggle('active', settings.levelKey === 'review');
  if (btnAcq) btnAcq.classList.toggle('active', settings.levelKey === 'acquired');
  if (btnSlow) btnSlow.classList.toggle('active', settings.levelKey === 'slow');
  if (btnBm) btnBm.classList.toggle('active', settings.levelKey === 'bookmark');
  if (lblAll) lblAll.textContent = `${words.length}語`;
  if (lblDue) lblDue.textContent = `${validDueCount}語`;
  if (lblRev) lblRev.textContent = `${validRevCount}語`;
  if (lblAcq) lblAcq.textContent = `${validAcqCount}語`;
  if (lblSlow) lblSlow.textContent = `${validSlowCount}語`;
  if (lblBm) lblBm.textContent = `${validBmCount}語`;

  const acqDesc = document.getElementById('acquired-count-desc');
  if (acqDesc) acqDesc.textContent = `未習得のみ出題（習得済み：${validAcqCount}語）`;

  const instantDesc = document.getElementById('instant-rule-desc');
  if (instantDesc) {
    const sec = Number(settings.instantThresholdSec) || 3;
    instantDesc.textContent = `${sec}秒以内の正解のみ習得済み（悩んで正解：${validSlowCount}語）`;
  }

  const masterDesc = document.getElementById('mastered-count-desc');
  if (masterDesc) masterDesc.textContent = `覚えた単語：${validMasterCount}語`;

  // 範囲入力
  const inStart = document.getElementById('input-range-start');
  const inEnd = document.getElementById('input-range-end');
  if (inStart && document.activeElement !== inStart) inStart.value = settings.rangeStart || '';
  if (inEnd && document.activeElement !== inEnd) inEnd.value = settings.rangeEnd || '';

  // チップ選択状態
  document.querySelectorAll('#pos-filter-row .chip').forEach(c => c.classList.toggle('active', c.dataset.pos === settings.posFilter));
  document.querySelectorAll('#quiz-type-row .chip').forEach(c => c.classList.toggle('active', c.dataset.type === settings.quizType));
  const qCountStr = String(settings.questionCount);
  const presetCounts = ['5', '10', '20', '30', '50', 'all'];
  document.querySelectorAll('#question-count-row .chip').forEach(c => c.classList.toggle('active', c.dataset.count === qCountStr));
  const customCountInput = document.getElementById('input-custom-question-count');
  if (customCountInput && document.activeElement !== customCountInput) {
    customCountInput.value = presetCounts.includes(qCountStr) ? '' : qCountStr;
  }
  document.querySelectorAll('#sort-order-row .chip').forEach(c => c.classList.toggle('active', c.dataset.order === settings.sortOrder));
  document.querySelectorAll('#speech-rate-row .chip').forEach(c => c.classList.toggle('active', Number(c.dataset.rate) === Number(settings.speechRate)));
  document.querySelectorAll('#smart-delay-row .chip').forEach(c => c.classList.toggle('active', Number(c.dataset.delay) === Number(settings.smartDelay)));
  document.querySelectorAll('#instant-threshold-row .chip').forEach(c => c.classList.toggle('active', Number(c.dataset.sec) === Number(settings.instantThresholdSec)));

  // トグル同期
  const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
  setChk('toggle-home-exclude-acquired', settings.excludeAcquired);
  setChk('toggle-home-require-instant', settings.requireInstantForAcquired);
  setChk('toggle-home-exclude-mastered', settings.excludeMastered);
  setChk('toggle-home-autospeak', settings.autoSpeak);
  setChk('toggle-home-sound', settings.soundOn);
  setChk('toggle-home-smart', settings.smartMode);
  setChk('toggle-home-memory', settings.memoryMode);
  setChk('toggle-home-choice-id', settings.showChoiceId);
  setChk('toggle-home-etymology', settings.showQuizEtymology);
  setChk('toggle-home-practice', settings.practiceMode);
  setChk('toggle-home-contrast', settings.highContrast);

  // 該当語数 & スタートバーボタン
  const { pool, rangeError } = getFilteredWordsForHome();
  const matchLabel = document.getElementById('home-match-count');
  const rangeMsg = document.getElementById('range-status-msg');
  const startBtn = document.getElementById('btn-start-quiz');
  const fcBtn = document.getElementById('btn-start-flashcard');
  const audioBtn = document.getElementById('btn-start-audio');

  if (matchLabel) matchLabel.textContent = `該当 ${pool.length}語`;
  if (rangeMsg) {
    if (rangeError) {
      rangeMsg.textContent = rangeError;
      rangeMsg.className = 'range-msg error';
    } else {
      rangeMsg.textContent = `この範囲の該当単語：${pool.length}語`;
      rangeMsg.className = 'range-msg ok';
    }
  }

  const isEmpty = pool.length === 0;
  const isPractice = !!settings.practiceMode;
  if (fcBtn) {
    fcBtn.disabled = isEmpty;
    fcBtn.textContent = isPractice ? 'フラッシュカード（練習）' : 'フラッシュカード';
    fcBtn.classList.toggle('practice-active', isPractice);
  }
  if (audioBtn) audioBtn.disabled = isEmpty;

  if (startBtn) {
    startBtn.classList.toggle('practice-active', isPractice && !isEmpty);
    if (isEmpty) {
      startBtn.disabled = true;
      startBtn.textContent = '条件に合う単語がありません';
    } else {
      startBtn.disabled = false;
      const reqCnt = Math.max(1, Math.floor(Number(settings.questionCount) || 10));
      const cnt = settings.questionCount === 'all'
        ? pool.length
        : Math.min(reqCnt, pool.length);
      startBtn.textContent = isPractice
        ? `練習モードで開始（${cnt}問・履歴なし）`
        : `クイズを開始（${cnt}問）`;
    }
  }
}
