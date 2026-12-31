'use strict';

/* toeic_vocab_bridge.js : 1,900語インデックス化・活用形自動検出・苦手語抽出・単語詳細モーダル＆単語帳ジャンプ */

window.ToeicVocabLinker = (() => {
  let formToWord = new Map();
  let idToWord = new Map();
  let indexedCount = -1;

  function addForm(form, wordObj, overwrite) {
    const k = String(form || '').toLowerCase().trim();
    if (!k || k.length < 2) return;
    if (overwrite || !formToWord.has(k)) {
      formToWord.set(k, wordObj);
    }
  }

  function buildIndex(force) {
    const list = (typeof words !== 'undefined' && Array.isArray(words)) ? words : [];
    if (!force && indexedCount === list.length && formToWord.size > 0) return;

    formToWord = new Map();
    idToWord = new Map();
    const irreg = (typeof IRREGULAR_FORMS !== 'undefined') ? IRREGULAR_FORMS : {};

    // 見出し語を最優先登録
    list.forEach(w => {
      if (!w || !w.word) return;
      idToWord.set(w.id, w);
      const clean = String(w.word).replace(/\([^)]*\)/g, '').split('/')[0].trim().toLowerCase();
      if (!clean || /\s/.test(clean)) return;
      addForm(clean, w, true);
    });

    // 活用形・不規則変化を登録（見出し語は上書きしない）
    list.forEach(w => {
      if (!w || !w.word) return;
      const base = String(w.word).replace(/\([^)]*\)/g, '').split('/')[0].trim().toLowerCase();
      if (!base || /\s/.test(base) || base.length < 3) return;

      if (irreg[base]) {
        irreg[base].forEach(f => addForm(f, w, false));
      }

      addForm(base + 's', w, false);
      if (/(s|x|z|ch|sh|o)$/.test(base)) addForm(base + 'es', w, false);
      if (/[^aeiou]y$/.test(base)) addForm(base.slice(0, -1) + 'ies', w, false);

      if (base.endsWith('e')) {
        addForm(base + 'd', w, false);
        addForm(base.slice(0, -1) + 'ing', w, false);
        addForm(base + 'r', w, false);
        addForm(base + 'st', w, false);
      } else if (/[^aeiou]y$/.test(base)) {
        addForm(base.slice(0, -1) + 'ied', w, false);
        addForm(base + 'ing', w, false);
        addForm(base.slice(0, -1) + 'ier', w, false);
        addForm(base.slice(0, -1) + 'iest', w, false);
      } else {
        addForm(base + 'ed', w, false);
        addForm(base + 'ing', w, false);
        addForm(base + 'er', w, false);
        addForm(base + 'est', w, false);
        if (/[aeiou][bcdfgklmnprstvz]$/.test(base)) {
          const last = base.slice(-1);
          addForm(base + last + 'ed', w, false);
          addForm(base + last + 'ing', w, false);
        }
      }
      if (base.endsWith('y')) addForm(base.slice(0, -1) + 'ily', w, false);
      else addForm(base + 'ly', w, false);
    });

    indexedCount = list.length;
  }

  function lookupWord(token) {
    buildIndex(false);
    const low = String(token || '').toLowerCase();
    if (low.length < 3) return null;
    if (formToWord.has(low)) return formToWord.get(low);

    // 屈折・派生語尾の動的フォールバック（例: requirements -> require / implementation -> implement）
    const inflectSuffixes = ['ies', 'ied', 'ing', 'es', 'ed', 'er', 'est', 'ly', 's'];
    for (const suf of inflectSuffixes) {
      if (low.length > suf.length + 2 && low.endsWith(suf)) {
        const stem = low.slice(0, -suf.length);
        if (formToWord.has(stem)) return formToWord.get(stem);
        if (formToWord.has(stem + 'e')) return formToWord.get(stem + 'e');
        if (suf.startsWith('i') && formToWord.has(stem + 'y')) return formToWord.get(stem + 'y');
      }
    }
    const derivSuffixes = ['ments', 'ment', 'ations', 'ation', 'tions', 'tion', 'sions', 'sion', 'ness', 'able', 'ible', 'ive', 'ous', 'al'];
    for (const suf of derivSuffixes) {
      if (low.length > suf.length + 3 && low.endsWith(suf)) {
        const stem = low.slice(0, -suf.length);
        if (formToWord.has(stem)) return formToWord.get(stem);
        if (formToWord.has(stem + 'e')) return formToWord.get(stem + 'e');
        if (formToWord.has(stem + 't')) return formToWord.get(stem + 't');
        if (formToWord.has(stem + 'te')) return formToWord.get(stem + 'te');
      }
    }
    return null;
  }

  function getById(id) {
    buildIndex(false);
    return idToWord.get(Number(id)) || null;
  }

  function esc(str) {
    return typeof escapeHtml === 'function'
      ? escapeHtml(String(str || ''))
      : String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function linkifyPlain(text) {
    const escaped = esc(text);
    return escaped.replace(/\b([A-Za-z]{3,})\b/g, (match) => {
      const hit = lookupWord(match);
      if (!hit) return match;
      return `<button type="button" class="vocab-hit" data-vocab-id="${hit.id}">${match}</button>`;
    });
  }

  function linkifyText(text, evidenceList) {
    const raw = String(text || '');
    const evs = (Array.isArray(evidenceList) ? evidenceList : (evidenceList ? [evidenceList] : []))
      .map(s => String(s || '').trim())
      .filter(s => s.length >= 6);

    if (!evs.length) return linkifyPlain(raw);

    let segments = [{ text: raw, isEv: false }];
    evs.forEach(ev => {
      const next = [];
      const evLow = ev.toLowerCase();
      segments.forEach(seg => {
        if (seg.isEv) { next.push(seg); return; }
        const idx = seg.text.toLowerCase().indexOf(evLow);
        if (idx < 0) { next.push(seg); return; }
        if (idx > 0) next.push({ text: seg.text.slice(0, idx), isEv: false });
        next.push({ text: seg.text.slice(idx, idx + ev.length), isEv: true });
        if (idx + ev.length < seg.text.length) next.push({ text: seg.text.slice(idx + ev.length), isEv: false });
      });
      segments = next;
    });

    return segments.map(seg => {
      const html = linkifyPlain(seg.text);
      return seg.isEv ? `<mark class="toeic-evidence-hl">${html}</mark>` : html;
    }).join('');
  }

  function pickWeakVocab(count = 4) {
    const list = (typeof words !== 'undefined' && Array.isArray(words)) ? words : [];
    if (!list.length) return [];

    const revSet = new Set(typeof reviewIds !== 'undefined' ? reviewIds : []);
    const scored = [];

    list.forEach(w => {
      const st = (typeof getWordStat === 'function') ? getWordStat(w.id) : { attempts: 0, correct: 0, streak: 0 };
      const acquired = (typeof isAcquiredWord === 'function') ? isAcquiredWord(w.id) : false;
      let weight = 0;
      if (revSet.has(w.id)) weight = 100;
      else if (st.attempts > 0 && (st.correct / st.attempts) < 0.7) weight = 85;
      else if (typeof isDueForReview === 'function' && isDueForReview(w.id)) weight = 70;
      else if (!acquired) weight = 40;
      else return;
      scored.push({ word: w, sortKey: weight + Math.random() * 35 });
    });

    scored.sort((a, b) => b.sortKey - a.sortKey);
    return scored.slice(0, count).map(s => s.word);
  }

  function getWeakVocabPoolCount() {
    const list = (typeof words !== 'undefined' && Array.isArray(words)) ? words : [];
    const revSet = new Set(typeof reviewIds !== 'undefined' ? reviewIds : []);
    return list.filter(w => {
      if (revSet.has(w.id)) return true;
      return typeof isAcquiredWord === 'function' ? !isAcquiredWord(w.id) : true;
    }).length;
  }

  return {
    buildIndex,
    lookupWord,
    getById,
    linkifyText,
    pickWeakVocab,
    getWeakVocabPoolCount
  };
})();

