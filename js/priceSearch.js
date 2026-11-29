/**
 * Price Comparison & Search View Controller
 */
import { fetchCategories, fetchPriceComparisonData } from './supabaseClient.js';
import { escapeHTML } from './auth.js';

let allPriceData = [];
let allCategories = [];
let selectedCategoryId = 'ALL';
let currentSearchQuery = '';
let currentSortOrder = 'PRICE_ASC';

export const initPriceSearch = async () => {
  const searchInput = document.getElementById('search-product-input');
  const sortSelect = document.getElementById('sort-select');
  const categoryChipsContainer = document.getElementById('category-chips-container');

  // Load Categories
  allCategories = await fetchCategories();
  renderCategoryChips(allCategories);

  // Search input event
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearchQuery = e.target.value.trim().toLowerCase();
      applyFiltersAndRender();
    });
  }

  // Sort select event
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      currentSortOrder = e.target.value;
      applyFiltersAndRender();
    });
  }

  // Initial Data Load
  await loadAndRenderData();
};

export const loadAndRenderData = async () => {
  const gridContainer = document.getElementById('price-cards-grid');
  if (gridContainer) {
    gridContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 0; color: var(--text-muted);">
        <i class="fas fa-spinner fa-spin fa-2x"></i>
        <p class="mt-2">最新の価格比較データを読み込み中...</p>
      </div>
    `;
  }

  allPriceData = await fetchPriceComparisonData();
  applyFiltersAndRender();
};

const renderCategoryChips = (categories) => {
  const container = document.getElementById('category-chips-container');
  if (!container) return;

  let html = `<button class="chip active" data-category-id="ALL">すべて</button>`;
  categories.forEach(cat => {
    html += `<button class="chip" data-category-id="${escapeHTML(cat.category_id)}">${escapeHTML(cat.category_name)}</button>`;
  });
  container.innerHTML = html;

  container.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', (e) => {
      container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      selectedCategoryId = btn.dataset.categoryId;
      applyFiltersAndRender();
    });
  });
};

const applyFiltersAndRender = () => {
  let filtered = [...allPriceData];

  // Category Filter
  if (selectedCategoryId !== 'ALL') {
    filtered = filtered.filter(item => item.category_id === selectedCategoryId);
  }

  // Search Keyword Filter
  if (currentSearchQuery) {
    filtered = filtered.filter(item => 
      item.product_name.toLowerCase().includes(currentSearchQuery) ||
      item.category_name.toLowerCase().includes(currentSearchQuery) ||
      (item.jan_code && item.jan_code.includes(currentSearchQuery)) ||
      item.shop_prices.some(s => s.shop_name.toLowerCase().includes(currentSearchQuery))
    );
  }

  // Sorting
  filtered.sort((a, b) => {
    if (currentSortOrder === 'PRICE_ASC') return (a.min_price || 999999) - (b.min_price || 999999);
    if (currentSortOrder === 'PRICE_DESC') return (b.min_price || 0) - (a.min_price || 0);
    if (currentSortOrder === 'NAME_ASC') return a.product_name.localeCompare(b.product_name, 'ja');
    return 0;
  });

  renderCards(filtered);
};

const renderCards = (items) => {
  const gridContainer = document.getElementById('price-cards-grid');
  const countDisplay = document.getElementById('result-count-display');
  
  if (countDisplay) {
    countDisplay.textContent = `${items.length} 件の商品`;
  }

  if (!gridContainer) return;

  if (items.length === 0) {
    gridContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; color: var(--text-muted); background: var(--card-bg); border-radius: var(--radius-lg); border: 1px dashed var(--card-border);">
        <i class="fas fa-search fa-3x" style="opacity: 0.4; margin-bottom: 1rem;"></i>
        <h3>該当する商品が見つかりませんでした</h3>
        <p class="mt-1">検索ワードを変えるか、新しいレシートを投稿して価格を追加してみましょう！</p>
      </div>
    `;
    return;
  }

  let html = '';
  items.forEach(item => {
    const minPriceFormatted = item.min_price ? `¥${item.min_price.toLocaleString()}` : '未登録';
    const avgPriceFormatted = item.avg_price ? `¥${item.avg_price.toLocaleString()}` : '-';
    const maxPriceFormatted = item.max_price ? `¥${item.max_price.toLocaleString()}` : '-';
    
    const specText = item.volume && item.unit ? `(${item.volume}${item.unit})` : '';

    let shopsListHtml = '';
    if (item.shop_prices && item.shop_prices.length > 0) {
      item.shop_prices.forEach((sp, idx) => {
        const isLowest = idx === 0;
        shopsListHtml += `
          <li class="shop-price-item ${isLowest ? 'cheapest' : ''}">
            <div>
              <div class="shop-info-text">
                ${escapeHTML(sp.shop_name)}
                ${isLowest ? '<span class="lowest-badge"><i class="fas fa-crown"></i> 最安値</span>' : ''}
              </div>
              <div class="chain-subtext">${escapeHTML(sp.chain_name || '')} ${formatDate(sp.purchased_at)}</div>
            </div>
            <div class="price-tag ${isLowest ? 'text-accent' : ''}">
              ¥${sp.price.toLocaleString()}
            </div>
          </li>
        `;
      });
    } else {
      shopsListHtml = `<li style="color: var(--text-subtle); font-size: 0.85rem; padding: 0.5rem;">登録店舗価格なし</li>`;
    }

    html += `
      <div class="product-card">
        <div>
          <div class="product-header">
            <span class="category-tag">${escapeHTML(item.category_name)}</span>
            ${item.jan_code ? `<span style="font-size:0.75rem; color: var(--text-subtle);">JAN: ${escapeHTML(item.jan_code)}</span>` : ''}
          </div>
          <h3 class="product-title">${escapeHTML(item.product_name)} <span class="product-spec">${escapeHTML(specText)}</span></h3>

          <div class="price-stats-box">
            <div class="stat-item">
              <div class="label">最安価格</div>
              <div class="value lowest">${minPriceFormatted}</div>
            </div>
            <div class="stat-item">
              <div class="label">平均価格</div>
              <div class="value">${avgPriceFormatted}</div>
            </div>
          </div>

          <div style="font-size: 0.85rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.5rem;">
            <i class="fas fa-store"></i> 取扱店舗・価格比較 (${item.shop_prices ? item.shop_prices.length : 0}件)
          </div>
          <ul class="shop-price-list">
            ${shopsListHtml}
          </ul>
        </div>
      </div>
    `;
  });

  gridContainer.innerHTML = html;
};

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
