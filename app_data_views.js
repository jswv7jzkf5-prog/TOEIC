'use strict';

/* app_data_views.js : 履歴・学習カレンダー・JSONバックアップ・単語帳・CSV */

/* =========================================================
   14. 履歴画面・学習カレンダー・JSONバックアップ
   ========================================================= */
function renderStudyCalendar() {
  const todayEl = document.getElementById('stat-today-count');
  const streakEl = document.getElementById('stat-streak-days');
  const totalEl = document.getElementById('stat-total-answers');
  const gridEl = document.getElementById('study-calendar-grid');
  const detailEl = document.getElementById('study-calendar-detail');

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = formatDateKey(today);
  const todayCnt = Number(dailyLog[todayKey]) || 0;

  let totalCnt = 0;
  Object.keys(dailyLog).forEach(k => { totalCnt += (Number(dailyLog[k]) || 0); });

  // 連続学習日数計算（今日が0なら昨日から遡る）
  let streakDays = 0;
  const cursor = new Date(today);
  if ((Number(dailyLog[formatDateKey(cursor)]) || 0) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((Number(dailyLog[formatDateKey(cursor)]) || 0) > 0) {
    streakDays++;
    cursor.setDate(cursor.getDate() - 1);
  }

  if (todayEl) todayEl.textContent = `${todayCnt}問`;
  if (streakEl) streakEl.textContent = `${streakDays}日`;
  if (totalEl) totalEl.textContent = `${totalCnt}問`;

  if (gridEl) {
    let html = '';
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = formatDateKey(d);
      const cnt = Number(dailyLog[key]) || 0;
      const lv = cnt === 0 ? 0 : (cnt < 10 ? 1 : (cnt < 30 ? 2 : 3));
      const isToday = (i === 0) ? ' is-today' : '';
      html += `<button type="button" class="cal-cell lv-${lv}${isToday}" data-cal-date="${key}" data-cal-cnt="${cnt}" aria-label="${key} ${cnt}問">${d.getDate()}</button>`;
    }
    gridEl.innerHTML = html;
  }
  if (detailEl) detailEl.textContent = `${todayKey}：${todayCnt}問`;
}

function renderHistory() {
  renderStudyCalendar();
  const listEl = document.getElementById('history-list');
  if (!listEl) return;
  if (historyList.length === 0) {
    listEl.innerHTML = '<div class="empty-state">まだ学習履歴がありません。</div>';
    return;
  }
  listEl.innerHTML = historyList.map(h => `
    <div class="history-item">
      <div>
        <div style="font-weight:800;font-size:14px;">${escapeHtml(h.label)}</div>
        <div style="font-size:12px;color:var(--text-sub);margin-top:2px;">${escapeHtml(h.date)} ・ ${formatDuration(h.durationSec || 0)}</div>
      </div>
      <div>
        <div class="history-rate">${h.rate}%</div>
        <div style="font-size:11px;color:var(--text-sub);text-align:right;font-weight:600;">${h.correct} / ${h.total}問</div>
      </div>
    </div>
  `).join('');
}

function exportJsonBackup() {
  const payload = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    stats,
    reviewIds,
    bookmarkedIds,
    masteredIds,
    notes,
    historyList,
    dailyLog,
    customWords,
    deletedIds,
    phoneticCache
  };
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `toeic_backup_${ymd}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('JSONバックアップを書き出しました');
}

/* =========================================================
   15. 単語帳画面 & CSV入出力 & デバッグ表示
   ========================================================= */
function renderVocabLevelOptions() {
  const sel = document.getElementById('vocab-filter-level');
  if (!sel) return;
  const maxId = getMaxWordId();
  const numLevels = Math.max(1, Math.ceil(maxId / 100));
  let html = '<option value="all">レベル：すべて</option>';
  for (let i = 0; i < numLevels; i++) {
    html += `<option value="${i}">${i * 100 + 1}〜${(i + 1) * 100}</option>`;
  }
  sel.innerHTML = html;
  sel.value = vocabState.level;
}

function renderVocabDebug() {
  const body = document.getElementById('vocab-debug-body');
  if (!body) return;
  const chunkDetail = chunkCounts.length > 0
    ? chunkCounts.map((c, i) => `#${i + 1}:${c}語`).join(' / ')
    : 'ファイル未検出';
  body.innerHTML = `
    <div>内蔵データ：<strong>${builtInWords.length}語</strong>（${chunkCounts.length}ファイル読込：${escapeHtml(chunkDetail)}）</div>
    <div>カスタム・編集：<strong>${customWords.length}語</strong> ／ 削除済：<strong>${deletedIds.length}語</strong> ／ 有効合計：<strong>${words.length}語</strong></div>
  `;
}

