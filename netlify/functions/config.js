/**
 * Netlify Function: /api/config
 * クライアント（ブラウザ）向けに、必要な公開設定（SupabaseのURLとAnon Key）を安全に返却します。
 * ※Gemini APIキー等の秘密情報は一切含めません。
 */

exports.handler = async (event, context) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  const supabaseUrl = process.env.SUPABASE_URL || "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({
      supabaseUrl,
      supabaseAnonKey
    })
  };
};
