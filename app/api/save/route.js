export async function POST(req) {
  try {
    if (!process.env.SHEETDB_API_URL) {
      return Response.json({ error: '尚未設定 SHEETDB_API_URL' }, { status: 500 });
    }
    const current = await req.json();
    const response = await fetch(process.env.SHEETDB_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [{
          日期: current.date || '',
          廠商: current.vendor || '',
          支出明細: current.detail || '',
          金額: current.amount || '',
          憑證編號: current.voucherNo || '',
          備註: current.note || '',
          圖片連結: current.imageName || ''
        }]
      })
    });
    if (!response.ok) throw new Error(`SheetDB 寫入失敗：${response.status}`);
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message || '寫入 Google Sheet 失敗' }, { status: 500 });
  }
}
