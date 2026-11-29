/**
 * アップロード & AI下書き反映 & 編集保存 UIコントローラー (エメラルド & テラコッタアースカラー版)
 */
import { analyzeImageWithAI, fileToBase64, getGeminiModel, setGeminiModel, DEFAULT_GEMINI_MODEL } from './aiExtractor.js';
import { initSupabase, saveReceipt, saveFlyer, fetchRecentPosts } from './supabaseClient.js';
import { getSupabaseUrl, getSupabaseKey, saveSupabaseConfig, resetSupabaseConfig, fetchServerConfig } from './config.js';

let currentDocType = 'receipt'; // 'receipt' または 'flyer'
let currentUploadedImageBase64 = null;
let currentItems = [];

document.addEventListener('DOMContentLoaded', async () => {
  // 1. サーバーAPIから.envのSupabase設定をロード
  await fetchServerConfig();

  // 2. Supabaseクライアントの初期化
  initSupabase();

  // 3. イベントハンドラーの登録
  setupTypeTabs();
  setupDropzone();
  setupFormControls();
  setupSettingsModal();
  loadRecentHistory();

  // 初期空行セット
  renderEmptyRow();
});

/**
 * レシート / チラシ の種別切り替え
 */
function setupTypeTabs() {
  const btnReceipt = document.getElementById('tab-receipt');
  const btnFlyer = document.getElementById('tab-flyer');

  const receiptFields = document.getElementById('receipt-specific-fields');
  const flyerFields = document.getElementById('flyer-specific-fields');
  const totalBox = document.getElementById('receipt-total-box');
  const saveBtn = document.getElementById('save-submit-btn');

  btnReceipt.addEventListener('click', () => {
    currentDocType = 'receipt';
    btnReceipt.classList.add('active');
    btnFlyer.classList.remove('active', 'flyer-tab');
    receiptFields.classList.remove('hidden');
    flyerFields.classList.add('hidden');
    totalBox.classList.remove('hidden');
    document.getElementById('doc-label-text').textContent = 'レシート';

    // ボタン色をエメラルドグリーンに
    saveBtn.className = 'btn btn-primary btn-block';
    renderDetailRows();
  });

  btnFlyer.addEventListener('click', () => {
    currentDocType = 'flyer';
    btnFlyer.classList.add('active', 'flyer-tab');
    btnReceipt.classList.remove('active');
    flyerFields.classList.remove('hidden');
    receiptFields.classList.add('hidden');
    totalBox.classList.add('hidden');
    document.getElementById('doc-label-text').textContent = 'チラシ';

    // チラシモード時は温かみのあるテラコッタオレンジボタンに変化
    saveBtn.className = 'btn btn-orange btn-block';
    renderDetailRows();
  });
}

/**
 * 画像ドラッグ＆ドロップ / ファイル選択 / 削除ボタン & AI解析トリガー
 */
