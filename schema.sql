-- ========================================================
-- PriceChecker スキーマ作成SQL (レシート & チラシ対応)
-- Supabase SQL Editor に貼り付けて実行してください
-- ========================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. shops (店舗)
CREATE TABLE IF NOT EXISTS public.shops (
    shop_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_name TEXT NOT NULL,
    chain_name TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. receipts (レシート親テーブル)
CREATE TABLE IF NOT EXISTS public.receipts (
    receipt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID REFERENCES public.shops(shop_id) ON DELETE SET NULL,
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    total_amount NUMERIC NOT NULL DEFAULT 0,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. receipt_details (レシート購入明細)
CREATE TABLE IF NOT EXISTS public.receipt_details (
    detail_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID REFERENCES public.receipts(receipt_id) ON DELETE CASCADE,
    product_name TEXT NOT NULL,
    unit_price NUMERIC NOT NULL,
    quantity NUMERIC NOT NULL DEFAULT 1,
    is_tax_included BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. flyers (チラシ親テーブル)
CREATE TABLE IF NOT EXISTS public.flyers (
    flyer_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID REFERENCES public.shops(shop_id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to DATE,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. flyer_details (チラシ特売明細)
CREATE TABLE IF NOT EXISTS public.flyer_details (
    flyer_detail_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flyer_id UUID REFERENCES public.flyers(flyer_id) ON DELETE CASCADE,
    product_name TEXT NOT NULL,
    special_price NUMERIC NOT NULL,
    unit TEXT DEFAULT '個',
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ========================================================
-- Row Level Security (RLS) 設定
-- ========================================================

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flyer_details ENABLE ROW LEVEL SECURITY;

-- 誰でも参照・追加可能にするポリシー (anon key利用時)
DROP POLICY IF EXISTS "Public select shops" ON public.shops;
CREATE POLICY "Public select shops" ON public.shops FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert shops" ON public.shops;
CREATE POLICY "Public insert shops" ON public.shops FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public select receipts" ON public.receipts;
CREATE POLICY "Public select receipts" ON public.receipts FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert receipts" ON public.receipts;
CREATE POLICY "Public insert receipts" ON public.receipts FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public select receipt_details" ON public.receipt_details;
CREATE POLICY "Public select receipt_details" ON public.receipt_details FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert receipt_details" ON public.receipt_details;
CREATE POLICY "Public insert receipt_details" ON public.receipt_details FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public select flyers" ON public.flyers;
CREATE POLICY "Public select flyers" ON public.flyers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert flyers" ON public.flyers;
CREATE POLICY "Public insert flyers" ON public.flyers FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public select flyer_details" ON public.flyer_details;
CREATE POLICY "Public select flyer_details" ON public.flyer_details FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert flyer_details" ON public.flyer_details;
CREATE POLICY "Public insert flyer_details" ON public.flyer_details FOR INSERT WITH CHECK (true);

-- 初期店舗データ（サンプル）
INSERT INTO public.shops (shop_name, chain_name) VALUES
  ('ライフ 渋谷東店', 'ライフ'),
  ('スーパーマルエツ 渋谷店', 'マルエツ'),
  ('マツモトキヨシ 原宿店', 'マツモトキヨシ'),
  ('業務スーパー 池袋店', '業務スーパー')
ON CONFLICT DO NOTHING;
