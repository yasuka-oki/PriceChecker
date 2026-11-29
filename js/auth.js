/**
 * Authentication UI & Controller Module
 */
import { signUp, signIn, signOut, getCurrentUser, subscribeAuthChange, getIsMockMode } from './supabaseClient.js';

let currentUser = null;

export const initAuth = (onUserChangeCallback) => {
  const authModal = document.getElementById('auth-modal');
  const loginBtn = document.getElementById('nav-login-btn');
  const logoutBtn = document.getElementById('nav-logout-btn');
  const closeModalBtn = document.getElementById('auth-modal-close');
  
  const tabLogin = document.getElementById('tab-login');
  const tabSignup = document.getElementById('tab-signup');
  const formLogin = document.getElementById('form-login');
  const formSignup = document.getElementById('form-signup');

  // Modal open / close handlers
  if (loginBtn) {
    loginBtn.addEventListener('click', () => {
      authModal.classList.add('active');
    });
  }

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', () => {
      authModal.classList.remove('active');
    });
  }

  // Modal tab toggle
  if (tabLogin && tabSignup) {
    tabLogin.addEventListener('click', () => {
      tabLogin.classList.add('active');
      tabSignup.classList.remove('active');
      formLogin.classList.remove('hidden');
      formSignup.classList.add('hidden');
    });

    tabSignup.addEventListener('click', () => {
      tabSignup.classList.add('active');
      tabLogin.classList.remove('active');
      formSignup.classList.remove('hidden');
      formLogin.classList.add('hidden');
    });
  }

  // Login form submit
  if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const errorEl = document.getElementById('login-error');
      errorEl.textContent = '';

      try {
        const { data, error } = await signIn(email, password);
        if (error) {
          errorEl.textContent = error.message || 'ログインに失敗しました。';
          return;
        }
        authModal.classList.remove('active');
        showToast('ログインしました', 'success');
      } catch (err) {
        errorEl.textContent = 'エラーが発生しました。';
      }
    });
  }

  // Signup form submit
  if (formSignup) {
    formSignup.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('signup-email').value;
      const password = document.getElementById('signup-password').value;
      const errorEl = document.getElementById('signup-error');
      errorEl.textContent = '';

      try {
        const { data, error } = await signUp(email, password);
        if (error) {
          errorEl.textContent = error.message || '会員登録に失敗しました。';
          return;
        }
        authModal.classList.remove('active');
        showToast('会員登録が完了しました！', 'success');
      } catch (err) {
        errorEl.textContent = 'エラーが発生しました。';
      }
    });
  }

  // Logout handler
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await signOut();
      showToast('ログアウトしました', 'info');
    });
  }

  // Auth State Listener
  subscribeAuthChange((user) => {
    currentUser = user;
    updateAuthUI(user);
    if (onUserChangeCallback) onUserChangeCallback(user);
  });
};

const updateAuthUI = (user) => {
  const loginBtn = document.getElementById('nav-login-btn');
  const logoutBtn = document.getElementById('nav-logout-btn');
  const userStatusBadge = document.getElementById('user-status-badge');
  const userEmailDisplay = document.getElementById('user-email-display');
  const postTabBtn = document.getElementById('nav-post-btn');
  const mypageTabBtn = document.getElementById('nav-mypage-btn');

  if (user) {
    if (loginBtn) loginBtn.classList.add('hidden');
    if (logoutBtn) logoutBtn.classList.remove('hidden');
    if (userStatusBadge) userStatusBadge.classList.remove('hidden');
    if (userEmailDisplay) userEmailDisplay.textContent = user.email || 'ログイン中';

    if (postTabBtn) postTabBtn.removeAttribute('title');
    if (mypageTabBtn) mypageTabBtn.removeAttribute('title');
  } else {
    if (loginBtn) loginBtn.classList.remove('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
    if (userStatusBadge) userStatusBadge.classList.add('hidden');

    if (postTabBtn) postTabBtn.setAttribute('title', 'ログインが必要です');
    if (mypageTabBtn) mypageTabBtn.setAttribute('title', 'ログインが必要です');
  }
};

export const getAuthUser = () => currentUser;

export const showToast = (message, type = 'info') => {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
    <span>${escapeHTML(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
};

// XSS Sanitizer Helper
export const escapeHTML = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};
