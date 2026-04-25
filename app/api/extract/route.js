export const runtime = 'nodejs';

function safeJsonFromText(text) {
  if (!text) return {};
  const cleaned = String(text)
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
  }
  return {};
}

function normalizeDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const iso = raw.match(/(20\d{2})[-/.年]\s*(\d{1,2})[-/.月]\s*(\d{1,2})/);
  if (iso) {
    const [, y, m, d] = iso;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const roc = raw.match(/(\d{2,3})\s*年\s*(\d{1,2})\s*[-月]\s*(\d{1,2})/);
  if (roc) {
    const [, y, m, d] = roc;
    return `${Number(y) + 1911}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  return raw;
}

export async function POST(req) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: '尚未設定 GEMINI_API_KEY' }, { status: 500 });
    }

    const { imageBase64, fileName } = await req.json();
    if (!imageBase64) {
      return Response.json({ error: '沒有收到發票圖片' }, { status: 400 });
    }

    const imageString = String(imageBase64);
    const mimeMatch = imageString.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
    const mimeType = mimeMatch?.[1] || 'image/jpeg';
    const base64Data = imageString.replace(/^data:.*?;base64,/, '');

    const prompt = `你是台灣發票與收據辨識助手。請從圖片中擷取零用金報帳需要的資料。
請只回傳 JSON，不要加任何說明、Markdown 或程式碼區塊。

請依照以下欄位回傳：
{
  "date": "消費日期，格式 YYYY-MM-DD。若看到民國年，例如 115年03-04月 或 115/03/04，請轉成西元 2026-03-04。若只有年月請用發票下方交易時間判斷。看不到請空白",
  "vendor": "廠商或店家名稱，例如 MOS BURGER、全聯福利中心",
  "detail": "支出明細，用一句中文簡短描述，例如 餐費、文具、停車費、材料費；不確定填 待確認",
  "amount": "總金額或總計，只要數字，不要貨幣符號",
  "voucherNo": "發票號碼或收據編號，例如 YY16338345",
  "note": "需要提醒使用者確認的事項，沒有就空白"
}

台灣電子發票常見提示：
- 發票號碼通常是 2 個英文字母 + 8 個數字。
- 金額可能標示為 總計、總金額、應收、合計。
- 店家可能在發票最上方或銷售明細表中。
- 若有買方統編，不要放在憑證編號。`;

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      const message = result?.error?.message || 'Gemini 辨識失敗';
      return Response.json({ error: message }, { status: response.status });
    }

    const text = result?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n') || '{}';
    const data = safeJsonFromText(text);

    return Response.json({
      date: normalizeDate(data.date),
      vendor: String(data.vendor || '').trim(),
      detail: String(data.detail || '待確認').trim(),
      amount: String(data.amount || '').replace(/[^0-9]/g, ''),
      voucherNo: String(data.voucherNo || '').replace(/\s/g, '').trim(),
      note: String(data.note || '').trim(),
      imageName: fileName || '',
    });
  } catch (error) {
    return Response.json({ error: error.message || '發票辨識失敗' }, { status: 500 });
  }
}
