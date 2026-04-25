'use client';
import React, { useMemo, useState } from 'react';
import { Camera, Save, Download, Trash2, RotateCcw, FileSpreadsheet, Loader2 } from 'lucide-react';
import './style.css';

const emptyInvoice = {
  date: '',
  vendor: '',
  detail: '',
  amount: '',
  voucherNo: '',
  note: '',
  imageName: ''
};

function formatCurrency(value) {
  const n = Number(String(value || '0').replace(/,/g, ''));
  if (Number.isNaN(n)) return value || '';
  return n.toLocaleString('zh-TW');
}

function buildPettyCashHtml(invoices) {
  const now = new Date();
  const rocYear = now.getFullYear() - 1911;
  const month = now.getMonth() + 1;
  const total = invoices.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
  const rows = invoices.map((inv) => `
    <tr>
      <td>${inv.date || ''}</td>
      <td>${inv.vendor || ''}</td>
      <td>${inv.detail || ''}</td>
      <td style="text-align:right;">${formatCurrency(inv.amount)}</td>
      <td>${inv.voucherNo || ''}</td>
      <td>${inv.note || ''}</td>
    </tr>`).join('');

  return `
  <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:x='urn:schemas-microsoft-com:office:excel' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'><title>零用金支出明細表</title>
      <style>
        body { font-family: "Microsoft JhengHei", Arial, sans-serif; }
        table { border-collapse: collapse; width: 100%; font-size: 12pt; }
        td, th { border: 1px solid #000; padding: 6px; height: 28px; }
        .no-border { border: none; }
        .company { font-size: 14pt; font-weight: bold; }
        .title { font-size: 16pt; font-weight: bold; text-align: center; }
        .header { font-weight: bold; text-align: center; background: #f2f2f2; }
      </style>
    </head>
    <body>
      <table>
        <tr><td colspan="2" class="no-border company">良冠企業股份有限公司</td><td colspan="4" class="no-border"></td></tr>
        <tr><td colspan="2" class="no-border">${rocYear} 年 ${month} 月</td><td colspan="2" class="no-border title">零用金支出明細表</td><td colspan="2" class="no-border">申請人：</td></tr>
        <tr class="header"><td>日期</td><td>廠商</td><td>支出明細</td><td>金額</td><td>憑證編號</td><td>備註</td></tr>
        ${rows}
        <tr><td colspan="3" style="text-align:right;font-weight:bold;">合計</td><td style="text-align:right;font-weight:bold;">${formatCurrency(total)}</td><td colspan="2"></td></tr>
      </table>
    </body>
  </html>`;
}

export default function Home() {
  const [current, setCurrent] = useState(emptyInvoice);
  const [records, setRecords] = useState([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const total = useMemo(() => records.reduce((sum, r) => sum + Number(r.amount || 0), 0), [records]);

  function update(field, value) {
    setCurrent((prev) => ({ ...prev, [field]: value }));
  }

  async function handleFile(file) {
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    setLoading(true);
    setStatus('正在辨識發票，請稍等...');

    try {
      const base64 = await fileToJpegDataUrl(file);
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, fileName: file.name })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '辨識失敗');
      setCurrent({ ...emptyInvoice, ...data, imageName: file.name });
      setStatus('已完成辨識，請確認內容後按「儲存到 Google Sheet」。');
    } catch (err) {
      setStatus(`辨識失敗：${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    if (!current.date && !current.vendor && !current.amount) {
      setStatus('目前沒有可儲存的資料。');
      return;
    }
    setLoading(true);
    setStatus('正在寫入 Google Sheet...');
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '寫入失敗');
      setRecords((prev) => [{ ...current, id: crypto.randomUUID() }, ...prev]);
      setCurrent(emptyInvoice);
      setPreviewUrl('');
      setStatus('已成功寫入 Google Sheet。');
    } catch (err) {
      setStatus(`寫入失敗：${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  function exportXls() {
    if (records.length === 0) return;
    const blob = new Blob([buildPettyCashHtml(records)], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `零用金支出明細表_${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function reset() {
    setCurrent(emptyInvoice);
    setPreviewUrl('');
    setStatus('');
  }

  return (
    <main className="page">
      <section className="hero">
        <div>
          <p className="badge"><FileSpreadsheet size={16}/> 雲端發票掃描工具</p>
          <h1>發票掃描與零用金表格工具</h1>
          <p>手機拍照發票，自動辨識日期、廠商、金額與憑證編號，確認後寫入 Google Sheet。</p>
        </div>
        <div className="stats"><b>{records.length}</b><span>本次已存筆數</span><b>NT$ {formatCurrency(total)}</b><span>本次累計金額</span></div>
      </section>

      <section className="grid">
        <div className="card">
          <h2><Camera size={20}/> 1. 拍照 / 上傳發票</h2>
          <label className="upload">
            <Camera size={36}/>
            <b>用手機相機掃描發票</b>
            <span>點這裡後選擇「拍照」或「照片圖庫」</span>
            <input type="file" accept="image/*" capture="environment" onChange={(e) => handleFile(e.target.files?.[0])}/>
          </label>
          {previewUrl && <img className="preview" src={previewUrl} alt="發票預覽" />}
          {status && <div className="status">{loading && <Loader2 className="spin" size={16}/>} {status}</div>}
        </div>

        <div className="card">
          <h2>2. 確認辨識結果</h2>
          <div className="form">
            <Field label="日期" type="date" value={current.date} onChange={(v) => update('date', v)} />
            <Field label="廠商" value={current.vendor} onChange={(v) => update('vendor', v)} />
            <Field label="支出明細" value={current.detail} onChange={(v) => update('detail', v)} />
            <Field label="金額" inputMode="numeric" value={current.amount} onChange={(v) => update('amount', v)} />
            <Field label="憑證編號" value={current.voucherNo} onChange={(v) => update('voucherNo', v)} />
            <Field label="圖片檔名" value={current.imageName} onChange={(v) => update('imageName', v)} />
          </div>
          <label className="textareaLabel">備註</label>
          <textarea value={current.note} onChange={(e) => update('note', e.target.value)} placeholder="可填用途、專案、補充說明" />
          <div className="actions">
            <button onClick={save} disabled={loading}><Save size={18}/> 儲存到 Google Sheet</button>
            <button className="secondary" onClick={reset}><RotateCcw size={18}/> 清空</button>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="listHead"><h2>3. 本次掃描紀錄</h2><button onClick={exportXls} disabled={records.length === 0}><Download size={18}/> 匯出零用金表格</button></div>
        {records.length === 0 ? <p className="empty">尚未儲存任何資料。</p> : records.map((r) => (
          <div className="record" key={r.id}>
            <div><b>{r.date}</b><span>{r.vendor}</span></div>
            <div>{r.detail}</div>
            <div>{r.voucherNo}</div>
            <div>NT$ {formatCurrency(r.amount)}</div>
            <button className="icon" onClick={() => setRecords((prev) => prev.filter((x) => x.id !== r.id))}><Trash2 size={16}/></button>
          </div>
        ))}
      </section>
    </main>
  );
}

function Field({ label, value, onChange, type = 'text', inputMode }) {
  return <label><span>{label}</span><input type={type} inputMode={inputMode} value={value || ''} onChange={(e) => onChange(e.target.value)} /></label>;
}

function fileToJpegDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 1600;
          let width = img.width;
          let height = img.height;
          if (width > height && width > maxSide) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else if (height >= width && height > maxSide) {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        } catch (error) {
          resolve(originalDataUrl);
        }
      };
      img.onerror = () => resolve(originalDataUrl);
      img.src = originalDataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
