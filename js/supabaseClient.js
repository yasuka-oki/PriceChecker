/**
 * Supabase クライアント & データ永続化層
 */
import { getSupabaseUrl, getSupabaseKey } from './config.js';

let supabaseClient = null;

export function initSupabase() {
  const url = getSupabaseUrl();
  const key = getSupabaseKey();

  if (window.supabase && url && key) {
    try {
      supabaseClient = window.supabase.createClient(url, key);
      console.log("Supabase Client initialized with:", url);
      return supabaseClient;
    } catch (err) {
      console.error("Failed to initialize Supabase client:", err);
    }
  }
  return null;
}

export function getClient() {
  if (!supabaseClient) {
    return initSupabase();
  }
  return supabaseClient;
}

/**
 * 店舗を検索または新規登録
 */
export async function getOrCreateShop(shopName, chainName = '') {
  const sb = getClient();
  if (!sb) throw new Error("Supabaseクライアントが初期化されていません。");

  if (!shopName || !shopName.trim()) {
    return null;
  }

  const cleanName = shopName.trim();

  // 1. 既存店舗を検索
  const { data: existing, error: searchErr } = await sb
    .from('shops')
    .select('shop_id, shop_name')
    .eq('shop_name', cleanName)
    .maybeSingle();

  if (searchErr) {
    console.warn("Shop search warning:", searchErr);
  }

  if (existing) {
    return existing.shop_id;
  }

  // 2. なければ新規作成
  const { data: newShop, error: insertErr } = await sb
    .from('shops')
    .insert([{
      shop_name: cleanName,
      chain_name: chainName ? chainName.trim() : null
    }])
    .select('shop_id')
    .single();

  if (insertErr) {
    console.error("Failed to create shop:", insertErr);
    throw insertErr;
  }

  return newShop.shop_id;
}

/**
 * レシートと購入明細を保存
 */
export async function saveReceipt({ shopName, chainName, purchasedAt, items, imageUrl }) {
  const sb = getClient();
  if (!sb) throw new Error("Supabaseクライアントが未初期化です。");

  // 1. 店舗IDの取得または作成
  const shopId = await getOrCreateShop(shopName, chainName);

  // 2. 合計金額の算出
  const totalAmount = items.reduce((sum, item) => {
    return sum + (Number(item.unitPrice) * Number(item.quantity));
  }, 0);

  // 3. receipts (親レコード) の保存
  const { data: receipt, error: rErr } = await sb
    .from('receipts')
    .insert([{
      shop_id: shopId,
      purchased_at: purchasedAt || new Date().toISOString(),
      total_amount: totalAmount,
      image_url: imageUrl || null
    }])
    .select()
    .single();

  if (rErr) throw rErr;

  // 4. receipt_details (明細行) の一括保存
  if (items && items.length > 0) {
    const detailsData = items.map(item => ({
      receipt_id: receipt.receipt_id,
      product_name: item.productName,
      unit_price: Number(item.unitPrice),
      quantity: Number(item.quantity) || 1,
      is_tax_included: item.isTaxIncluded !== undefined ? item.isTaxIncluded : true
    }));

    const { error: dErr } = await sb.from('receipt_details').insert(detailsData);
    if (dErr) throw dErr;
  }

  return receipt;
}

/**
 * チラシと特売明細を保存
 */
export async function saveFlyer({ shopName, chainName, title, validFrom, validTo, items, imageUrl }) {
  const sb = getClient();
  if (!sb) throw new Error("Supabaseクライアントが未初期化です。");

  // 1. 店舗IDの取得または作成
  const shopId = await getOrCreateShop(shopName, chainName);

  // 2. flyers (親レコード) の保存
  const { data: flyer, error: fErr } = await sb
    .from('flyers')
    .insert([{
      shop_id: shopId,
      title: title || '特売チラシ',
      valid_from: validFrom || new Date().toISOString().slice(0, 10),
      valid_to: validTo || null,
      image_url: imageUrl || null
    }])
    .select()
    .single();

  if (fErr) throw fErr;

  // 3. flyer_details (特売明細行) の一括保存
  if (items && items.length > 0) {
    const detailsData = items.map(item => ({
      flyer_id: flyer.flyer_id,
      product_name: item.productName,
      special_price: Number(item.specialPrice),
      unit: item.unit || '個'
    }));

    const { error: dErr } = await sb.from('flyer_details').insert(detailsData);
    if (dErr) throw dErr;
  }

  return flyer;
}

/**
 * 保存済み最近のレシート・チラシを取得（一覧確認用）
 */
export async function fetchRecentPosts() {
  const sb = getClient();
  if (!sb) return { receipts: [], flyers: [], error: 'Supabaseクライアント未初期化' };

  try {
    // 1. レシート一覧の取得
    let receipts = [];
    const rRes = await sb
      .from('receipts')
      .select('*, shops(shop_name), receipt_details(*)')
      .order('created_at', { ascending: false })
      .limit(10);
    if (!rRes.error) {
      receipts = rRes.data || [];
    } else {
      console.warn("Receipts fetch warning:", rRes.error.message);
    }

    // 2. チラシ一覧の取得（リレーションエラー時は単体でフォールバック）
    let flyers = [];
    let fRes = await sb
      .from('flyers')
      .select('*, shops(shop_name), flyer_details(*)')
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (fRes.error) {
      // リレーション未設定時のフォールバック取得
      const fallbackRes = await sb
        .from('flyers')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);
      flyers = fallbackRes.data || [];
    } else {
      flyers = fRes.data || [];
    }

    return {
      receipts,
      flyers,
      error: null
    };
  } catch (err) {
    console.warn("Supabaseへの接続に失敗しました:", err.message);
    return {
      receipts: [],
      flyers: [],
      error: err.message
    };
  }
}
