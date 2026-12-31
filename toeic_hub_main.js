'use strict';

/* toeic_hub_main.js : Part選択ホーム・復習/弱点分析・統合設定画面・4タブルーティング＆演習進行統括 */

window.ToeicHubUI = (() => {
  const PARTS_META = [
    { part: 2, name: '応答問題', desc: '音声を聞いて最適な3択応答を選ぶ' },
    { part: 3, name: '会話問題', desc: '男女の会話TTS＋設問3問セット' },
    { part: 4, name: '説明文問題', desc: 'アナウンス・留守電＋設問3問' },
    { part: 5, name: '短文穴埋め', desc: '品詞・文法・語彙の即答トレーニング' },
    { part: 6, name: '長文穴埋め', desc: 'ビジネス文書の4空所＋文挿入問題' },
    { part: 7, name: '長文読解', desc: 'メール・記事・チャットの読解演習' }
  ];

  function renderHub(container) {
    if (!container) return;
    const s = ToeicStorage.getSettings();
    const st = ToeicStorage.getStats();
    const weakCount = ToeicVocabLinker.getWeakVocabPoolCount();
    const hasKey = !!String(s.apiKey || '').trim();

    container.innerHTML = `
      ${!hasKey ? `
        <div class="notice-banner" style="margin-bottom:12px;">
          まだGemini APIキーが未設定だよ。「設定」タブでキーを入れると無限AI演習がすぐ使えるようになるよ！
          <div style="margin-top:8px;">
            <button type="button" class="btn-primary" id="hub-go-settings" style="padding:8px 12px;font-size:13px;">設定タブを開く</button>
          </div>
        </div>
      ` : ''}

      <section class="card">
        <div class="section-label">
          <span>演習するPartを選択</span>
          <span>モデル：${escapeHtml(ToeicStorage.getActiveModel())}</span>
        </div>
        <div class="toeic-part-grid">
          ${PARTS_META.map(m => {
            const ps = st[m.part] || { attempts: 0, correct: 0 };
            const acc = ps.attempts > 0 ? Math.round((ps.correct / ps.attempts) * 100) + '%' : '未実施';
            return `
              <button type="button" class="toeic-part-card ${Number(s.selectedPart) === m.part ? 'selected' : ''}" data-part="${m.part}">
                <div class="toeic-part-top">
                  <span class="toeic-part-num">Part ${m.part}</span>
                  <span class="toeic-part-acc">${acc}</span>
                </div>
                <div class="toeic-part-name">${m.name}</div>
                <div class="toeic-part-desc">${m.desc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card">
        <div class="section-label">出題オプション</div>

        <div class="setting-row col">
          <div class="setting-label">目標スコア帯（難易度）</div>
          <div class="chip-row" id="hub-score-row">
            ${['500', '600', '730', '860+'].map(sc => `
              <button type="button" class="chip ${s.targetScore === sc ? 'active' : ''}" data-score="${sc}">${sc}点レベル</button>
            `).join('')}
          </div>
        </div>

        <div class="setting-row col">
          <div class="setting-label">セット数</div>
          <div class="chip-row" id="hub-count-row">
            ${[['1', '1セット'], ['3', '3セット'], ['5', '5セット'], ['infinite', '無限演習']].map(([val, lbl]) => `
              <button type="button" class="chip ${String(s.sessionCount) === val ? 'active' : ''}" data-cnt="${val}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">単語帳の苦手・未習得単語を優先して含める</div>
            <div class="setting-desc">現在の苦手・未習得候補：${weakCount}語から自動抽出して出題</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="hub-weak-toggle" ${s.weakVocabPriority ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
      </section>

      <button type="button" class="btn-primary" id="hub-start-btn" style="padding:13px 16px;font-size:15px;">
        Part ${s.selectedPart} のAI演習をスタート
      </button>
    `;

    const goSet = container.querySelector('#hub-go-settings');
    if (goSet) goSet.addEventListener('click', () => ToeicMain.switchSuiteTab('toeic-settings'));

    container.querySelectorAll('.toeic-part-card').forEach(card => {
      card.addEventListener('click', () => {
        ToeicStorage.saveSettings({ selectedPart: Number(card.dataset.part) });
        renderHub(container);
      });
    });

    container.querySelector('#hub-score-row').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ targetScore: b.dataset.score });
      ToeicPrefetch.clear();
      renderHub(container);
    });

    container.querySelector('#hub-count-row').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ sessionCount: b.dataset.cnt });
      renderHub(container);
    });

    container.querySelector('#hub-weak-toggle').addEventListener('change', (e) => {
      ToeicStorage.saveSettings({ weakVocabPriority: e.target.checked });
      ToeicPrefetch.clear();
    });

    container.querySelector('#hub-start-btn').addEventListener('click', () => {
      const cur = ToeicStorage.getSettings();
      ToeicMain.startPracticeSession(Number(cur.selectedPart));
    });
  }

  function renderReview(container) {
    if (!container) return;
    const st = ToeicStorage.getStats();
    const queue = ToeicStorage.getReviewQueue();
    const now = Date.now();
    const dueItems = queue.filter(i => (i.nextDueAt || 0) <= now);

    let totalAtt = 0, totalCor = 0;
    let weakestPart = null, weakestRate = 101;
    [2, 3, 4, 5, 6, 7].forEach(p => {
      totalAtt += st[p].attempts;
      totalCor += st[p].correct;
      if (st[p].attempts >= 2) {
        const r = Math.round((st[p].correct / st[p].attempts) * 100);
        if (r < weakestRate) { weakestRate = r; weakestPart = p; }
      }
    });
    const overallAcc = totalAtt > 0 ? Math.round((totalCor / totalAtt) * 100) : 0;

    container.innerHTML = `
      <section class="card">
        <div class="section-label">Part 2〜7 演習サマリー</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:10px;">
          <div style="background:var(--surface-2);padding:10px;border-radius:var(--radius-sm);">
            <div style="font-size:11px;color:var(--text-sub);font-weight:700;">総解答数</div>
            <div style="font-size:20px;font-weight:900;">${totalAtt}</div>
          </div>
          <div style="background:var(--surface-2);padding:10px;border-radius:var(--radius-sm);">
            <div style="font-size:11px;color:var(--text-sub);font-weight:700;">総合正答率</div>
            <div style="font-size:20px;font-weight:900;">${totalAtt ? overallAcc + '%' : '--'}</div>
          </div>
          <div style="background:var(--surface-2);padding:10px;border-radius:var(--radius-sm);">
            <div style="font-size:11px;color:var(--text-sub);font-weight:700;">復習待ち</div>
            <div style="font-size:20px;font-weight:900;color:${dueItems.length ? 'var(--wrong)' : 'var(--text)'};">${dueItems.length}件</div>
          </div>
        </div>
        ${weakestPart ? `
          <div style="font-size:12.5px;padding:8px 10px;border-radius:var(--radius-sm);background:var(--warn-bg);color:var(--warn);font-weight:800;">
            🎯 現在の弱点：Part ${weakestPart}（正答率 ${weakestRate}%）— 重点演習がおすすめ！
          </div>
        ` : ''}
      </section>

      <section class="card">
        <div class="section-label">Part別 正答率</div>
        ${PARTS_META.map(m => {
          const ps = st[m.part];
          const pct = ps.attempts > 0 ? Math.round((ps.correct / ps.attempts) * 100) : 0;
          const barCls = ps.attempts === 0 ? '' : (pct < 60 ? 'weak' : (pct >= 80 ? 'good' : ''));
          return `
            <div class="toeic-stat-bar-row">
              <div class="toeic-stat-bar-head">
                <span>Part ${m.part}（${m.name}）</span>
                <span>${ps.attempts > 0 ? `${pct}% (${ps.correct}/${ps.attempts})` : '未実施'}</span>
              </div>
              <div class="toeic-stat-track">
                <div class="toeic-stat-fill ${barCls}" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <section class="card">
        <div class="section-label">
          <span>間違えた問題の復習キュー（忘却曲線）</span>
          <span>全${queue.length}件</span>
        </div>
        ${queue.length === 0 ? `
          <div style="font-size:13px;color:var(--text-sub);padding:10px 0;">
            復習キューは空だよ！間違えた問題は自動でここに溜まって、オフラインでも即解き直せるよ。
          </div>
        ` : queue.map(item => {
          const isDue = (item.nextDueAt || 0) <= now;
          return `
            <div class="toeic-review-item">
              <div style="min-width:0;flex:1;">
                <div style="display:flex;gap:6px;align-items:center;margin-bottom:3px;">
                  <span class="toeic-pill accent">Part ${item.part}</span>
                  ${isDue ? '<span class="toeic-pill" style="background:var(--wrong-bg);color:var(--wrong);">復習時期</span>' : '<span class="toeic-pill">待機中</span>'}
                  <span style="font-size:11px;color:var(--text-muted);">ミス${item.missCount || 1}回</span>
                </div>
                <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.summary)}</div>
              </div>
              <div style="display:flex;gap:5px;flex-shrink:0;">
                <button type="button" class="toeic-audio-btn primary rev-solve-btn" data-id="${item.id}" style="padding:7px 10px;font-size:12px;">復習</button>
                <button type="button" class="toeic-audio-btn rev-del-btn" data-id="${item.id}" style="padding:7px 8px;font-size:12px;">×</button>
              </div>
            </div>
          `;
        }).join('')}
      </section>
    `;

    container.querySelectorAll('.rev-solve-btn').forEach(btn => {
      btn.addEventListener('click', () => ToeicMain.startReviewItem(btn.dataset.id));
    });
    container.querySelectorAll('.rev-del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ToeicStorage.removeReviewItem(btn.dataset.id);
        renderReview(container);
        ToeicMain.refreshTabBadges();
      });
    });
  }

  function renderSettings(container) {
    if (!container) return;
    const s = ToeicStorage.getSettings();
    const isDark = (typeof settings !== 'undefined') && settings.theme === 'dark';
    const isHighC = (typeof settings !== 'undefined') && settings.highContrast;

    container.innerHTML = `
      <section class="card">
        <div class="section-label">Gemini API 設定（Part 2〜7 生成用）</div>
        <div class="form-group">
          <label for="set-api-key">Gemini APIキー（ブラウザ内localStorageのみ保存）</label>
          <div class="input-with-btn">
            <input type="password" id="set-api-key" value="${escapeHtml(s.apiKey)}" placeholder="AIza...">
            <button type="button" class="btn-sm" id="set-toggle-key">表示</button>
          </div>
        </div>

        <div class="form-group">
          <label for="set-model-preset">使用モデル（プリセット）</label>
          <select id="set-model-preset">
            ${ToeicAPI.MODEL_PRESETS.map(m => `<option value="${m.id}" ${s.modelPreset === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group">
          <label for="set-custom-model">任意のモデル名（手動指定・空欄ならプリセット優先）</label>
          <input type="text" id="set-custom-model" value="${escapeHtml(s.customModel)}" placeholder="例: gemini-2.5-flash-preview-05-20">
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="btn-primary" id="set-save-api" style="flex:1;padding:10px 12px;font-size:13px;">API設定を保存</button>
          <button type="button" class="btn-secondary" id="set-test-api" style="flex:1;padding:10px 12px;font-size:13px;">接続テスト</button>
        </div>
        <div id="set-test-result" style="font-size:12.5px;margin-top:8px;color:var(--text-sub);"></div>
      </section>

      <section class="card">
        <div class="section-label">音声読み上げ（TTS）設定（Part 2〜4用）</div>
        <div class="setting-row col">
          <div class="setting-label">デフォルト再生速度</div>
          <div class="chip-row" id="set-tts-rate">
            ${ToeicTTS.RATES.map(r => `<button type="button" class="chip ${Number(s.ttsRate) === r ? 'active' : ''}" data-rate="${r}">${r}x</button>`).join('')}
          </div>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">問題表示時に自動で音声再生</div>
            <div class="setting-desc">Part 2〜4 を開いたらすぐリスニング開始</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-tts-auto" ${s.ttsAutoPlay ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Part 3 話者別の声分け・ピッチ調整</div>
            <div class="setting-desc">男女・複数話者の声を聞き分けやすく調整</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="set-tts-div" ${s.ttsVoiceDiversity ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <button type="button" class="btn-secondary" id="set-tts-test" style="margin-top:6px;padding:9px;font-size:13px;">🔊 テスト音声を再生</button>
      </section>

      <section class="card">
        <div class="section-label">外観・共通設定（既存単語帳と連動）</div>
        <div class="setting-row">
          <div class="setting-label">ダークモード</div>
          <label class="switch">
            <input type="checkbox" id="set-sync-dark" ${isDark ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
        <div class="setting-row">
          <div class="setting-label">高コントラスト／モノクロ強調</div>
          <label class="switch">
            <input type="checkbox" id="set-sync-contrast" ${isHighC ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
      </section>

      <section class="card">
        <div class="section-label">Part 2〜7 データ管理（単語帳データとは完全分離）</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn-secondary" id="set-export-json">Part 2〜7 履歴・復習キューをJSON書き出し</button>
          <label class="btn-secondary" style="text-align:center;cursor:pointer;display:block;padding:10px;">
            JSONから復元する
            <input type="file" id="set-import-json" accept=".json,application/json" style="display:none;">
          </label>
          <button type="button" class="btn-danger" id="set-reset-p27">Part 2〜7 の履歴・統計のみリセット</button>
        </div>
      </section>
    `;

    const keyInput = container.querySelector('#set-api-key');
    container.querySelector('#set-toggle-key').addEventListener('click', (e) => {
      const hidden = keyInput.type === 'password';
      keyInput.type = hidden ? 'text' : 'password';
      e.target.textContent = hidden ? '隠す' : '表示';
    });

    const saveApi = () => {
      ToeicStorage.saveSettings({
        apiKey: keyInput.value.trim(),
        modelPreset: container.querySelector('#set-model-preset').value,
        customModel: container.querySelector('#set-custom-model').value.trim()
      });
      ToeicPrefetch.clear();
    };

    container.querySelector('#set-save-api').addEventListener('click', () => {
      saveApi();
      if (typeof showToast === 'function') showToast('Gemini API設定を保存しました');
    });

    container.querySelector('#set-test-api').addEventListener('click', async () => {
      saveApi();
      const out = container.querySelector('#set-test-result');
      out.style.color = 'var(--text-sub)';
      out.textContent = '接続テスト中...';
      try {
        const res = await ToeicAPI.testConnection();
        out.style.color = 'var(--correct)';
        out.textContent = `✓ 接続成功！（モデル: ${res.model} / 応答 ${res.latencyMs}ms）`;
      } catch (err) {
        out.style.color = 'var(--wrong)';
        out.textContent = '✗ ' + err.message;
      }
    });

    container.querySelector('#set-tts-rate').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      ToeicStorage.saveSettings({ ttsRate: Number(b.dataset.rate) });
      renderSettings(container);
    });
    container.querySelector('#set-tts-auto').addEventListener('change', (e) => ToeicStorage.saveSettings({ ttsAutoPlay: e.target.checked }));
    container.querySelector('#set-tts-div').addEventListener('change', (e) => ToeicStorage.saveSettings({ ttsVoiceDiversity: e.target.checked }));
    container.querySelector('#set-tts-test').addEventListener('click', () => {
      ToeicTTS.playSequence([
        { text: 'Good morning. Could you confirm our delivery schedule?', gender: 'female', speakerIdx: 0, pauseMs: 400 },
        { text: 'Sure, the shipment will arrive before noon.', gender: 'male', speakerIdx: 1, pauseMs: 200 }
      ]);
    });

    container.querySelector('#set-sync-dark').addEventListener('change', (e) => {
      if (typeof settings !== 'undefined' && typeof storageSet === 'function') {
        settings.theme = e.target.checked ? 'dark' : 'light';
        storageSet(KEYS.SETTINGS, settings);
        if (typeof applyTheme === 'function') applyTheme();
      }
    });
    container.querySelector('#set-sync-contrast').addEventListener('change', (e) => {
      if (typeof settings !== 'undefined' && typeof storageSet === 'function') {
        settings.highContrast = e.target.checked;
        storageSet(KEYS.SETTINGS, settings);
        if (typeof applyTheme === 'function') applyTheme();
      }
    });

    container.querySelector('#set-export-json').addEventListener('click', () => {
      const blob = new Blob([ToeicStorage.exportBackupJson()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `toeic_part27_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    container.querySelector('#set-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          ToeicStorage.importBackupJson(String(reader.result || ''));
          if (typeof showToast === 'function') showToast('Part 2〜7 データを復元しました');
          ToeicMain.refreshTabBadges();
        } catch (err) {
          if (typeof showToast === 'function') showToast(err.message);
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    container.querySelector('#set-reset-p27').addEventListener('click', () => {
      if (!confirm('Part 2〜7 の履歴・統計・復習キューをすべてリセットしますか？（単語帳のデータは残ります）')) return;
      ToeicStorage.resetAllData();
      ToeicMain.refreshTabBadges();
      if (typeof showToast === 'function') showToast('Part 2〜7 データをリセットしました');
    });
  }

  return { renderHub, renderReview, renderSettings };
})();

window.ToeicMain = (() => {
  const PART_MODULES = {
    2: () => window.ToeicPart2,
    3: () => window.ToeicPart3,
    4: () => window.ToeicPart4,
    5: () => window.ToeicPart5,
    6: () => window.ToeicPart6,
    7: () => window.ToeicPart7
  };

  let activeSuiteTab = 'vocab-app';
  let lastVocabView = 'view-home';
  let session = null;
  let returnToProblemState = null;

  function mountShell() {
    const shell = document.querySelector('.app-shell');
    const header = document.querySelector('.app-header');
    if (!shell || !header || document.getElementById('toeic-suite-tabs')) return;

    const tabBar = document.createElement('nav');
    tabBar.className = 'suite-tabs';
    tabBar.id = 'toeic-suite-tabs';
    tabBar.innerHTML = `
      <div class="suite-tabs-inner">
        <button type="button" class="suite-tab-btn active" data-suite="vocab-app">単語帳</button>
        <button type="button" class="suite-tab-btn" data-suite="toeic-hub">Part 2〜7</button>
        <button type="button" class="suite-tab-btn" data-suite="toeic-review">復習・分析<span class="suite-tab-badge hidden" id="suite-due-badge">0</span></button>
        <button type="button" class="suite-tab-btn" data-suite="toeic-settings">設定</button>
      </div>
    `;
    header.insertAdjacentElement('afterend', tabBar);

    const viewsHtml = `
      <main id="view-toeic-hub" class="view"></main>
      <main id="view-toeic-play" class="view"></main>
      <main id="view-toeic-review" class="view"></main>
      <main id="view-toeic-settings" class="view"></main>
      <div class="toeic-return-bar hidden" id="toeic-return-bar">
        <button type="button" class="toeic-return-btn" id="btn-toeic-return-problem">← 問題解説に戻る</button>
      </div>
    `;
    const bottomNav = document.getElementById('bottom-nav');
    if (bottomNav) bottomNav.insertAdjacentHTML('beforebegin', viewsHtml);
    else shell.insertAdjacentHTML('beforeend', viewsHtml);

    tabBar.querySelectorAll('.suite-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchSuiteTab(btn.dataset.suite));
    });

    document.getElementById('btn-toeic-return-problem').addEventListener('click', returnToProblem);
  }

  function wrapExistingShowView() {
    if (typeof window.showView !== 'function' || window.showView._toeicWrapped) return;
    const origShowView = window.showView;
    const wrapped = function (viewId, skipScrollTop) {
      ToeicTTS.stop();
      const isToeicView = String(viewId || '').startsWith('view-toeic-');
      if (!isToeicView && ['view-home', 'view-history', 'view-vocab'].includes(viewId)) {
        lastVocabView = viewId;
      }
      origShowView(viewId, skipScrollTop);

      const bottomNav = document.getElementById('bottom-nav');
      const startBar = document.getElementById('fixed-start-bar');
      if (isToeicView) {
        if (bottomNav) bottomNav.classList.add('hidden');
        if (startBar) startBar.classList.add('hidden');
      }
      syncReturnBar(viewId);
    };
    wrapped._toeicWrapped = true;
    window.showView = wrapped;
  }

  function syncReturnBar(viewId) {
    const bar = document.getElementById('toeic-return-bar');
    const vocabView = document.getElementById('view-vocab');
    const show = !!(returnToProblemState && viewId === 'view-vocab');
    if (bar) bar.classList.toggle('hidden', !show);
    if (vocabView && show) vocabView.classList.add('has-return-bar');
  }

  function syncTabButtons() {
    document.querySelectorAll('#toeic-suite-tabs .suite-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.suite === activeSuiteTab);
    });
  }

  function refreshTabBadges() {
    const badge = document.getElementById('suite-due-badge');
    if (!badge) return;
    const due = ToeicStorage.getDueReviewCount();
    badge.textContent = String(due);
    badge.classList.toggle('hidden', due <= 0);
  }

  function switchSuiteTab(tabName) {
    activeSuiteTab = tabName;
    syncTabButtons();
    if (tabName !== 'vocab-app') returnToProblemState = null;

    if (tabName === 'vocab-app') {
      if (lastVocabView === 'view-home' && typeof renderHome === 'function') renderHome();
      else if (lastVocabView === 'view-history' && typeof renderHistory === 'function') renderHistory();
      else if (lastVocabView === 'view-vocab' && typeof renderVocab === 'function') renderVocab();
      window.showView(lastVocabView);
    } else if (tabName === 'toeic-hub') {
      ToeicHubUI.renderHub(document.getElementById('view-toeic-hub'));
      window.showView('view-toeic-hub');
    } else if (tabName === 'toeic-review') {
      ToeicHubUI.renderReview(document.getElementById('view-toeic-review'));
      window.showView('view-toeic-review');
    } else if (tabName === 'toeic-settings') {
      ToeicHubUI.renderSettings(document.getElementById('view-toeic-settings'));
      window.showView('view-toeic-settings');
    }
  }

  function getGenOptions() {
    const s = ToeicStorage.getSettings();
    return {
      scoreBand: s.targetScore || '730',
      weakVocabPriority: !!s.weakVocabPriority
    };
  }

  async function generateForPart(part, opts) {
    const mod = PART_MODULES[part] && PART_MODULES[part]();
    if (!mod) throw new Error(`Part ${part} モジュールが見つかりません`);
    const targetVocab = opts.weakVocabPriority ? ToeicVocabLinker.pickWeakVocab(4) : [];
    const prompt = mod.buildPrompt(Object.assign({}, opts, { targetVocab }));
    const data = await ToeicAPI.generateProblem(prompt);
    data._uid = 'p' + part + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    data._scoreBand = opts.scoreBand;
    data._targetVocab = targetVocab.map(w => w.word);
    return data;
  }

  function updatePrefetchBadge() {
    const el = document.getElementById('toeic-prefetch-pill');
    if (!el || !session || session.reviewId) return;
    const st = ToeicPrefetch.getStatus(session.part, getGenOptions());
    el.className = 'toeic-pill ' + (st === 'ready' ? 'ready' : '');
    el.textContent = st === 'ready' ? '⚡ 次の問題 準備完了' : (st === 'loading' ? '⏳ 次を先読み中...' : '待機中');
  }

  async function loadCurrentProblem(preloadedData) {
    const playEl = document.getElementById('view-toeic-play');
    if (!playEl || !session) return;
    const mod = PART_MODULES[session.part]();
    const opts = getGenOptions();

    playEl.innerHTML = `
      <div class="toeic-play-topbar">
        <button type="button" class="toeic-audio-btn" id="play-back-btn">← 戻る</button>
        <span class="toeic-pill accent">${mod.title}（${session.reviewId ? '復習' : `${session.index}問目`}）</span>
        <span class="toeic-pill" id="toeic-prefetch-pill"></span>
      </div>
      <div id="toeic-play-body">
        <div class="toeic-loading">
          <div class="toeic-spinner"></div>
          <div>AIが Part ${session.part}（${opts.scoreBand}点帯）の問題を生成中...</div>
        </div>
      </div>
      <div id="toeic-play-footer" style="margin-top:12px;"></div>
    `;
    playEl.querySelector('#play-back-btn').addEventListener('click', () => {
      ToeicTTS.stop();
      switchSuiteTab(session.reviewId ? 'toeic-review' : 'toeic-hub');
    });

    try {
      const data = preloadedData || await ToeicPrefetch.take(session.part, opts, (o) => generateForPart(session.part, o));
      session.currentData = data;
      session.graded = false;

      if (!session.reviewId && (session.maxCount === Infinity || session.index < session.maxCount)) {
        ToeicPrefetch.warm(session.part, opts, (o) => generateForPart(session.part, o));
      }
      updatePrefetchBadge();

      const body = playEl.querySelector('#toeic-play-body');
      const targetBanner = (data._targetVocab && data._targetVocab.length)
        ? `<div style="font-size:11px;color:var(--text-sub);margin-bottom:8px;">🎯 苦手単語連動：${data._targetVocab.map(w => escapeHtml(w)).join(', ')}</div>`
        : '';
      body.innerHTML = targetBanner + '<div id="toeic-part-mount"></div>';

      mod.render(body.querySelector('#toeic-part-mount'), data, {
        onGraded: ({ correct, total, summary }) => {
          session.graded = true;
          const allCorrect = correct === total;
          if (typeof playSoundCorrect === 'function' && typeof playSoundWrong === 'function') {
            if (allCorrect) playSoundCorrect(1);
            else playSoundWrong();
          }

          if (session.reviewId) {
            ToeicStorage.markReviewResult(session.reviewId, allCorrect);
          } else {
            ToeicStorage.recordAttempt(session.part, correct, total, { scoreBand: data._scoreBand, title: summary });
            if (!allCorrect) {
              ToeicStorage.enqueueReview(session.part, data, summary);
            }
          }
          refreshTabBadges();
          renderNextFooter();
        }
      });
    } catch (err) {
      playEl.querySelector('#toeic-play-body').innerHTML = `
        <div class="card">
          <div style="color:var(--wrong);font-weight:800;margin-bottom:8px;">問題の生成に失敗したよ</div>
          <div style="font-size:13px;color:var(--text-sub);margin-bottom:12px;">${escapeHtml(err.message || '不明なエラー')}</div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn-primary" id="retry-gen-btn" style="flex:1;">再試行する</button>
            <button type="button" class="btn-secondary" id="goto-set-err-btn" style="flex:1;">設定を確認</button>
          </div>
        </div>
      `;
      playEl.querySelector('#retry-gen-btn').addEventListener('click', () => loadCurrentProblem(null));
      playEl.querySelector('#goto-set-err-btn').addEventListener('click', () => switchSuiteTab('toeic-settings'));
    }
  }

  function renderNextFooter() {
    const foot = document.getElementById('toeic-play-footer');
    if (!foot || !session) return;
    if (session.reviewId) {
      foot.innerHTML = `<button type="button" class="btn-primary" id="btn-finish-review">復習一覧へ戻る</button>`;
      foot.querySelector('#btn-finish-review').addEventListener('click', () => switchSuiteTab('toeic-review'));
      return;
    }
    const hasMore = session.maxCount === Infinity || session.index < session.maxCount;
    foot.innerHTML = hasMore
      ? `<button type="button" class="btn-primary" id="btn-next-toeic">次の問題へ進む →</button>`
      : `<button type="button" class="btn-primary" id="btn-finish-toeic">演習完了！Part選択へ戻る</button>`;
    const nextBtn = foot.querySelector('#btn-next-toeic');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        session.index += 1;
        window.scrollTo(0, 0);
        loadCurrentProblem(null);
      });
    }
    const finBtn = foot.querySelector('#btn-finish-toeic');
    if (finBtn) finBtn.addEventListener('click', () => switchSuiteTab('toeic-hub'));
  }

  function startPracticeSession(part) {
    const s = ToeicStorage.getSettings();
    const maxCount = s.sessionCount === 'infinite' ? Infinity : (Number(s.sessionCount) || 3);
    session = { part: Number(part), index: 1, maxCount, reviewId: null, currentData: null, graded: false };
    activeSuiteTab = 'toeic-hub';
    syncTabButtons();
    window.showView('view-toeic-play');
    loadCurrentProblem(null);
  }

  function startReviewItem(reviewId) {
    const item = ToeicStorage.getReviewQueue().find(i => i.id === reviewId);
    if (!item || !item.problem) return;
    session = { part: item.part, index: 1, maxCount: 1, reviewId: item.id, currentData: item.problem, graded: false };
    activeSuiteTab = 'toeic-review';
    syncTabButtons();
    window.showView('view-toeic-play');
    loadCurrentProblem(item.problem);
  }

  function jumpToVocabWord(wordId) {
    const id = Number(wordId);
    returnToProblemState = {
      scrollY: window.scrollY || window.pageYOffset || 0,
      wordId: id
    };
    activeSuiteTab = 'vocab-app';
    syncTabButtons();

    if (typeof vocabState !== 'undefined' && typeof getVocabFilteredList === 'function' && typeof renderVocab === 'function') {
      const targetLevel = Math.max(0, Math.floor((id - 1) / 100));
      vocabState.search = '';
      vocabState.pos = 'all';
      vocabState.flag = 'all';
      vocabState.sort = 'id-asc';
      vocabState.level = String(targetLevel);
      const { filtered } = getVocabFilteredList();
      const idx = filtered.findIndex(w => w.id === id);
      vocabState.limit = Math.max(100, idx >= 0 ? idx + 10 : 100);
      renderVocab();
    }
    window.showView('view-vocab', true);
    const btn = document.getElementById('btn-toeic-return-problem');
    if (btn) btn.textContent = `← Part ${session ? session.part : ''} の問題解説に戻る`;

    setTimeout(() => {
      const card = document.getElementById(`vocab-card-${id}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof pulseHighlightElement === 'function') pulseHighlightElement(card);
      }
    }, 60);
  }

  function returnToProblem() {
    const y = returnToProblemState ? returnToProblemState.scrollY : 0;
    returnToProblemState = null;
    activeSuiteTab = session && session.reviewId ? 'toeic-review' : 'toeic-hub';
    syncTabButtons();
    window.showView('view-toeic-play', true);
    setTimeout(() => window.scrollTo(0, y), 40);
  }

  function init() {
    mountShell();
    wrapExistingShowView();
    ToeicVocabLinker.buildIndex(true);
    ToeicPrefetch.onStatusChange(updatePrefetchBadge);
    refreshTabBadges();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    switchSuiteTab,
    startPracticeSession,
    startReviewItem,
    jumpToVocabWord,
    returnToProblem,
    refreshTabBadges
  };
})();
