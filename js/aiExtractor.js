/**
 * AI OCR / 画像解析モジュール (クライアントサイド)
 * - レシートまたはチラシ画像から店舗名・日付・商品名・価格リストを抽出します。
 * - セキュリティ配慮: APIキーはブラウザに持たせず、サーバーエンドポイント (/api/analyze) を経由します。
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

export function getGeminiModel() {
  const saved = localStorage.getItem("pc_gemini_model")?.trim();
  if (saved === "gemini-2.0-flash" || saved === "gemini-1.5-flash") {
    localStorage.setItem("pc_gemini_model", DEFAULT_GEMINI_MODEL);
    return DEFAULT_GEMINI_MODEL;
  }
  return saved || DEFAULT_GEMINI_MODEL;
}

export function setGeminiModel(modelName) {
  if (modelName && modelName.trim()) {
    localStorage.setItem("pc_gemini_model", modelName.trim());
  } else {
    localStorage.removeItem("pc_gemini_model");
  }
}

/**
 * 選択された画像をCanvasを使って「長辺1280px以内・JPEG品質0.75」に自動リサイズ・圧縮し、Base64データURLを返却
 */
export function compressImage(file, maxDimension = 1280, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        console.log(`[画像圧縮] 完了: 送信Base64サイズ = 約 ${Math.round(dataUrl.length / 1024)} KB`);
        resolve(dataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 抽出データのキー揺れ・型変換の正規化
 */
function normalizeExtractedData(data, docType) {
  const root = Array.isArray(data) ? { items: data } : (data || {});

  const normalized = {
    docType: docType,
    shopName: root.shop || root.shopName || root.shop_name || '',
    items: []
  };

  normalized.date = root.date || root.dateFrom || root.purchased_at || new Date().toISOString().slice(0, 16);
  normalized.title = root.title || root.flyer_title || '特売チラシ';
  normalized.dateFrom = root.dateFrom || root.date || new Date().toISOString().slice(0, 10);
  normalized.dateTo = root.dateTo || '';

  const rawItems = Array.isArray(root.items) ? root.items : (Array.isArray(data) ? data : []);
  normalized.items = rawItems.map(item => {
    const priceRaw = item.price ?? item.unitPrice ?? item.unit_price ?? item.specialPrice ?? item.special_price ?? 0;
    const cleanPrice = typeof priceRaw === 'string' ? Number(priceRaw.replace(/[^0-9]/g, '')) : Number(priceRaw);

    return {
      productName: item.name || item.productName || item.product_name || '商品',
      unitPrice: isNaN(cleanPrice) ? 0 : cleanPrice,
      specialPrice: isNaN(cleanPrice) ? 0 : cleanPrice,
      quantity: Number(item.qty || item.quantity || 1),
      unit: item.unit || item.unit_name || '個',
      isTaxIncluded: item.isTaxIncluded ?? item.is_tax_included ?? true
    };
  });

  return normalized;
}

/**
 * サーバーの /api/analyze を呼び出して画像を解析するメイン関数
 * @param {File} file 画像ファイル
 * @param {string} docType 'receipt' または 'flyer'
 * @param {Function} [onRetry] 混雑時再試行コールバック
 * @param {string} [modelName] 任意指定モデル名
 */
export async function analyzeImageWithAI(file, docType = 'receipt', onRetry = null, modelName = null) {
  const activeModel = modelName || getGeminiModel();
  console.log(`[AI解析] 開始: 種別=${docType}, モデル=${activeModel}`);

  // 1. 画像圧縮
  const compressedDataUrl = await compressImage(file);
  const base64Data = compressedDataUrl.split(',')[1];
  const mimeType = compressedDataUrl.split(';')[0].split(':')[1] || 'image/jpeg';

  // 2. サーバーAPIエンドポイントへリクエスト
  // VS Code Live Server (ポート5500など) から開かれた場合でも localhost:3000 のAPIを呼べるようフォールバック
  const apiBase = (window.location.port && window.location.port !== '3000' && window.location.port !== '8888')
    ? 'http://localhost:3000'
    : '';
  const endpoint = `${apiBase}/api/analyze`;
  const payload = {
    imageBase64: base64Data,
    mimeType: mimeType,
    docType: docType,
    model: activeModel
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 70000); // 70秒タイムアウト

  try {
    console.log("[AI解析] サーバーAPIへリクエスト送信中 (/api/analyze)...");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    console.log(`[AI解析] レスポンス受信: ステータス = ${response.status}`);

    const resJson = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (resJson.error === 'GEMINI_API_KEY_MISSING') {
        const error = new Error('NO_API_KEY');
        error.detail = resJson.message;
        throw error;
      }
      throw new Error(resJson.message || resJson.error || `サーバーエラー (${response.status})`);
    }

    if (!resJson.data) {
      throw new Error("AIから有効なデータが返却されませんでした。");
    }

    return normalizeExtractedData(resJson.data, docType);

  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error("AI解析リクエストがタイムアウトしました。通信環境や画像サイズをご確認ください。");
    }
    throw err;
  }
}