function setupDropzone() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const previewWrapper = document.getElementById('preview-wrapper');
  const imagePreview = document.getElementById('image-preview');
  const previewFileName = document.getElementById('preview-file-name');
  const aiStatus = document.getElementById('ai-status');
  const removeImageBtn = document.getElementById('remove-image-btn');

  dropzone.addEventListener('click', () => fileInput.click());

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelected(e.target.files[0]);
    }
  });

  // 画像の削除（やり直す）ボタン
  removeImageBtn.addEventListener('click', () => {
    clearUploadedImage();
    showToast('アップロード画像を削除しました。新しい画像を選択できます。', 'info');
  });

  async function handleFileSelected(file) {
    if (!file.type.startsWith('image/')) {
      showToast('画像ファイル（JPG, PNGなど）を選択してください。', 'error');
      return;
    }

    // プレビュー表示
    currentUploadedImageBase64 = await fileToBase64(file);
    imagePreview.src = currentUploadedImageBase64;
    previewFileName.textContent = file.name;
    previewWrapper.classList.remove('hidden');
    dropzone.classList.add('hidden');

    // AI解析インジケーター表示
    aiStatus.classList.remove('hidden');
    aiStatus.className = 'ai-status-indicator analyzing';
    aiStatus.innerHTML = `<i class="fas fa-spinner fa-spin"></i> <span>AIが画像を解析中です（品数が多いチラシは最大1分ほどかかります）...</span>`;

    try {
      const extractedData = await analyzeImageWithAI(file, currentDocType, (attempt, maxRetries) => {
        aiStatus.innerHTML = `<i class="fas fa-sync-alt fa-spin" style="color:var(--warm-orange)"></i> <span>AIサーバーが混雑しているため再試行しています（${attempt}/${maxRetries}回目）...</span>`;
        showToast(`AIサーバー混雑のため自動再試行中 (${attempt}/${maxRetries})`, 'orange');
      });

      // 下書きフォームへ全商品をプレセット
      populateDraftToForm(extractedData);

      const count = extractedData.items ? extractedData.items.length : 0;
      aiStatus.className = 'ai-status-indicator ready';
      aiStatus.innerHTML = `<i class="fas fa-check-circle"></i> <span>解析完了！画像から <strong>${count}品目</strong> の商品・価格をすべて抽出しました。手動で自由に修正できます。</span>`;
      showToast(`${count}件の商品データをフォームに反映しました`, 'success');
    } catch (err) {
      console.error("解析処理エラー詳細:", err);
      aiStatus.className = 'ai-status-indicator error';

      if (err.message === 'NO_API_KEY') {
        aiStatus.innerHTML = `
          <div style="display:flex; align-items:flex-start; gap:0.6rem;">
            <i class="fas fa-key" style="color:var(--warm-orange); font-size:1.2rem; margin-top:0.15rem;"></i>
            <div>
              <div style="font-weight:700; color:var(--text-main); margin-bottom:0.25rem;">Gemini APIキーが未設定です</div>
              <div style="font-size:0.84rem; color:var(--text-muted); line-height:1.4;">
                プロジェクトルートの <code>.env</code> ファイルに <code>GEMINI_API_KEY=あなたのAPIキー</code> を設定してください。<br>
                （※設定後、開発サーバーを起動しているターミナルで再起動してください。本番ではNetlify環境変数に設定します）
              </div>
            </div>
          </div>
        `;
        showToast('Gemini APIキーを .env に設定してください', 'error');
      } else {
        const errorDetail = err.message || 'AI解析に失敗しました';
        aiStatus.innerHTML = `
          <div style="display:flex; flex-direction:column; gap:0.25rem;">
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <i class="fas fa-exclamation-triangle"></i>
              <strong>AI解析エラーが発生しました（処理を中断・リセットしました）</strong>
            </div>
            <div style="font-size:0.8rem; opacity:0.9; word-break:break-all;">${escapeHTML(errorDetail)}</div>
          </div>
        `;
        showToast(errorDetail, 'error');
      }
    } finally {
      // ローディング待機状態が永久に残らないように確実にクリーンアップ完了
      console.log("画像アップロード・解析プロセス完了");
    }
  }

  function clearUploadedImage() {
    currentUploadedImageBase64 = null;
    imagePreview.src = '';
    previewFileName.textContent = '';
    previewWrapper.classList.add('hidden');
    dropzone.classList.remove('hidden');
    fileInput.value = '';
    aiStatus.classList.add('hidden');
  }
}

/**
 * AI抽出結果をフォームに自動プレセット
 */
function populateDraftToForm(data) {
  if (data.shopName) {
    document.getElementById('input-shop-name').value = data.shopName;
  }

  if (currentDocType === 'receipt') {
    if (data.date) {
      document.getElementById('input-purchased-at').value = data.date;
    }
    if (data.items && Array.isArray(data.items)) {
      currentItems = data.items.map(item => ({
        productName: item.productName || '',
        unitPrice: item.unitPrice || 0,
        quantity: item.quantity || 1,
        isTaxIncluded: item.isTaxIncluded !== undefined ? item.isTaxIncluded : true
      }));
    }
  } else {
    if (data.title) {
      document.getElementById('input-flyer-title').value = data.title;
    }
    if (data.dateFrom) {
      document.getElementById('input-valid-from').value = data.dateFrom;
    }
    if (data.dateTo) {
      document.getElementById('input-valid-to').value = data.dateTo;
    }
    if (data.items && Array.isArray(data.items)) {
      currentItems = data.items.map(item => ({
        productName: item.productName || '',
        specialPrice: item.specialPrice || 0,
        unit: item.unit || '個'
      }));
    }
  }

  renderDetailRows();
  updateTotalCalculation();
}

