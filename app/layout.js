export const metadata = {
  title: '發票掃描與零用金工具',
  description: '手機掃描發票，自動辨識並寫入 Google Sheet'
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
