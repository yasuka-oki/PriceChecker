/**
 * Receipt Post Form View Controller
 */
import { fetchShops, fetchCategories, fetchProducts, saveReceiptWithDetails } from './supabaseClient.js';
import { getAuthUser, showToast, escapeHTML } from './auth.js';
import { loadAndRenderData } from './priceSearch.js';

let existingShops = [];
let existingCategories = [];
let existingProducts = [];
let detailRowCount = 0;

export const initReceiptPost = async () => {
  const form = document.getElementById('receipt-post-form');
  const addRowBtn = document.getElementById('add-detail-row-btn');
  const shopSelect = document.getElementById('post-shop-select');

  // Load select options
  existingShops = await fetchShops();
  existingCategories = await fetchCategories();
  existingProducts = await fetchProducts();

  populateShopOptions();
  populateCategoryOptions();

  // Set default date to today
  const dateInput = document.getElementById('post-purchased-at');
  if (dateInput && !dateInput.value) {
    const now = new Date();
    const isoDate = now.toISOString().slice(0, 16);
    dateInput.value = isoDate;
  }

  // Toggle new shop fields
  if (shopSelect) {
    shopSelect.addEventListener('change', (e) => {
      const newShopFields = document.getElementById('new-shop-fields');
      if (e.target.value === 'NEW') {
        newShopFields.classList.remove('hidden');
      } else {
        newShopFields.classList.add('hidden');
      }
    });
  }

  // Add detail row button
  if (addRowBtn) {
    addRowBtn.addEventListener('click', () => {
      addDetailRow();
    });
  }

  // Add initial 2 detail rows if empty
  const container = document.getElementById('detail-rows-container');
  if (container && container.children.length === 0) {
    addDetailRow();
    addDetailRow();
  }

  // Form submission
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await handleFormSubmit();
    });
  }
};

const populateShopOptions = () => {
  const shopSelect = document.getElementById('post-shop-select');
  if (!shopSelect) return;

  let html = `<option value="">-- 既存の店舗を選択 --</option>`;
  existingShops.forEach(s => {
    html += `<option value="${escapeHTML(s.shop_id)}">${escapeHTML(s.shop_name)} ${s.chain_name ? `(${escapeHTML(s.chain_name)})` : ''}</option>`;
  });
  html += `<option value="NEW">+ 新しい店舗を入力・登録</option>`;
  shopSelect.innerHTML = html;
};

const populateCategoryOptions = () => {
  // stored for rows
};

const addDetailRow = () => {
  const container = document.getElementById('detail-rows-container');
  if (!container) return;

  detailRowCount++;
  const rowId = `row-${detailRowCount}`;

  let productOptions = `<option value="">-- 既存商品を選択または新規直接入力 --</option>`;
  existingProducts.forEach(p => {
    productOptions += `<option value="${escapeHTML(p.product_id)}" data-name="${escapeHTML(p.product_name)}" data-category="${escapeHTML(p.category_id || '')}" data-volume="${escapeHTML(p.volume || '')}" data-unit="${escapeHTML(p.unit || '')}">${escapeHTML(p.product_name)} (${p.volume || ''}${p.unit || ''})</option>`;
  });
  productOptions += `<option value="NEW">+ 新しい商品を直接入力</option>`;

  let categoryOptions = `<option value="">カテゴリを選択</option>`;
  existingCategories.forEach(c => {
    categoryOptions += `<option value="${escapeHTML(c.category_id)}">${escapeHTML(c.category_name)}</option>`;
  });

  const rowDiv = document.createElement('div');
  rowDiv.className = 'detail-row';
  rowDiv.id = rowId;
  rowDiv.innerHTML = `
    <div>
      <select class="select-control product-select" style="margin-bottom:0.4rem; width:100%;">
        ${productOptions}
      </select>
      <input type="text" class="form-control form-control-no-icon product-name-input" placeholder="商品名 (必須)" required>
      <div class="new-product-extra hidden" style="margin-top:0.4rem; display:grid; grid-template-columns: 1fr 1fr 1fr; gap:0.4rem;">
        <select class="select-control product-cat-select">${categoryOptions}</select>
        <input type="number" class="form-control form-control-no-icon product-vol-input" placeholder="容量 (例: 900)">
        <input type="text" class="form-control form-control-no-icon product-unit-input" placeholder="単位 (例: ml, g)">
      </div>
    </div>

    <div>
      <input type="number" class="form-control form-control-no-icon unit-price-input" placeholder="単価 (円)" min="0" step="1" required>
    </div>

    <div>
      <input type="number" class="form-control form-control-no-icon quantity-input" value="1" min="1" step="1" required>
    </div>

    <div>
      <label class="tax-checkbox-wrapper">
        <input type="checkbox" class="tax-checkbox" checked> 税込
      </label>
    </div>

    <div class="detail-del">
      <button type="button" class="btn btn-danger btn-sm remove-row-btn" title="明細を削除">
        <i class="fas fa-trash"></i>
      </button>
    </div>
  `;

  container.appendChild(rowDiv);

  // Attach row event listeners
  const prodSelect = rowDiv.querySelector('.product-select');
  const prodNameInput = rowDiv.querySelector('.product-name-input');
  const extraFields = rowDiv.querySelector('.new-product-extra');
  const catSelect = rowDiv.querySelector('.product-cat-select');
  const volInput = rowDiv.querySelector('.product-vol-input');
  const unitInput = rowDiv.querySelector('.product-unit-input');
  const priceInput = rowDiv.querySelector('.unit-price-input');
  const qtyInput = rowDiv.querySelector('.quantity-input');
  const removeBtn = rowDiv.querySelector('.remove-row-btn');

  prodSelect.addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'NEW') {
      prodNameInput.value = '';
      prodNameInput.readOnly = false;
      extraFields.classList.remove('hidden');
    } else if (val) {
      const selectedOption = prodSelect.options[prodSelect.selectedIndex];
      prodNameInput.value = selectedOption.dataset.name || '';
      prodNameInput.readOnly = true;
      catSelect.value = selectedOption.dataset.category || '';
      volInput.value = selectedOption.dataset.volume || '';
      unitInput.value = selectedOption.dataset.unit || '';
      extraFields.classList.remove('hidden');
    } else {
      prodNameInput.value = '';
      prodNameInput.readOnly = false;
      extraFields.classList.add('hidden');
    }
  });

  priceInput.addEventListener('input', calculateTotal);
  qtyInput.addEventListener('input', calculateTotal);

  removeBtn.addEventListener('click', () => {
    if (container.children.length > 1) {
      rowDiv.remove();
      calculateTotal();
    } else {
      showToast('明細は少なくとも1件入力してください', 'error');
    }
  });

  calculateTotal();
};

