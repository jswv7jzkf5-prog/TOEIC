'use strict';

/* toeic_vocab_bridge.js : 1,900語インデックス化・活用形検出・未登録語の即登録モーダル・既存単語帳モーダル＆ジャンプ連携 */

window.ToeicVocabLinker = (() => {
  let formToWord = new Map();
  let idToWord = new Map();
  let indexedCount = -1;

  // タップ下線の対象外にする超基本機能語（誤タップ防止）
  const STOP_WORDS = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'any', 'can', 'had', 'her', 'was',
    'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now',
    'old', 'see', 'two', 'way', 'who', 'did', 'let', 'put', 'say', 'she', 'too', 'use', 'will',
    'with', 'from', 'that', 'this', 'they', 'have', 'been', 'were', 'what', 'when', 'your',
    'more', 'into', 'over', 'such', 'than', 'them', 'then', 'very', 'just', 'also', 'only',
    'some', 'there', 'their', 'would', 'could', 'should', 'about', 'which', 'while', 'after',
    'before', 'being', 'because', 'here', 'both', 'each', 'much', 'many', 'does', 'must',
    'shall', 'might', 'yes', 'well', 'good', 'time', 'make', 'like', 'come', 'take', 'know',
    'want', 'give', 'work', 'most', 'even', 'back', 'still', 'where', 'please', 'thank',
    'thanks', 'hello', 'sorry', 'really', 'going', 'doing', 'made', 'said', 'went', 'came'
  ]);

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

    list.forEach(w => {
      if (!w || !w.word) return;
      idToWord.set(w.id, w);
      const clean = String(w.word).replace(/\([^)]*\)/g, '').split('/')[0].trim().toLowerCase();
      if (!clean || /\s/.test(clean)) return;
      addForm(clean, w, true);
    });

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

  function findExactByText(wordStr) {
    buildIndex(false);
    const low = String(wordStr || '').trim().toLowerCase();
    const list = (typeof words !== 'undefined' && Array.isArray(words)) ? words : [];
    return list.find(w => w && String(w.word || '').trim().toLowerCase() === low) || null;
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
    const raw = String(text || '');
    const re = /\b([A-Za-z][A-Za-z'-]{2,})\b/g;
    let out = '';
    let lastIdx = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > lastIdx) {
        out += esc(raw.slice(lastIdx, m.index));
      }
      const match = m[1];
      const cleanToken = match.replace(/'s$/i, '');
      const hit = lookupWord(cleanToken);
      if (hit) {
        out += `<button type="button" class="vocab-hit" data-vocab-id="${hit.id}">${esc(match)}</button>`;
      } else {
        const low = cleanToken.toLowerCase();
        if (low.length >= 3 && !STOP_WORDS.has(low) && /^[a-z]+(?:-[a-z]+)*$/.test(low)) {
          out += `<button type="button" class="vocab-miss" data-vocab-word="${esc(cleanToken)}" title="タップして単語帳に登録">${esc(match)}</button>`;
        } else {
          out += esc(match);
        }
      }
      lastIdx = re.lastIndex;
    }
    if (lastIdx < raw.length) {
      out += esc(raw.slice(lastIdx));
    }
    return out;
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

  function refreshMissButtonsForWord(wordObj) {
    if (!wordObj || !wordObj.word) return;
    const targetLow = wordObj.word.toLowerCase();
    document.querySelectorAll('button.vocab-miss').forEach(btn => {
      const tok = String(btn.dataset.vocabWord || '').toLowerCase();
      if (tok === targetLow || lookupWord(tok)?.id === wordObj.id) {
        btn.classList.remove('vocab-miss');
        btn.classList.add('vocab-hit');
        btn.removeAttribute('data-vocab-word');
        btn.dataset.vocabId = String(wordObj.id);
        btn.title = '単語帳データを見る';
      }
    });
  }

  // 既存単語帳（toeic_custom_words_v2）にその場で安全に追加
  function registerCustomWord({ word, phonetic, meaning, pos, example, exampleJa, addToReview }) {
    const cleanWord = String(word || '').trim();
    const cleanMeaning = String(meaning || '').trim();
    if (!cleanWord || !cleanMeaning) {
      throw new Error('英単語と意味は必須だよ');
    }
    if (typeof customWords === 'undefined' || typeof storageSet !== 'function' || typeof KEYS === 'undefined' || typeof rebuildWordsList !== 'function') {
      throw new Error('単語帳データの保存関数が見つかりません');
    }

    const existing = findExactByText(cleanWord);
    const id = existing ? existing.id : ((typeof getMaxWordId === 'function' ? getMaxWordId() : words.length) + 1);
    const entry = {
      id,
      word: cleanWord,
      phonetic: String(phonetic || '').trim(),
      meaning: cleanMeaning,
      pos: String(pos || '名詞').trim(),
      example: String(example || '').trim(),
      exampleJa: String(exampleJa || '').trim(),
      isCustom: true
    };

    const idx = customWords.findIndex(cw => cw && cw.id === id);
    if (idx >= 0) customWords[idx] = entry;
    else customWords.push(entry);

    if (typeof deletedIds !== 'undefined') {
      deletedIds = deletedIds.filter(d => d !== id);
      storageSet(KEYS.DELETED_IDS, deletedIds);
    }
    storageSet(KEYS.CUSTOM_WORDS, customWords);

    if (entry.phonetic && typeof phoneticCache !== 'undefined' && typeof getPhoneticCacheKey === 'function') {
      phoneticCache[getPhoneticCacheKey(cleanWord, entry.pos)] = {
        ipa: entry.phonetic,
        src: 'manual',
        dialect: 'US',
        confidence: 'high',
        pos: (typeof getPrimaryPos === 'function') ? getPrimaryPos(entry.pos) : '',
        note: 'Part 2〜7から即登録',
        audioUrl: '',
        checkedAt: Date.now()
      };
      storageSet(KEYS.PHONETICS, phoneticCache);
    }

    if (addToReview && typeof reviewIds !== 'undefined' && !reviewIds.includes(id)) {
      reviewIds.push(id);
      storageSet(KEYS.REVIEW, reviewIds);
    }

    rebuildWordsList();
    buildIndex(true);

    const badge = document.getElementById('header-word-count');
    if (badge && typeof words !== 'undefined') badge.textContent = `${words.length}語`;
    refreshMissButtonsForWord(entry);

    return { entry, isUpdate: !!existing };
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

  function applyMissUnderlineBodyClass() {
    const on = ToeicStorage.getSettings().showMissUnderline !== false;
    document.body.classList.toggle('toeic-show-miss', on);
  }

  return {
    buildIndex,
    lookupWord,
    findExactByText,
    getById,
    linkifyText,
    registerCustomWord,
    pickWeakVocab,
    getWeakVocabPoolCount,
    applyMissUnderlineBodyClass
  };
})();

window.ToeicVocabModal = (() => {
  let detailModalEl = null;
  let addModalEl = null;

  function esc(s) {
    return typeof escapeHtml === 'function' ? escapeHtml(s || '') : String(s || '');
  }

  function ensureDetailModal() {
    if (detailModalEl) return detailModalEl;
    detailModalEl = document.createElement('div');
    detailModalEl.className = 'modal-backdrop';
    detailModalEl.id = 'modal-toeic-vocab';
    detailModalEl.innerHTML = `<div class="modal-dialog" role="dialog" aria-modal="true"><div id="toeic-vocab-modal-body"></div></div>`;
    detailModalEl.addEventListener('click', (e) => {
      if (e.target === detailModalEl) close();
    });
    document.body.appendChild(detailModalEl);
    return detailModalEl;
  }

  function ensureAddModal() {
    if (addModalEl) return addModalEl;
    addModalEl = document.createElement('div');
    addModalEl.className = 'modal-backdrop';
    addModalEl.id = 'modal-toeic-vocab-add';
    addModalEl.innerHTML = `<div class="modal-dialog" role="dialog" aria-modal="true"><div id="toeic-vocab-add-body"></div></div>`;
    addModalEl.addEventListener('click', (e) => {
      if (e.target === addModalEl) closeAdd();
    });
    document.body.appendChild(addModalEl);
    return addModalEl;
  }

  function getStatusLabel(wordId) {
    const st = (typeof getWordStat === 'function') ? getWordStat(wordId) : { attempts: 0, correct: 0 };
    const inRev = (typeof reviewIds !== 'undefined') && reviewIds.includes(wordId);
    const acq = (typeof isAcquiredWord === 'function') && isAcquiredWord(wordId);
    const rate = st.attempts > 0 ? Math.round((st.correct / st.attempts) * 100) : null;
    const statusText = inRev ? '復習リスト中' : (acq ? '習得済み' : (st.attempts > 0 ? '学習中（未習得）' : '未学習'));
    return { st, inRev, acq, rate, statusText };
  }

  function renderDetail(wordObj) {
    const body = document.getElementById('toeic-vocab-modal-body');
    if (!body || !wordObj) return;

    const { st, inRev, rate, statusText } = getStatusLabel(wordObj.id);
    const isBm = (typeof bookmarkedIds !== 'undefined') && bookmarkedIds.includes(wordObj.id);
    const ipaText = (typeof getWordPhonetic === 'function') ? getWordPhonetic(wordObj) : (wordObj.phonetic || '');
    const etyHtml = (typeof renderEtymologyDetailHtml === 'function') ? renderEtymologyDetailHtml(wordObj) : '';
    const relHtml = (typeof renderWordRelationPanelsHtml === 'function')
      ? renderWordRelationPanelsHtml(wordObj, { includeSynonyms: true, context: 'modal' })
      : '';

    body.innerHTML = `
      <div class="toeic-vocab-head">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--text-muted);">No.${wordObj.id} / ${esc(wordObj.pos)} ${wordObj.isCustom ? '（追加単語）' : ''}</div>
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

      ${etyHtml ? `<div style="margin-bottom:10px;">${etyHtml}</div>` : ''}
      ${relHtml ? `<div style="margin-bottom:12px;">${relHtml}</div>` : ''}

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
        renderDetail(wordObj);
      }
    });

    body.querySelector('#tvm-toggle-bm').addEventListener('click', () => {
      if (typeof toggleIdInArray === 'function' && typeof bookmarkedIds !== 'undefined' && typeof KEYS !== 'undefined') {
        const added = toggleIdInArray(bookmarkedIds, wordObj.id, KEYS.BOOKMARKS);
        if (typeof showToast === 'function') showToast(added ? 'ブックマークに追加しました' : 'ブックマークを解除しました');
        renderDetail(wordObj);
      }
    });

    body.querySelector('#tvm-jump-vocab').addEventListener('click', () => {
      close();
      const playView = document.getElementById('view-toeic-play');
      const inPart27 = !!(playView && playView.classList.contains('active'));
      if (inPart27 && window.ToeicMain && typeof ToeicMain.jumpToVocabWord === 'function') {
        ToeicMain.jumpToVocabWord(wordObj.id);
      } else if (typeof vocabState !== 'undefined' && typeof getVocabFilteredList === 'function' && typeof renderVocab === 'function' && typeof showView === 'function') {
        if (typeof stopQuizTimer === 'function') stopQuizTimer();
        const targetLevel = Math.max(0, Math.floor((wordObj.id - 1) / 100));
        vocabState.search = '';
        vocabState.pos = 'all';
        vocabState.flag = 'all';
        vocabState.sort = 'id-asc';
        vocabState.level = String(targetLevel);
        const { filtered } = getVocabFilteredList();
        const idx = filtered.findIndex(w => w.id === wordObj.id);
        vocabState.limit = Math.max(100, idx >= 0 ? idx + 10 : 100);
        renderVocab();
        showView('view-vocab', true);
        setTimeout(() => {
          const card = document.getElementById(`vocab-card-${wordObj.id}`);
          if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (typeof pulseHighlightElement === 'function') pulseHighlightElement(card);
          }
        }, 60);
      } else if (window.ToeicMain && typeof ToeicMain.jumpToVocabWord === 'function') {
        ToeicMain.jumpToVocabWord(wordObj.id);
      }
    });

    body.querySelector('#tvm-close').addEventListener('click', close);
  }

  function open(wordId) {
    const wordObj = ToeicVocabLinker.getById(wordId);
    if (!wordObj) return;
    ensureDetailModal();
    renderDetail(wordObj);
    detailModalEl.classList.add('open');
  }

  function close() {
    if (detailModalEl) detailModalEl.classList.remove('open');
  }

  function openQuickAdd(rawWord, contextText) {
    ensureAddModal();
    const body = document.getElementById('toeic-vocab-add-body');
    const cleanInit = String(rawWord || '').trim();
    const hasApi = !!String(ToeicStorage.getSettings().apiKey || '').trim();

    body.innerHTML = `
      <div class="toeic-vocab-head">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--accent);">単語帳にすぐ追加</div>
          <h2 class="modal-title" style="margin:2px 0 0;">${cleanInit ? `「${esc(cleanInit)}」を登録` : '未登録の単語・熟語を登録'}</h2>
        </div>
        <button type="button" class="toeic-audio-btn" id="tva-speak">🔊 発音</button>
      </div>

      <div id="tva-ai-status" class="toeic-ai-status hidden"></div>

      <div class="form-group">
        <label for="tva-word">英単語・熟語（原形・見出し語）</label>
        <div class="input-with-btn">
          <input type="text" id="tva-word" value="${esc(cleanInit)}" placeholder="例: discrepancy / in light of">
          <button type="button" class="btn-sm primary" id="tva-ai-fill" style="flex-shrink:0;">AI自動入力</button>
        </div>
      </div>

      <div class="form-group">
        <label for="tva-meaning">意味（日本語）</label>
        <input type="text" id="tva-meaning" placeholder="例: 食い違い、矛盾">
      </div>

      <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:8px;">
        <div class="form-group">
          <label for="tva-pos">品詞</label>
          <select id="tva-pos">
            <option value="名詞">名詞</option>
            <option value="動詞">動詞</option>
            <option value="形容詞">形容詞</option>
            <option value="副詞・その他">副詞・その他</option>
          </select>
        </div>
        <div class="form-group">
          <label for="tva-phonetic">発音記号（IPA）</label>
          <input type="text" id="tva-phonetic" placeholder="/dɪˈskrɛpənsi/">
        </div>
      </div>

      <div class="form-group">
        <label for="tva-ex">英語例文（任意）</label>
        <textarea id="tva-ex" rows="2" placeholder="例文を入力またはAI自動入力">${esc(cleanInit && contextText ? String(contextText).slice(0, 220) : '')}</textarea>
      </div>

      <div class="form-group">
        <label for="tva-exja">例文の和訳（任意）</label>
        <textarea id="tva-exja" rows="2"></textarea>
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;margin:6px 0 12px;cursor:pointer;">
        <input type="checkbox" id="tva-add-review" checked style="width:18px;height:18px;">
        <span>単語帳の「復習リスト」にもすぐ入れる</span>
      </label>

      <div class="modal-actions" style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="btn-primary" id="tva-save">単語帳に保存する</button>
        <button type="button" class="btn-secondary" id="tva-cancel">キャンセル</button>
      </div>
    `;

    const wordInp = body.querySelector('#tva-word');
    const meanInp = body.querySelector('#tva-meaning');
    const posSel = body.querySelector('#tva-pos');
    const phInp = body.querySelector('#tva-phonetic');
    const exInp = body.querySelector('#tva-ex');
    const exJaInp = body.querySelector('#tva-exja');
    const revChk = body.querySelector('#tva-add-review');
    const statusEl = body.querySelector('#tva-ai-status');
    const aiBtn = body.querySelector('#tva-ai-fill');

    function setStatus(msg, isErr) {
      if (!msg) { statusEl.classList.add('hidden'); return; }
      statusEl.textContent = msg;
      statusEl.className = 'toeic-ai-status' + (isErr ? ' err' : '');
    }

    async function runAutoFill() {
      const targetWord = wordInp.value.trim();
      if (!targetWord) {
        setStatus('先に英単語を入力してね', true);
        return;
      }
      if (!hasApi) {
        setStatus('APIキー未設定のため発音記号のみ辞書検索中...', false);
        if (typeof fetchPhoneticOnline === 'function') {
          try {
            const ipa = await fetchPhoneticOnline(targetWord, true, posSel.value, '', { mode: 'fast' });
            if (ipa) { phInp.value = ipa; setStatus('発音記号を取得したよ。意味だけ入力してね！', false); }
            else setStatus('意味を手入力して保存してね', false);
          } catch (e) { setStatus('意味を手入力して保存してね', false); }
        }
        return;
      }

      aiBtn.disabled = true;
      setStatus('AIで意味・品詞・発音記号・例文を取得中...', false);
      try {
        const info = await ToeicAPI.lookupWordInfo(targetWord, contextText || '');
        if (info.lemma) wordInp.value = String(info.lemma).trim();
        if (info.meaning) meanInp.value = String(info.meaning).trim();
        if (info.pos) {
          const pStr = String(info.pos);
          if (pStr.includes('動')) posSel.value = '動詞';
          else if (pStr.includes('形')) posSel.value = '形容詞';
          else if (pStr.includes('副') || pStr.includes('他') || pStr.includes('前') || pStr.includes('接')) posSel.value = '副詞・その他';
          else posSel.value = '名詞';
        }
        if (info.phonetic) phInp.value = String(info.phonetic).trim();
        if (info.example) exInp.value = String(info.example).trim();
        if (info.exampleJa) exJaInp.value = String(info.exampleJa).trim();

        const already = ToeicVocabLinker.findExactByText(wordInp.value);
        if (already) {
          setStatus(`✓ 原形「${already.word}」は単語帳 No.${already.id} に登録済みだよ（保存で上書き更新も可）`, false);
        } else {
          const diffNote = (cleanInit && wordInp.value.toLowerCase() !== cleanInit.toLowerCase()) ? `（${cleanInit} → 原形 ${wordInp.value}）` : '';
          setStatus(`✓ 自動入力できたよ！${diffNote} 内容を確認して「保存」を押してね`, false);
        }
      } catch (err) {
        setStatus('自動入力に失敗したよ：' + (err.message || '通信エラー'), true);
      } finally {
        aiBtn.disabled = false;
      }
    }

    body.querySelector('#tva-speak').addEventListener('click', () => {
      const w = wordInp.value.trim();
      if (!w) return;
      if (typeof speakEnglish === 'function') speakEnglish(w, true);
      else ToeicTTS.speakSentence(w);
    });
    aiBtn.addEventListener('click', runAutoFill);
    body.querySelector('#tva-cancel').addEventListener('click', closeAdd);

    body.querySelector('#tva-save').addEventListener('click', () => {
      try {
        const { entry, isUpdate } = ToeicVocabLinker.registerCustomWord({
          word: wordInp.value.trim(),
          meaning: meanInp.value.trim(),
          pos: posSel.value,
          phonetic: phInp.value.trim(),
          example: exInp.value.trim(),
          exampleJa: exJaInp.value.trim(),
          addToReview: revChk.checked
        });
        closeAdd();
        if (typeof showToast === 'function') {
          showToast(isUpdate ? `No.${entry.id}「${entry.word}」を更新したよ` : `単語帳 No.${entry.id} に「${entry.word}」を追加したよ！`);
        }
      } catch (err) {
        setStatus(err.message, true);
      }
    });

    addModalEl.classList.add('open');

    // タップした単語が指定されていれば自動で辞書検索をスタート
    if (cleanInit) {
      runAutoFill();
    } else {
      setTimeout(() => wordInp.focus(), 80);
    }
  }

  function closeAdd() {
    if (addModalEl) addModalEl.classList.remove('open');
  }

  // ドキュメント全体で .vocab-hit（既登録）と .vocab-miss（未登録）のクリックを委譲
  document.addEventListener('click', (e) => {
    const hit = e.target.closest && e.target.closest('.vocab-hit');
    if (hit) {
      e.preventDefault();
      e.stopPropagation();
      open(hit.dataset.vocabId);
      return;
    }
    const miss = e.target.closest && e.target.closest('.vocab-miss');
    if (miss) {
      e.preventDefault();
      e.stopPropagation();
      const parent = miss.closest('.toeic-doc-body, .toeic-chat-msg, .toeic-turn, .toeic-q-stem, .toeic-sum-row, .toeic-distractor-item, .toeic-rationale-box, .toeic-svoc-box, .toeic-chat-bubble') || miss.parentElement;
      const ctx = parent ? String(parent.innerText || parent.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 260) : '';
      openQuickAdd(miss.dataset.vocabWord, ctx);
    }
  });

  return { open, close, openQuickAdd, closeAdd };
})();