function getVocabBaseFiltered() {
  const q = vocabState.search.trim().toLowerCase();
  return words.filter(w => {
    if (q) {
      const matchId = String(w.id).includes(q);
      const matchWord = w.word.toLowerCase().includes(q);
      const matchMean = w.meaning.toLowerCase().includes(q);
      const matchNote = String(notes[w.id] || '').toLowerCase().includes(q);
      const matchPh = getWordPhonetic(w).toLowerCase().includes(q);
      const etyInfo = analyzeWordEtymology(w);
      const matchEty = !!(etyInfo && etyInfo.searchText && etyInfo.searchText.includes(q));
      if (!matchId && !matchWord && !matchMean && !matchNote && !matchPh && !matchEty) return false;
    }
    if (vocabState.level !== 'all') {
      const idx = Number(vocabState.level);
      if (w.id < idx * 100 + 1 || w.id > (idx + 1) * 100) return false;
    }
    if (vocabState.pos !== 'all' && normalizePos(w.pos) !== vocabState.pos) return false;
    return true;
  });
}

function getVocabFilteredList() {
  const revSet = new Set(reviewIds);
  const bmSet = new Set(bookmarkedIds);
  const masSet = new Set(masteredIds);
  const base = getVocabBaseFiltered();

  const filtered = base.filter(w => {
    const cat = getWordColorCategory(w.id);
    if (vocabState.flag === 'instant') {
      if (cat !== 'instant') return false;
    } else if (vocabState.flag === 'slow') {
      if (cat !== 'slow') return false;
    } else if (vocabState.flag === 'wrong') {
      if (cat !== 'wrong') return false;
    } else if (vocabState.flag === 'unseen') {
      if (cat !== 'unseen') return false;
    } else if (vocabState.flag === 'phonetic-check') {
      if (!needsPhoneticReverify(w)) return false;
    } else if (vocabState.flag === 'acquired') {
      if (!isAcquiredWord(w.id)) return false;
    } else if (vocabState.flag === 'unacquired') {
      if (isAcquiredWord(w.id)) return false;
    } else if (vocabState.flag === 'weak') {
      const s = getWordStat(w.id);
      const isLow = s.attempts > 0 && (s.correct / s.attempts) < 0.5;
      if (!revSet.has(w.id) && !isLow) return false;
    } else if (vocabState.flag === 'bookmark') {
      if (!bmSet.has(w.id)) return false;
    } else if (vocabState.flag === 'mastered') {
      if (!masSet.has(w.id)) return false;
    } else if (vocabState.flag === 'unmastered') {
      if (masSet.has(w.id)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const sa = getWordStat(a.id);
    const sb = getWordStat(b.id);
    if (vocabState.sort === 'id-desc') return b.id - a.id;
    if (vocabState.sort === 'rate-asc') {
      const ra = sa.attempts ? sa.correct / sa.attempts : 2;
      const rb = sb.attempts ? sb.correct / sb.attempts : 2;
      return ra - rb || a.id - b.id;
    }
    if (vocabState.sort === 'unseen') {
      return (sa.attempts === 0 ? 0 : 1) - (sb.attempts === 0 ? 0 : 1) || a.id - b.id;
    }
    if (vocabState.sort === 'oldest') {
      return (sa.lastAnsweredAt || 0) - (sb.lastAnsweredAt || 0) || a.id - b.id;
    }
    if (vocabState.sort === 'slowest') {
      const ta = typeof sa.lastResponseMs === 'number' ? sa.lastResponseMs : -1;
      const tb = typeof sb.lastResponseMs === 'number' ? sb.lastResponseMs : -1;
      return tb - ta || a.id - b.id;
    }
    return a.id - b.id;
  });

  return { base, filtered };
}

function renderVocab() {
  renderVocabLevelOptions();
  renderVocabDebug();
  const bmSet = new Set(bookmarkedIds);
  const masSet = new Set(masteredIds);

  const searchInp = document.getElementById('vocab-search');
  if (searchInp && document.activeElement !== searchInp && searchInp.value !== vocabState.search) {
    searchInp.value = vocabState.search;
  }
  const posSel = document.getElementById('vocab-filter-pos');
  if (posSel && posSel.value !== vocabState.pos) posSel.value = vocabState.pos;
  const flagSel = document.getElementById('vocab-filter-flag');
  if (flagSel && flagSel.value !== vocabState.flag) flagSel.value = vocabState.flag;
  const sortSel = document.getElementById('vocab-sort');
  if (sortSel && sortSel.value !== vocabState.sort) sortSel.value = vocabState.sort;

  const toggleAllBtn = document.getElementById('btn-vocab-toggle-all-meanings');
  if (toggleAllBtn) {
    toggleAllBtn.textContent = vocabState.hideAllMeanings ? '意味をすべて表示' : '意味をすべて隠す';
    toggleAllBtn.classList.toggle('active-flag', !!vocabState.hideAllMeanings);
  }

  const { base, filtered } = getVocabFilteredList();

  // 色分け件数サマリー（クリックでワンタップ絞り込み）
  const summaryEl = document.getElementById('vocab-status-summary');
  if (summaryEl) {
    const counts = { instant: 0, slow: 0, wrong: 0, unseen: 0 };
    base.forEach(w => { counts[getWordColorCategory(w.id)]++; });
    const pills = [
      { key: 'instant', cls: 'is-instant', label: `○ 即答・正解 ${counts.instant}` },
      { key: 'slow',    cls: 'is-slow',    label: `△ 遅め正解 ${counts.slow}` },
      { key: 'wrong',   cls: 'is-wrong',   label: `× 解けなかった ${counts.wrong}` },
      { key: 'unseen',  cls: 'is-unseen',  label: `・未出題 ${counts.unseen}` }
    ];
    summaryEl.innerHTML = pills.map(p => {
      const active = vocabState.flag === p.key ? ' active-filter' : '';
      return `<button type="button" class="vocab-status-pill ${p.cls}${active}" data-vocab-quick-flag="${p.key}">${p.label}</button>`;
    }).join('');
  }

  const countLbl = document.getElementById('vocab-count-label');
  if (countLbl) countLbl.textContent = `${filtered.length}語（全${words.length}語中）`;

  const listEl = document.getElementById('vocab-list');
  const moreBtn = document.getElementById('btn-vocab-more');
  if (!listEl) return;

  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="empty-state">条件に一致する単語がありません。</div>';
    if (moreBtn) moreBtn.classList.add('hidden');
    return;
  }

  const slice = filtered.slice(0, vocabState.limit);
  listEl.innerHTML = slice.map(w => {
    const s = getWordStat(w.id);
    const cat = getWordColorCategory(w.id);
    const catCls = `is-${cat}`;
    const secTxt = typeof s.lastResponseMs === 'number' ? formatResponseSec(s.lastResponseMs) : '';
    let badgeText = '未出題';
    if (cat === 'instant') badgeText = s.lastMode === 'writing' ? '○ 書取正解' : (secTxt ? `○ 即答 ${secTxt}` : '○ 即答');
    else if (cat === 'slow') badgeText = secTxt ? `△ 遅め ${secTxt}` : '△ 遅め';
    else if (cat === 'wrong') badgeText = s.attempts === 0 ? '× 要復習' : '× 解けず';

    const rate = s.attempts ? Math.round((s.correct / s.attempts) * 100) : 0;
    const statHtml = s.attempts === 0
      ? '<span class="mini-stat-text">未出題</span>'
      : `<div class="mini-bar-wrap">
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${rate}%"></div></div>
          <span class="mini-stat-text">正解 ${s.correct}/${s.attempts}回（${rate}%）${secTxt ? `・${secTxt}` : ''}</span>
        </div>`;
    const isBm = bmSet.has(w.id);
    const isMas = masSet.has(w.id);
    const noteTxt = notes[w.id] || '';
    const syns = getSynonymsForWord(w);
    const synBtn = syns.length > 0 ? `<button type="button" class="btn-sm" data-toggle-syn="${w.id}">類似語(${syns.length})</button>` : '';
    const isMeaningHidden = vocabState.hideAllMeanings
      ? !vocabState.hiddenMeaningIds.has(w.id)
      : vocabState.hiddenMeaningIds.has(w.id);
    const etymologyHtml = renderEtymologyDetailHtml(w);
    const relPanelsHtml = (typeof renderWordRelationPanelsHtml === 'function')
      ? renderWordRelationPanelsHtml(w, { includeSynonyms: true, context: 'vocab' })
      : '';

    return `<div class="vocab-card ${catCls}" id="vocab-card-${w.id}">
      <div class="vocab-head">
        <div>
          <span class="vocab-id">No.${w.id}</span>
          <span class="vocab-word">${escapeHtml(w.word)}</span>
          ${renderPhoneticInlineHtml(w)}
          <span class="cr-pos">${escapeHtml(w.pos)}</span>
          <span class="vocab-status-badge ${catCls}">${badgeText}</span>
        </div>
        <button type="button" class="icon-btn" data-speak-btn="${escapeHtml(w.word)}" aria-label="発音" style="width:32px;height:32px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
        </button>
      </div>
      <div class="vocab-meaning-wrap">
        <button type="button" class="vocab-meaning${isMeaningHidden ? ' is-masked' : ''}" data-toggle-meaning="${w.id}" aria-pressed="${isMeaningHidden ? 'true' : 'false'}" title="タップで意味の表示/非表示を切替">
          <span class="vocab-meaning-text">${escapeHtml(w.meaning)}</span>
          <span class="vocab-meaning-mask-label">タップで意味を表示</span>
        </button>
      </div>
      ${etymologyHtml}
      ${noteTxt ? `<div class="vocab-note-pill">✎ ${escapeHtml(noteTxt)}</div>` : ''}
      ${w.example ? `<div class="vocab-ex"><div>${escapeHtml(w.example)}</div><div>${escapeHtml(w.exampleJa)}</div></div>` : ''}
      ${relPanelsHtml}
      <div class="vocab-foot">
        <div>${statHtml}</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" class="btn-sm${isBm ? ' active-flag' : ''}" data-vocab-bm="${w.id}">${isBm ? '★' : '☆'}</button>
          <button type="button" class="btn-sm${isMas ? ' active-flag' : ''}" data-vocab-mas="${w.id}">${isMas ? '✓済' : '覚えた'}</button>
          <button type="button" class="btn-sm" data-vocab-note="${w.id}">メモ</button>
          ${synBtn}
          <button type="button" class="btn-sm" data-edit-word="${w.id}">編集</button>
          <button type="button" class="btn-sm" data-delete-word="${w.id}">削除</button>
        </div>
      </div>
      <div class="syn-list hidden" id="vocab-syn-${w.id}" style="margin-top:8px;"></div>
    </div>`;
  }).join('');

  if (moreBtn) {
    const remain = filtered.length - slice.length;
    moreBtn.classList.toggle('hidden', remain <= 0);
    moreBtn.textContent = `さらに表示（残り${remain}件）`;
  }
}

async function runBulkFetchPhonetics(verifyMode) {
  const btnFetch = document.getElementById('btn-vocab-fetch-phonetics');
  const btnVerify = document.getElementById('btn-vocab-verify-phonetics');
  const activeBtn = verifyMode ? btnVerify : btnFetch;
  const resetLabels = () => {
    if (btnFetch) { btnFetch.disabled = false; btnFetch.textContent = '発音：未取得を取得'; }
    if (btnVerify) { btnVerify.disabled = false; btnVerify.textContent = '発音を高精度再検証'; }
  };

  if (bulkPhoneticRunning) {
    bulkPhoneticRunning = false;
    resetLabels();
    showToast('発音記号の取得を停止しました');
    return;
  }

  const { filtered } = getVocabFilteredList();
  const targets = verifyMode
    ? filtered.filter(w => needsPhoneticReverify(w))
    : filtered.filter(w => !getWordPhonetic(w));

  if (targets.length === 0) {
    showToast(verifyMode ? '再検証が必要な単語はありません（高精度取得済）' : '表示中の単語はすべて発音記号が取得済みです');
    return;
  }

  bulkPhoneticRunning = true;
  if (verifyMode && btnFetch) btnFetch.disabled = true;
  if (!verifyMode && btnVerify) btnVerify.disabled = true;
  let updated = 0;
  let done = 0;
  let rateLimited = false;
  showToast(verifyMode ? `${targets.length}語を高精度再検証中（Wiktionary/DictAPI/CMUdict）...` : `未取得 ${targets.length}語の発音記号を取得中...`);

  for (let i = 0; i < targets.length; i++) {
    if (!bulkPhoneticRunning) break;
    const w = targets[i];
    done++;
    if (activeBtn) activeBtn.textContent = `停止（${done}/${targets.length}）`;
    try {
      const ph = await fetchPhoneticOnline(w.word, !!verifyMode, w.pos, w.meaning, {
        mode: verifyMode ? 'deep' : 'fast'
      });
      if (ph) updated++;
    } catch (e) {
      if (e && e.isRateLimit) {
        rateLimited = true;
        break;
      }
    }
    if (bulkPhoneticRunning && i + 1 < targets.length) {
      await new Promise(r => setTimeout(r, verifyMode ? 450 : 320));
    }
  }

  bulkPhoneticRunning = false;
  resetLabels();
  if (rateLimited) {
    showToast(`通信制限のため中断（${updated}語更新）。少し待ってから再開してね`);
  } else {
    showToast(`発音記号を ${updated}語 ${verifyMode ? '再検証・更新' : '取得'}しました`);
  }
}

// RFC4180準拠 CSVパーサ
function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;
  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cur += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\r' && next === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else { cur += ch; }
    }
  }
  if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
  return rows;
}