const calculateTotal = () => {
  const container = document.getElementById('detail-rows-container');
  if (!container) return;

  let total = 0;
  const rows = container.querySelectorAll('.detail-row');
  rows.forEach(row => {
    const price = Number(row.querySelector('.unit-price-input').value) || 0;
    const qty = Number(row.querySelector('.quantity-input').value) || 0;
    total += price * qty;
  });

  const display = document.getElementById('calculated-total-display');
  if (display) {
    display.textContent = `¥${total.toLocaleString()}`;
  }
};

const handleFormSubmit = async () => {
  const user = getAuthUser();
  if (!user) {
    showToast('レシートの投稿にはログインが必要です', 'error');
    document.getElementById('auth-modal').classList.add('active');
    return;
  }

  const shopSelectVal = document.getElementById('post-shop-select').value;
  let shopData = {};

  if (shopSelectVal === 'NEW') {
    const newShopName = document.getElementById('new-shop-name').value.trim();
    const newChainName = document.getElementById('new-chain-name').value.trim();
    if (!newShopName) {
      showToast('店舗名を入力してください', 'error');
      return;
    }
    shopData = { shop_name: newShopName, chain_name: newChainName };
  } else if (shopSelectVal) {
    const found = existingShops.find(s => s.shop_id === shopSelectVal);
    shopData = { shop_id: found.shop_id, shop_name: found.shop_name, chain_name: found.chain_name };
  } else {
    showToast('店舗を選択または入力してください', 'error');
    return;
  }

  const purchasedAt = document.getElementById('post-purchased-at').value;
  if (!purchasedAt) {
    showToast('購入日時を選択してください', 'error');
    return;
  }

  const rows = document.querySelectorAll('.detail-row');
  const itemsList = [];

  rows.forEach(row => {
    const prodSelectVal = row.querySelector('.product-select').value;
    const prodName = row.querySelector('.product-name-input').value.trim();
    const catId = row.querySelector('.product-cat-select').value;
    const vol = row.querySelector('.product-vol-input').value;
    const unit = row.querySelector('.product-unit-input').value;
    const unitPrice = row.querySelector('.unit-price-input').value;
    const qty = row.querySelector('.quantity-input').value;
    const isTax = row.querySelector('.tax-checkbox').checked;

    if (prodName && unitPrice) {
      itemsList.push({
        product_id: (prodSelectVal !== 'NEW' && prodSelectVal) ? prodSelectVal : null,
        product_name: prodName,
        category_id: catId || null,
        volume: vol || null,
        unit: unit || null,
        unit_price: Number(unitPrice),
        is_tax_included: isTax,
        quantity: Number(qty) || 1
      });
    }
  });

  if (itemsList.length === 0) {
    showToast('有効な購入明細がありません。商品名と単価を入力してください。', 'error');
    return;
  }

  try {
    const submitBtn = document.getElementById('submit-receipt-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> 保存中...`;

    await saveReceiptWithDetails(shopData, purchasedAt, itemsList, user.id, user.email);
    
    showToast('レシートを投稿しました！', 'success');

    // Reset Form
    document.getElementById('receipt-post-form').reset();
    document.getElementById('new-shop-fields').classList.add('hidden');
    document.getElementById('detail-rows-container').innerHTML = '';
    detailRowCount = 0;
    addDetailRow();
    addDetailRow();

    // Reload search data & open MyPage
    await loadAndRenderData();
    document.getElementById('nav-mypage-btn').click();
  } catch (err) {
    console.error(err);
    showToast('レシート保存中にエラーが発生しました', 'error');
  } finally {
    const submitBtn = document.getElementById('submit-receipt-btn');
    submitBtn.disabled = false;
    submitBtn.innerHTML = `<i class="fas fa-paper-plane"></i> レシートを投稿する`;
  }
};
