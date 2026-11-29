/**
 * Supabase 設定
 * - サーバーAPI (/api/config) 経由で .env（またはNetlify環境変数）から安全に読み込みます。
 * - ユーザーが画面上で手動設定した値 (localStorage) がある場合はそれを優先します。
 */
export const CONFIG = {
  supabaseUrl: "https://zccbxvxzcnzjhzxuxcbg.supabase.co",
  supabaseAnonKey: ""
};

let serverConfigLoaded = false;
let configPromise = null;

export async function fetchServerConfig() {
  if (serverConfigLoaded) return CONFIG;
  if (configPromise) return configPromise;

  configPromise = (async () => {
    try {
      const apiBase = (window.location.port && window.location.port !== '3000' && window.location.port !== '8888')
        ? 'http://localhost:3000'
        : '';
      const res = await fetch(`${apiBase}/api/config`);
      if (res.ok) {
        const data = await res.json();
        if (data.supabaseUrl) {
          CONFIG.supabaseUrl = data.supabaseUrl;
        }
        if (data.supabaseAnonKey) {
          CONFIG.supabaseAnonKey = data.supabaseAnonKey;
        }
        serverConfigLoaded = true;
        console.log("✔ .env からSupabase設定を取得しました:", CONFIG.supabaseUrl);
      }
    } catch (e) {
      console.warn("サーバー設定の取得をスキップしました (ローカルデフォルト使用):", e.message);
    }
    return CONFIG;
  })();

  return configPromise;
}

export const getSupabaseUrl = () => {
  const saved = localStorage.getItem("pc_supabase_url");
  // 古いローカルホストまたは初期ダミーが残っている場合はクリーンアップ
  if (saved && (saved.includes("127.0.0.1:54321") || saved.includes("zccbxvxzcnzjhzuxxcbg"))) {
    localStorage.removeItem("pc_supabase_url");
    return CONFIG.supabaseUrl;
  }
  return saved || CONFIG.supabaseUrl;
};

export const getSupabaseKey = () => {
  const saved = localStorage.getItem("pc_supabase_key");
  if (saved && (saved.includes("dummy") || saved.includes("sb_publishable_LSElUkcVdlh4LJvufZOb0Q"))) {
    localStorage.removeItem("pc_supabase_key");
    return CONFIG.supabaseAnonKey;
  }
  return saved || CONFIG.supabaseAnonKey;
};

export const saveSupabaseConfig = (url, key) => {
  if (url) localStorage.setItem("pc_supabase_url", url.trim());
  if (key) localStorage.setItem("pc_supabase_key", key.trim());
};

export const resetSupabaseConfig = () => {
  localStorage.removeItem("pc_supabase_url");
  localStorage.removeItem("pc_supabase_key");
};