function csvEscape(val) {
  const s = String(val == null ? '' : val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function exportCsv() {
  const header = 'level,word,meaning,pos,example,exampleJa,phonetic';
  const lines = words.map(w => [w.id, w.word, w.meaning, w.pos, w.example, w.exampleJa, getWordPhonetic(w)].map(csvEscape).join(','));
  const csv = '\uFEFF' + [header].concat(lines).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `toeic_words_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('CSVをエクスポートしました');
}

function importCsv(text) {
  const rows = parseCsvText(text);
  if (rows.length === 0) { showToast('CSVデータが空です'); return; }
  let added = 0, updated = 0;
  let nextId = getMaxWordId() + 1;
  const customMap = new Map(customWords.map(w => [w.id, w]));
  const allIds = new Set(words.map(w => w.id));

  rows.forEach((cols, idx) => {
    if (cols.length < 3) return;
    const c0 = (cols[0] || '').trim();
    const c1 = (cols[1] || '').trim();
    const c2 = (cols[2] || '').trim();
    if (idx === 0 && (c0.toLowerCase() === 'level' || c0.toLowerCase() === 'id') && c1.toLowerCase() === 'word') return;
    if (!c1 || !c2) return;

    const parsedId = Number(c0);
    const id = (c0 !== '' && !isNaN(parsedId) && parsedId > 0) ? Math.floor(parsedId) : nextId++;
    if (id >= nextId) nextId = id + 1;

    const obj = {
      id,
      word: c1,
      meaning: c2,
      pos: (cols[3] || '').trim(),
      example: (cols[4] || '').trim(),
      exampleJa: (cols[5] || '').trim(),
      phonetic: (cols[6] || '').trim(),
      isCustom: true
    };
    if (allIds.has(id)) updated++;
    else added++;
    allIds.add(id);
    customMap.set(id, obj);
    deletedIds = deletedIds.filter(d => d !== id);
  });

  customWords = Array.from(customMap.values());
  storageSet(KEYS.CUSTOM_WORDS, customWords);
  storageSet(KEYS.DELETED_IDS, deletedIds);
  rebuildWordsList();
  renderHome();
  renderVocab();
  closeModal('modal-csv-import');
  showToast(`追加 ${added}語 / 更新 ${updated}語`);
}