/**
 * 明細テーブルの再描画
 */
function renderDetailRows() {
  const container = document.getElementById('detail-rows-container');
  const header = document.getElementById('detail-row-header');
  const countBadge = document.getElementById('items-count-badge');

  if (countBadge) {
    countBadge.textContent = `${currentItems.length}件`;
  }

  if (currentDocType === 'receipt') {
    header.className = 'detail-row detail-row-header';
    header.innerHTML = `
      <div>商品名</div>
      <div>単価(円)</div>
      <div>数量</div>
      <div style="text-align:center;">削除</div>
    `;
  } else {
    header.className = 'detail-row flyer-style detail-row-header';
    header.innerHTML = `
      <div>商品名</div>
      <div>特売価格(円)</div>
      <div>単位</div>
      <div style="text-align:center;">削除</div>
    `;
  }

  container.innerHTML = '';

  if (currentItems.length === 0) {
    renderEmptyRow();
    return;
  }

  currentItems.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = currentDocType === 'receipt' ? 'detail-row' : 'detail-row flyer-style';

    if (currentDocType === 'receipt') {
      row.innerHTML = `
        <input type="text" class="form-control item-name" value="${escapeHTML(item.productName)}" placeholder="商品名" required>
        <input type="number" class="form-control item-price" value="${item.unitPrice}" min="0" step="1" placeholder="単価" required>
        <input type="number" class="form-control item-qty" value="${item.quantity}" min="1" step="1" required>
        <button type="button" class="btn-icon-del del-row-btn" data-index="${index}" title="削除"><i class="fas fa-trash-alt"></i></button>
      `;
    } else {
      row.innerHTML = `
        <input type="text" class="form-control item-name" value="${escapeHTML(item.productName)}" placeholder="特売商品名" required>
        <input type="number" class="form-control item-special-price" value="${item.specialPrice}" min="0" step="1" placeholder="特売価格" required>
        <input type="text" class="form-control item-unit" value="${escapeHTML(item.unit || '個')}" placeholder="単位(例: 玉, 本)">
        <button type="button" class="btn-icon-del del-row-btn" data-index="${index}" title="削除"><i class="fas fa-trash-alt"></i></button>
      `;
    }

    // 入力変更の双方向バインディング
    row.querySelector('.item-name').addEventListener('input', (e) => {
      currentItems[index].productName = e.target.value;
    });

    if (currentDocType === 'receipt') {
      row.querySelector('.item-price').addEventListener('input', (e) => {
        currentItems[index].unitPrice = Number(e.target.value) || 0;
        updateTotalCalculation();
      });
      row.querySelector('.item-qty').addEventListener('input', (e) => {
        currentItems[index].quantity = Number(e.target.value) || 1;
        updateTotalCalculation();
      });
    } else {
      row.querySelector('.item-special-price').addEventListener('input', (e) => {
        currentItems[index].specialPrice = Number(e.target.value) || 0;
      });
      row.querySelector('.item-unit').addEventListener('input', (e) => {
        currentItems[index].unit = e.target.value;
      });
    }

    // 行削除ボタン
    row.querySelector('.del-row-btn').addEventListener('click', () => {
      currentItems.splice(index, 1);
      renderDetailRows();
      updateTotalCalculation();
    });

    container.appendChild(row);
  });
}

function renderEmptyRow() {
  if (currentDocType === 'receipt') {
    currentItems.push({ productName: '', unitPrice: 0, quantity: 1, isTaxIncluded: true });
  } else {
    currentItems.push({ productName: '', specialPrice: 0, unit: '個' });
  }
  renderDetailRows();
}

function updateTotalCalculation() {
  if (currentDocType !== 'receipt') return;
  const total = currentItems.reduce((sum, item) => sum + (Number(item.unitPrice || 0) * Number(item.quantity || 1)), 0);
  document.getElementById('calculated-total-display').textContent = `¥${total.toLocaleString()}`;
}

/**
 * フォーム制御 & Supabase保存処理
 */