window.ToeicVocabModal = (() => {
  let modalEl = null;

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.className = 'modal-backdrop';
    modalEl.id = 'modal-toeic-vocab';
    modalEl.innerHTML = `
      <div class="modal-dialog" role="dialog" aria-modal="true">
        <div id="toeic-vocab-modal-body"></div>
      </div>
    `;
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) close();
    });
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function getStatusLabel(wordId) {
    const st = (typeof getWordStat === 'function') ? getWordStat(wordId) : { attempts: 0, correct: 0 };
    const inRev = (typeof reviewIds !== 'undefined') && reviewIds.includes(wordId);
    const acq = (typeof isAcquiredWord === 'function') && isAcquiredWord(wordId);
    const rate = st.attempts > 0 ? Math.round((st.correct / st.attempts) * 100) : null;
    const statusText = inRev ? '復習リスト中' : (acq ? '習得済み' : (st.attempts > 0 ? '学習中（未習得）' : '未学習'));
    return { st, inRev, acq, rate, statusText };
  }

  function renderContent(wordObj) {
    const body = document.getElementById('toeic-vocab-modal-body');
    if (!body || !wordObj) return;

    const { st, inRev, rate, statusText } = getStatusLabel(wordObj.id);
    const isBm = (typeof bookmarkedIds !== 'undefined') && bookmarkedIds.includes(wordObj.id);
    const ipaText = (typeof getWordPhonetic === 'function') ? getWordPhonetic(wordObj) : (wordObj.phonetic || '');
    const etyHtml = (typeof renderEtymologyDetailHtml === 'function') ? renderEtymologyDetailHtml(wordObj) : '';
    const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s || '') : String(s || ''));

    body.innerHTML = `
      <div class="toeic-vocab-head">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--text-muted);">No.${wordObj.id} / ${esc(wordObj.pos)}</div>
          <div class="toeic-vocab-word">${esc(wordObj.word)}</div>
          ${ipaText ? `<div style="font-size:13px;color:var(--text-sub);margin-top:2px;">${esc(ipaText)}</div>` : ''}
        </div>
        <button type="button" class="toeic-audio-btn" id="tvm-speak">🔊 発音</button>
      </div>

      <div class="toeic-vocab-meta">
        <span class="toeic-pill accent">${esc(statusText)}</span>
        <span class="toeic-pill">${rate !== null ? `正答率 ${rate}% (${st.correct}/${st.attempts})` : '解答履歴なし'}</span>
      </div>

      <div style="font-size:15px;font-weight:800;margin-bottom:10px;line-height:1.5;">${esc(wordObj.meaning)}</div>

      ${wordObj.example ? `
        <div class="toeic-distractor-item" style="margin-bottom:10px;">
          <div style="font-weight:700;margin-bottom:2px;">${esc(wordObj.example)}</div>
          <div style="font-size:12px;color:var(--text-sub);">${esc(wordObj.exampleJa || '')}</div>
        </div>
      ` : ''}

      ${etyHtml ? `<div style="margin-bottom:12px;">${etyHtml}</div>` : ''}

      <div class="modal-actions" style="display:flex;flex-direction:column;gap:8px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button type="button" class="btn-secondary" id="tvm-toggle-review" style="margin:0;padding:9px 8px;font-size:12px;">
            ${inRev ? '✓ 復習リスト済' : '＋ 復習リストに追加'}
          </button>
          <button type="button" class="btn-secondary" id="tvm-toggle-bm" style="margin:0;padding:9px 8px;font-size:12px;">
            ${isBm ? '★ ブックマーク済' : '☆ ブックマーク'}
          </button>
        </div>
        <button type="button" class="btn-primary" id="tvm-jump-vocab" style="padding:10px 12px;font-size:13px;">
          単語帳で開く（No.${wordObj.id}へ移動）
        </button>
        <button type="button" class="btn-secondary" id="tvm-close" style="padding:9px 12px;font-size:13px;">閉じる</button>
      </div>
    `;

    body.querySelector('#tvm-speak').addEventListener('click', () => {
      if (typeof speakEnglish === 'function') speakEnglish(wordObj.word, true);
      else ToeicTTS.speakSentence(wordObj.word);
    });

    body.querySelector('#tvm-toggle-review').addEventListener('click', () => {
      if (typeof toggleIdInArray === 'function' && typeof reviewIds !== 'undefined' && typeof KEYS !== 'undefined') {
        const added = toggleIdInArray(reviewIds, wordObj.id, KEYS.REVIEW);
        if (typeof showToast === 'function') showToast(added ? '単語帳の復習リストに追加しました' : '復習リストから解除しました');
        renderContent(wordObj);
      }
    });

    body.querySelector('#tvm-toggle-bm').addEventListener('click', () => {
      if (typeof toggleIdInArray === 'function' && typeof bookmarkedIds !== 'undefined' && typeof KEYS !== 'undefined') {
        const added = toggleIdInArray(bookmarkedIds, wordObj.id, KEYS.BOOKMARKS);
        if (typeof showToast === 'function') showToast(added ? 'ブックマークに追加しました' : 'ブックマークを解除しました');
        renderContent(wordObj);
      }
    });

    body.querySelector('#tvm-jump-vocab').addEventListener('click', () => {
      close();
      if (window.ToeicMain && typeof ToeicMain.jumpToVocabWord === 'function') {
        ToeicMain.jumpToVocabWord(wordObj.id);
      }
    });

    body.querySelector('#tvm-close').addEventListener('click', close);
  }

  function open(wordId) {
    const wordObj = ToeicVocabLinker.getById(wordId);
    if (!wordObj) return;
    ensureModal();
    renderContent(wordObj);
    modalEl.classList.add('open');
  }

  function close() {
    if (modalEl) modalEl.classList.remove('open');
  }

  document.addEventListener('click', (e) => {
    const hit = e.target.closest && e.target.closest('.vocab-hit');
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    open(hit.dataset.vocabId);
  });

  return { open, close };
})();
