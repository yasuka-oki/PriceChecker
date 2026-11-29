/**
 * Netlify Function: /api/analyze
 * クライアントから受け取った画像データを、サーバーサイドの環境変数 GEMINI_API_KEY を使用して
 * Google Gemini API に安全に中継・解析します。APIキーはクライアントに一切露出しません。
 */

const DEFAULT_MODEL = "gemini-3.8-flash";

exports.handler = async (event, context) => {
  // CORSヘッダー
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method Not Allowed. POST is required." })
    };
  }

  // 1. 環境変数の確認
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "GEMINI_API_KEY_MISSING",
        message: "Gemini APIキーが設定されていません。.envファイル（またはNetlify環境変数）に GEMINI_API_KEY を設定してください。"
      })
    };
  }

  try {
    const payload = JSON.parse(event.body || "{}");
    const { imageBase64, mimeType = "image/jpeg", docType = "receipt", model } = payload;

    if (!imageBase64) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "画像データ（imageBase64）が送信されていません。" })
      };
    }

    const selectedModel = model || process.env.GEMINI_MODEL || DEFAULT_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;

    const promptText = `この画像は${docType === 'receipt' ? 'レシート' : '店舗の特売チラシ'}です。
画像から以下の情報を抽出し、必ず純粋なJSONオブジェクトのみで返してください。Markdownの\`\`\`json等の記号は含めないでください。

抽出項目:
- shop: 店舗名 (文字列)
- date: 日付 (YYYY-MM-DD または YYYY-MM-DDTHH:mm 形式)
- items: 商品の配列。各商品は { "name": 商品名, "price": 税込価格(数値), "qty": 数量(数値) } を含むこと。

※余計な挨拶や解説文は一切含めず、JSONデータのみを出力してください。`;

    const geminiPayload = {
      contents: [
        {
          parts: [
            { text: promptText },
            {
              inline_data: {
                mime_type: mimeType,
                data: imageBase64
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json"
      }
    };

    console.log(`[Gemini API] 解析リクエスト送信: model=${selectedModel}, docType=${docType}`);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiPayload)
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[Gemini API エラー] status=${response.status}:`, errText);
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({
          error: "GEMINI_API_ERROR",
          message: `Gemini API呼び出しエラー (${response.status}): ${errText}`
        })
      };
    }

    const result = await response.json();
    const candidate = result.candidates?.[0];
    const textOutput = candidate?.content?.parts?.[0]?.text;

    if (!textOutput) {
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({ error: "AIから有効なテキスト応答が得られませんでした。" })
      };
    }

    let parsedData;
    try {
      parsedData = JSON.parse(textOutput);
    } catch (e) {
      // 万が一Markdown記法が付いていた場合のフォールバック
      const cleaned = textOutput.replace(/```json/g, '').replace(/```/g, '').trim();
      parsedData = JSON.parse(cleaned);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        data: parsedData,
        model: selectedModel
      })
    };

  } catch (err) {
    console.error("[Function Error]:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "INTERNAL_ERROR",
        message: err.message || "画像解析処理中にエラーが発生しました。"
      })
    };
  }
};
