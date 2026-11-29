/**
 * Netlify Function: /api/analyze
 * クライアントから受け取った画像データを、サーバーサイドの環境変数 GEMINI_API_KEY を使用して
 * Google Gemini API に安全に中継・解析します。
 * 
 * 堅牢性: 指定モデルが混雑(503)やエラーになった場合、安定している高速モデル(gemini-3.5-flash)へ自動フォールバックします。
 */

const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const FALLBACK_MODELS = ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.7-flash"];

exports.handler = async (event, context) => {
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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "GEMINI_API_KEY_MISSING",
        message: "Gemini APIキーが設定されていません。.envファイルに GEMINI_API_KEY を設定してください。"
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

    const requestedModel = model || PRIMARY_MODEL;
    // 試行するモデル順（リクエストされたモデル ➔ フォールバック候補）
    const candidateModels = [requestedModel, ...FALLBACK_MODELS.filter(m => m !== requestedModel)];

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

    let lastError = null;

    for (const activeModel of candidateModels) {
      try {
        console.log(`[Gemini API] 解析リクエスト送信中: model=${activeModel}`);
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${apiKey}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 25000); // 各モデル25秒でタイムアウト

        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(geminiPayload),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errText = await response.text();
          console.warn(`[Gemini API 混雑/エラー] model=${activeModel}, status=${response.status}:`, errText.slice(0, 150));
          lastError = new Error(`Model ${activeModel} error (${response.status}): ${errText}`);
          continue; // 次の候補モデルへ
        }

        const result = await response.json();
        const candidate = result.candidates?.[0];
        const textOutput = candidate?.content?.parts?.[0]?.text;

        if (!textOutput) {
          console.warn(`[Gemini API] 空の応答: model=${activeModel}`);
          continue;
        }

        let parsedData;
        try {
          parsedData = JSON.parse(textOutput);
        } catch (e) {
          const cleaned = textOutput.replace(/```json/g, '').replace(/```/g, '').trim();
          parsedData = JSON.parse(cleaned);
        }

        console.log(`✔ [Gemini API] 解析成功！ model=${activeModel}`);

        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            success: true,
            data: parsedData,
            model: activeModel
          })
        };

      } catch (err) {
        console.warn(`[Gemini API 試行失敗] model=${activeModel}:`, err.message);
        lastError = err;
      }
    }

    // 全てのモデルで失敗した場合
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({
        error: "GEMINI_UNAVAILABLE",
        message: `Gemini APIサーバーが一時的に混雑しています。少し待ってから再度お試しください。（詳細: ${lastError?.message || 'Timeout'}）`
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
