/**
 * PriceChecker Main Application Entrypoint & Orchestrator
 */
import { initSupabaseClient, getIsMockMode } from './supabaseClient.js';
import { getConfig, saveConfig, resetConfig } from './config.js';
import { initAuth, showToast } from './auth.js';
import { initPriceSearch, loadAndRenderData } from './priceSearch.js';
import { initReceiptPost } from './receiptPost.js';
import { initMyPage, renderMyReceipts } from './myPage.js';

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Initialize Supabase Client
  initSupabaseClient();
  updateConfigBannerState();

  // 2. Tab Navigation Orchestration
  setupNavigation();

  // 3. Settings Modal Setup
  setupConfigModal();

  // 4. Theme Switcher
  setupThemeToggle();

  // 5. Initialize Sub-modules
  initAuth((user) => {
    // Auth state changed callback
    renderMyReceipts();
  });

  await initPriceSearch();
  await initReceiptPost();
  await initMyPage();
});

function setupNavigation() {
  const navTopBtn = document.getElementById('nav-top-btn');
  const navPostBtn = document.getElementById('nav-post-btn');
  const navMypageBtn = document.getElementById('nav-mypage-btn');

  const pageTop = document.getElementById('page-top');
  const pagePost = document.getElementById('page-post');
  const pageMypage = document.getElementById('page-mypage');

  const navButtons = [navTopBtn, navPostBtn, navMypageBtn];
  const pages = [pageTop, pagePost, pageMypage];

  function switchPage(activeBtn, activePage) {
    navButtons.forEach(btn => btn && btn.classList.remove('active'));
    pages.forEach(pg => pg && pg.classList.remove('active'));

    if (activeBtn) activeBtn.classList.add('active');
    if (activePage) activePage.classList.add('active');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (navTopBtn) {
    navTopBtn.addEventListener('click', () => {
      switchPage(navTopBtn, pageTop);
      loadAndRenderData();
    });
  }

  if (navPostBtn) {
    navPostBtn.addEventListener('click', () => {
      switchPage(navPostBtn, pagePost);
    });
  }

  if (navMypageBtn) {
    navMypageBtn.addEventListener('click', () => {
      switchPage(navMypageBtn, pageMypage);
      renderMyReceipts();
    });
  }
}

function updateConfigBannerState() {
  const banner = document.getElementById('config-banner');
  const isMock = getIsMockMode();
  const { isConfigured } = getConfig();

  if (banner) {
    if (isMock) {
      banner.innerHTML = `
        <div>
          <i class="fas fa-info-circle" style="color:#818cf8;"></i> 
          <strong>デモ / オフラインモードで動作中</strong> (Supabase設定未完了のためサンプルデータで表示・確認できます)
        </div>
        <button id="open-config-btn" class="config-btn">
          <i class="fas fa-cog"></i> Supabase接続設定
        </button>
      `;
    } else {
      banner.innerHTML = `
        <div>
          <i class="fas fa-check-circle" style="color:#34d399;"></i> 
          <strong>Supabase ライブ連携中</strong>
        </div>
        <button id="open-config-btn" class="config-btn">
          <i class="fas fa-cog"></i> 設定変更
        </button>
      `;
    }

    const openConfigBtn = document.getElementById('open-config-btn');
    if (openConfigBtn) {
      openConfigBtn.addEventListener('click', () => {
        document.getElementById('config-modal').classList.add('active');
      });
    }
  }
}

function setupConfigModal() {
  const modal = document.getElementById('config-modal');
  const closeBtn = document.getElementById('config-modal-close');
  const form = document.getElementById('config-form');
  const resetBtn = document.getElementById('config-reset-btn');

  const { supabaseUrl, supabaseAnonKey } = getConfig();
  const urlInput = document.getElementById('cfg-url-input');
  const keyInput = document.getElementById('cfg-key-input');

  if (urlInput) urlInput.value = supabaseUrl.includes('xyzcompany') ? '' : supabaseUrl;
  if (keyInput) keyInput.value = supabaseAnonKey.includes('dummy_key') ? '' : supabaseAnonKey;

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('active');
    });
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = urlInput.value.trim();
      const key = keyInput.value.trim();

      if (!url || !key) {
        showToast('Project URL と Anon Key を両方入力してください', 'error');
        return;
      }

      saveConfig(url, key);
      showToast('設定を保存しました。ページを再読み込みします。', 'success');
      setTimeout(() => location.reload(), 1000);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      resetConfig();
      showToast('設定をリセットしました。デモモードに復帰します。', 'info');
      setTimeout(() => location.reload(), 1000);
    });
  }
}

function setupThemeToggle() {
  const toggleBtn = document.getElementById('theme-toggle-btn');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('light-theme');
      const isLight = document.body.classList.contains('light-theme');
      toggleBtn.innerHTML = isLight ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
    });
  }
}
