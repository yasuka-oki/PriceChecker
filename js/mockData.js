/**
 * Mock Data for Offline / Fallback Demo Mode
 */
export const initialMockCategories = [
  { category_id: 'cat-1', category_name: '食品・生鮮' },
  { category_id: 'cat-2', category_name: '飲料・酒類' },
  { category_id: 'cat-3', category_name: '日用品・生活雑貨' },
  { category_id: 'cat-4', category_name: 'お菓子・スナック' },
];

export const initialMockShops = [
  { shop_id: 'shop-1', shop_name: 'スーパーマルエツ 渋谷店', chain_name: 'マルエツ', created_at: '2026-10-01T10:00:00Z' },
  { shop_id: 'shop-2', shop_name: 'ライフ 新宿店', chain_name: 'ライフ', created_at: '2026-10-01T10:00:00Z' },
  { shop_id: 'shop-3', shop_name: 'マツモトキヨシ 原宿店', chain_name: 'マツモトキヨシ', created_at: '2026-10-02T10:00:00Z' },
  { shop_id: 'shop-4', shop_name: '業務スーパー 池袋店', chain_name: '業務スーパー', created_at: '2026-10-03T10:00:00Z' },
];

export const initialMockProducts = [
  { product_id: 'prod-1', category_id: 'cat-1', product_name: '明治おいしい牛乳', jan_code: '4902705111111', volume: 900, unit: 'ml', created_at: '2026-10-01T10:00:00Z' },
  { product_id: 'prod-2', category_id: 'cat-1', product_name: '国産鶏むね肉', jan_code: '4900000000001', volume: 100, unit: 'g', created_at: '2026-10-01T10:00:00Z' },
  { product_id: 'prod-3', category_id: 'cat-2', product_name: 'コカ・コーラ', jan_code: '4902102000000', volume: 500, unit: 'ml', created_at: '2026-10-01T10:00:00Z' },
  { product_id: 'prod-4', category_id: 'cat-3', product_name: 'ネピア ネピアティシュ 5個パック', jan_code: '4901121000000', volume: 5, unit: '個', created_at: '2026-10-02T10:00:00Z' },
];

export const initialMockShopProducts = [
  { shop_product_id: 'sp-1', shop_id: 'shop-1', product_id: 'prod-1' },
  { shop_product_id: 'sp-2', shop_id: 'shop-2', product_id: 'prod-1' },
  { shop_product_id: 'sp-3', shop_id: 'shop-1', product_id: 'prod-2' },
  { shop_product_id: 'sp-4', shop_id: 'shop-4', product_id: 'prod-2' },
  { shop_product_id: 'sp-5', shop_id: 'shop-3', product_id: 'prod-4' },
];

export const initialMockReceipts = [
  {
    receipt_id: 'rec-1',
    shop_id: 'shop-1',
    user_id: 'demo-user-id',
    user_email: 'demo@example.com',
    purchased_at: '2026-10-03T14:30:00Z',
    total_amount: 546,
    created_at: '2026-10-03T15:00:00Z',
  },
  {
    receipt_id: 'rec-2',
    shop_id: 'shop-2',
    user_id: 'demo-user-2',
    user_email: 'user2@example.com',
    purchased_at: '2026-10-04T09:15:00Z',
    total_amount: 258,
    created_at: '2026-10-04T10:00:00Z',
  },
  {
    receipt_id: 'rec-3',
    shop_id: 'shop-4',
    user_id: 'demo-user-id',
    user_email: 'demo@example.com',
    purchased_at: '2026-10-04T11:00:00Z',
    total_amount: 320,
    created_at: '2026-10-04T11:15:00Z',
  }
];

export const initialMockReceiptDetails = [
  { detail_id: 'dt-1', receipt_id: 'rec-1', product_id: 'prod-1', unit_price: 248, is_tax_included: true, quantity: 1 },
  { detail_id: 'dt-2', receipt_id: 'rec-1', product_id: 'prod-2', unit_price: 78, is_tax_included: true, quantity: 3 },
  { detail_id: 'dt-3', receipt_id: 'rec-2', product_id: 'prod-1', unit_price: 258, is_tax_included: true, quantity: 1 },
  { detail_id: 'dt-4', receipt_id: 'rec-3', product_id: 'prod-2', unit_price: 64, is_tax_included: true, quantity: 5 },
];
