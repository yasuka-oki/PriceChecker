/**
 * Supabase 設定
 * - ローカルSupabase（supabase start）起動時は通常 http://127.0.0.1:54321 です。
 * - クラウド版Supabaseを使用する場合は、画面右上の「設定」からURLとAnon Keyを保存できます。
 */
export const CONFIG = {
  // ローカルSupabase標準デフォルト
  supabaseUrl: "http://127.0.0.1:54321",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM0NjcxOTl9.dummy"
};

export const getSupabaseUrl = () => {
  const saved = localStorage.getItem("pc_supabase_url");
  // 古い無効なダミーURLがキャッシュされている場合はリセット
  if (saved && saved.includes("zccbxvxzcnzjhzuxxcbg")) {
    localStorage.removeItem("pc_supabase_url");
    return CONFIG.supabaseUrl;
  }
  return saved || CONFIG.supabaseUrl;
};

export const getSupabaseKey = () => {
  const saved = localStorage.getItem("pc_supabase_key");
  if (saved && saved.includes("sb_publishable_LSElUkcVdlh4LJvufZOb0Q")) {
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