function setupFormControls() {
  const form = document.getElementById('draft-entry-form');
  const addRowBtn = document.getElementById('add-row-btn');
  const clearAllBtn = document.getElementById('clear-all-rows-btn');

  addRowBtn.addEventListener('click', () => {
    if (currentDocType === 'receipt') {
      currentItems.push({ productName: '', unitPrice: 0, quantity: 1, isTaxIncluded: true });
    } else {
      currentItems.push({ productName: '', specialPrice: 0, unit: '個' });
    }
    renderDetailRows();
  });

  clearAllBtn.addEventListener('click', () => {
    currentItems = [];
    renderEmptyRow();
    updateTotalCalculation();
    showToast('商品明細リストをクリアしました', 'info');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('save-submit-btn');

    const shopName = document.getElementById('input-shop-name').value.trim();
    if (!shopName) {
      showToast('店舗名を入力してください。', 'error');
      return;
    }

    // 空の商品行を除外
    const validItems = currentItems.filter(i => i.productName && i.productName.trim());
    if (validItems.length === 0) {
      showToast('少なくとも1件以上の有効な商品名と価格を入力してください。', 'error');
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Supabaseに保存中...`;

      if (currentDocType === 'receipt') {
        const purchasedAt = document.getElementById('input-purchased-at').value || new Date().toISOString();
        await saveReceipt({
          shopName,
          purchasedAt,
          items: validItems,
          imageUrl: currentUploadedImageBase64
        });
        showToast(`レシートと${validItems.length}件の購入明細を保存しました！`, 'success');
      } else {
        const title = document.getElementById('input-flyer-title').value || '特売チラシ';
        const validFrom = document.getElementById('input-valid-from').value;
        const validTo = document.getElementById('input-valid-to').value;
        await saveFlyer({
          shopName,
          title,
          validFrom,
          validTo,
          items: validItems,
          imageUrl: currentUploadedImageBase64
        });
        showToast(`チラシと${validItems.length}件の特売明細を保存しました！`, 'orange');
      }

      // フォームリセット
      currentItems = [];
      renderEmptyRow();
      document.getElementById('remove-image-btn').click();
      document.getElementById('input-shop-name').value = '';
      updateTotalCalculation();

      // 履歴一覧を再読み込み
      loadRecentHistory();

    } catch (err) {
      console.error(err);
      showToast(`保存中にエラーが発生しました: ${err.message || err}`, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="fas fa-cloud-upload-alt"></i> Supabaseに保存する`;
    }
  });
}

/**
 * 最近保存されたデータの履歴表示 & Supabase接続状態更新
 */
