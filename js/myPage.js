/**
 * My Page & Receipt Management Controller
 */
import { fetchUserReceipts, deleteReceipt } from './supabaseClient.js';
import { getAuthUser, showToast, escapeHTML } from './auth.js';
import { loadAndRenderData } from './priceSearch.js';

let pendingDeleteId = null;

export const initMyPage = async () => {
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
  const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
  const deleteModal = document.getElementById('delete-modal');

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener('click', async () => {
      if (pendingDeleteId) {
        try {
          await deleteReceipt(pendingDeleteId);
          showToast('レシートを削除しました', 'success');
          deleteModal.classList.remove('active');
          pendingDeleteId = null;
          await renderMyReceipts();
          await loadAndRenderData();
        } catch (err) {
          showToast('削除中にエラーが発生しました', 'error');
        }
      }
    });
  }

  if (cancelDeleteBtn) {
    cancelDeleteBtn.addEventListener('click', () => {
      deleteModal.classList.remove('active');
      pendingDeleteId = null;
    });
  }
};

export const renderMyReceipts = async () => {
  const user = getAuthUser();
  const container = document.getElementById('my-receipts-list');
  const userHeader = document.getElementById('mypage-user-info');

  if (!container) return;

  if (!user) {
    container.innerHTML = `
      <div style="text-align: center; padding: 4rem 1rem; color: var(--text-muted); background: var(--card-bg); border-radius: var(--radius-lg); border: 1px dashed var(--card-border);">
        <i class="fas fa-lock fa-3x" style="opacity: 0.4; margin-bottom: 1rem;"></i>
        <h3>マイページの利用にはログインが必要です</h3>
        <p class="mt-1">ログインまたは新規会員登録を行うと、自分が投稿したレシートの管理や履歴の閲覧ができます。</p>
        <button class="btn btn-primary mt-2" onclick="document.getElementById('auth-modal').classList.add('active')">
          <i class="fas fa-sign-in-alt"></i> ログイン / 会員登録
        </button>
      </div>
    `;
    return;
  }

  if (userHeader) {
    userHeader.innerHTML = `
      <div style="display:flex; align-items:center; gap:1rem; background: var(--card-bg); border:1px solid var(--card-border); padding:1.25rem; border-radius:var(--radius-lg); margin-bottom:1.5rem;">
        <div class="avatar-circle" style="width:48px; height:48px; font-size:1.2rem;">${user.email ? user.email.charAt(0).toUpperCase() : 'U'}</div>
        <div>
          <h3 style="font-weight:700;">${escapeHTML(user.email || 'ユーザー')}</h3>
          <span style="font-size:0.85rem; color:var(--text-muted);"><i class="fas fa-receipt"></i> 投稿履歴管理</span>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div style="text-align: center; padding: 2rem 0; color: var(--text-muted);">
      <i class="fas fa-spinner fa-spin fa-2x"></i>
      <p class="mt-2">投稿履歴を読み込み中...</p>
    </div>
  `;

  try {
    const receipts = await fetchUserReceipts(user.id);

    if (receipts.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted); background: var(--card-bg); border-radius: var(--radius-lg);">
          <i class="fas fa-folder-open fa-3x" style="opacity: 0.4; margin-bottom: 1rem;"></i>
          <h3>投稿されたレシートがまだありません</h3>
          <p class="mt-1">「レシートを投稿」タブからレシート情報を入力してみましょう！</p>
        </div>
      `;
      return;
    }

    let html = '';
    receipts.forEach(r => {
      const shopName = r.shops ? r.shops.shop_name : '店舗情報なし';
      const chainName = r.shops && r.shops.chain_name ? `(${r.shops.chain_name})` : '';
      const purchasedDate = r.purchased_at ? new Date(r.purchased_at).toLocaleString('ja-JP', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';
      const totalFormatted = Number(r.total_amount).toLocaleString();

      let detailsHtml = '';
      if (r.receipt_details && r.receipt_details.length > 0) {
        r.receipt_details.forEach(dt => {
          const prodName = dt.products ? dt.products.product_name : '商品';
          const unitPrice = Number(dt.unit_price).toLocaleString();
          const subtotal = (Number(dt.unit_price) * Number(dt.quantity)).toLocaleString();
          detailsHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.9rem; padding:0.4rem 0; border-bottom:1px solid rgba(255,255,255,0.04);">
              <div>
                <span style="font-weight:600;">${escapeHTML(prodName)}</span>
                <span style="font-size:0.75rem; color:var(--text-subtle); margin-left:0.4rem;">¥${unitPrice} × ${dt.quantity}</span>
              </div>
              <div style="font-weight:700; color:var(--text-main);">¥${subtotal}</div>
            </div>
          `;
        });
      }

      html += `
        <div class="receipt-card">
          <div class="receipt-card-header">
            <div>
              <div class="receipt-shop-title"><i class="fas fa-store text-accent"></i> ${escapeHTML(shopName)} <span style="font-size:0.85rem; color:var(--text-muted); font-weight:normal;">${escapeHTML(chainName)}</span></div>
              <div class="receipt-date"><i class="far fa-calendar-alt"></i> ${purchasedDate}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:1.25rem; font-weight:800; color:var(--accent);">合計 ¥${totalFormatted}</div>
              <button class="btn btn-danger btn-sm mt-1 trigger-delete-receipt" data-receipt-id="${r.receipt_id}">
                <i class="fas fa-trash-alt"></i> 削除
              </button>
            </div>
          </div>

          <div style="background:rgba(15, 23, 42, 0.3); border-radius:var(--radius-md); padding:0.75rem; margin-top:0.5rem;">
            <div style="font-size:0.75rem; font-weight:700; color:var(--text-subtle); margin-bottom:0.4rem; text-transform:uppercase;">購入明細</div>
            ${detailsHtml}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;

    // Attach delete listeners
    container.querySelectorAll('.trigger-delete-receipt').forEach(btn => {
      btn.addEventListener('click', (e) => {
        pendingDeleteId = btn.dataset.receiptId;
        document.getElementById('delete-modal').classList.add('active');
      });
    });

  } catch (err) {
    console.error(err);
    container.innerHTML = `<div style="color:var(--danger); padding:1rem;">投稿履歴の取得中にエラーが発生しました</div>`;
  }
};
