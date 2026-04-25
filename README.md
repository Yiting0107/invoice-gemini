# 發票掃描與零用金表格工具｜Gemini 版

這是一個可部署到 Vercel 的手機網頁工具：
1. 手機拍照/上傳發票
2. Gemini API 自動辨識日期、廠商、金額、憑證編號
3. 確認後寫入 Google Sheet（透過 SheetDB）
4. 本次掃描紀錄可匯出零用金表格 xls

## 必要環境變數

在 Vercel Project Settings → Environment Variables 新增：

- GEMINI_API_KEY：你的 Gemini API Key
- GEMINI_MODEL：建議先填 gemini-2.5-flash
- SHEETDB_API_URL：https://sheetdb.io/api/v1/416uuojmdsvnx

## Google Sheet 欄位

第一列請完全一致：
日期｜廠商｜支出明細｜金額｜憑證編號｜備註｜圖片連結

## 部署方式

1. 把 app/、package.json、README.md 上傳到 GitHub
2. 到 Vercel 選 Import Project
3. 設定上方三個 Environment Variables
4. Deploy
5. 用手機打開 Vercel 給你的網址即可拍照使用