async function loadRecentHistory() {
  const container = document.getElementById('recent-history-list');
  const badge = document.getElementById('supabase-status-badge');
  const dot = document.getElementById('supabase-status-dot');
  const text = document.getElementById('supabase-status-text');

  try {
    const { receipts, flyers, error } = await fetchRecentPosts();

    if (error) {
      if (badge && dot && text) {
        badge.style.background = 'var(--bg-card)';
        badge.style.borderColor = 'var(--warm-orange-border)';
        dot.style.background = 'var(--warm-orange)';
        text.textContent = 'Supabase 未接続 (起動待ち)';
      }
      if (container) {
        container.innerHTML = `
          <div style="text-align:center; color:var(--text-muted); font-size:0.85rem; padding:1.25rem; line-height:1.5;">
            <i class="fas fa-database" style="color:var(--warm-orange); font-size:1.4rem; margin-bottom:0.4rem; display:block;"></i>
            <strong>Supabase 起動・接続待ち</strong><br>
            Supabaseを起動後に登録したデータがここに一覧表示されます。
          </div>
        `;
      }
      return;
    }

    // 接続成功
    if (badge && dot && text) {
      badge.style.background = 'var(--primary-light)';
      badge.style.borderColor = 'var(--primary-border)';
      dot.style.background = 'var(--primary)';
      text.textContent = 'Supabase 接続済';
    }

    if (!container) return;

    if (receipts.length === 0 && flyers.length === 0) {
      container.innerHTML = `<div style="text-align:center; color:var(--text-subtle); padding:1rem;">保存済みのデータはまだありません</div>`;
      return;
    }

    let html = '';
    receipts.forEach(r => {
      const shopName = r.shops?.shop_name || '店舗名未指定';
      const count = r.receipt_details?.length || 0;
      html += `
        <div class="history-card">
          <div>
            <span style="font-size:0.75rem; background:var(--primary-light); color:var(--primary); font-weight:700; padding:0.15rem 0.45rem; border-radius:4px; margin-right:0.4rem; border:1px solid var(--primary-border);">レシート</span>
            <strong style="color:var(--text-main);">${escapeHTML(shopName)}</strong>
            <span style="font-size:0.8rem; color:var(--text-muted); margin-left:0.5rem;">(${count}品目)</span>
          </div>
          <div style="font-weight:700; color:var(--primary);">¥${Number(r.total_amount).toLocaleString()}</div>
        </div>
      `;
    });

    flyers.forEach(f => {
      const shopName = f.shops?.shop_name || '店舗名未指定';
      const count = f.flyer_details?.length || 0;
      html += `
        <div class="history-card">
          <div>
            <span style="font-size:0.75rem; background:var(--warm-orange-light); color:var(--warm-orange); font-weight:700; padding:0.15rem 0.45rem; border-radius:4px; margin-right:0.4rem; border:1px solid var(--warm-orange-border);">チラシ</span>
            <strong style="color:var(--text-main);">${escapeHTML(shopName)}</strong>
            <span style="font-size:0.8rem; color:var(--text-muted); margin-left:0.5rem;">${escapeHTML(f.title)} (${count}品目)</span>
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${f.valid_from || ''}</div>
        </div>
      `;
    });

    container.innerHTML = html;
  } catch (err) {
    console.warn("Failed to load history:", err);
    if (badge && text) {
      text.textContent = 'Supabase 未接続';
    }
  }
}

/**
 * オプション設定モーダル
 */
function setupSettingsModal() {
  const modal = document.getElementById('settings-modal');
  const openBtn = document.getElementById('open-settings-btn');
  const closeBtn = document.getElementById('settings-modal-close');
  const form = document.getElementById('settings-form');
  const resetBtn = document.getElementById('reset-settings-btn');
  const modelInput = document.getElementById('gemini-model-name');
  const supabaseUrlInput = document.getElementById('setting-supabase-url');
  const supabaseKeyInput = document.getElementById('setting-supabase-key');

  const populateCurrentValues = () => {
    if (modelInput) modelInput.value = getGeminiModel();
    if (supabaseUrlInput) supabaseUrlInput.value = localStorage.getItem('pc_supabase_url') || '';
    if (supabaseKeyInput) supabaseKeyInput.value = localStorage.getItem('pc_supabase_key') || '';
  };

  populateCurrentValues();

  openBtn.addEventListener('click', () => {
    populateCurrentValues();
    modal.classList.remove('hidden');
  });

  closeBtn.addEventListener('click', () => modal.classList.add('hidden'));

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      setGeminiModel(DEFAULT_GEMINI_MODEL);
      resetSupabaseConfig();
      populateCurrentValues();
      initSupabase();
      loadRecentHistory();
      showToast('設定をデフォルト値にリセットしました', 'info');
      modal.classList.add('hidden');
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const mName = modelInput ? modelInput.value.trim() : DEFAULT_GEMINI_MODEL;
    setGeminiModel(mName || DEFAULT_GEMINI_MODEL);

    const sbUrl = supabaseUrlInput ? supabaseUrlInput.value.trim() : '';
    const sbKey = supabaseKeyInput ? supabaseKeyInput.value.trim() : '';

    if (sbUrl || sbKey) {
      saveSupabaseConfig(sbUrl, sbKey);
    } else {
      resetSupabaseConfig();
    }

    initSupabase();
    loadRecentHistory();

    showToast(`設定を保存しました（モデル: ${mName || DEFAULT_GEMINI_MODEL}）`, 'success');
    modal.classList.add('hidden');
  });
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const iconColor = type === 'success' ? 'var(--primary)' : type === 'orange' ? 'var(--warm-orange)' : type === 'error' ? 'var(--danger)' : '#0284c7';
  
  toast.innerHTML = `
    <i class="fas ${type === 'success' || type === 'orange' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}" style="color:${iconColor};"></i>
    <span>${escapeHTML(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
