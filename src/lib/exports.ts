import * as XLSX from 'xlsx';
import { csvEscape, downloadBlob, formatDate, formatINR } from './utils';
import type { BusinessProfile, HardwareHubData, QuoteOrder } from '@/types/models';

export function exportToCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(
  filename: string,
  sheets: Array<{
    name: string;
    headers: string[];
    rows: Array<Array<string | number | boolean | null | undefined>>;
  }>
): void {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const aoa = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Auto-size columns reasonably
    ws['!cols'] = sheet.headers.map((h, i) => {
      const maxLen = Math.max(
        h.length,
        ...sheet.rows.slice(0, 50).map((r) => String(r[i] ?? '').length)
      );
      return { wch: Math.min(42, Math.max(12, maxLen + 3)) };
    });
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportBackupJSON(data: HardwareHubData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `leo-hardwarehub-backup-${stamp}.json`);
}

export function parseCSVText(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseLine(lines[0]);
  const rows = lines.slice(1).map(parseLine);
  return { headers, rows };
}

export function printDocumentHTML(title: string, bodyHtml: string, business: BusinessProfile): void {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    window.print();
    return;
  }
  const logoSrc = `${window.location.origin}/logo.png`;
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title} — ${business.productName}</title>
  <style>
    body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #1a1f24; margin: 28px; font-size: 12px; line-height: 1.45; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #d9581a; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { height: 42px; width: auto; object-fit: contain; }
    h1 { margin: 0; font-size: 20px; }
    h2 { margin: 0 0 6px; font-size: 15px; }
    .muted { color: #5b6573; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    th { text-align: left; background: #f3efe9; padding: 8px; border-bottom: 1px solid #d4cdc2; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; }
    td { padding: 8px; border-bottom: 1px solid #e6e1d8; }
    .right { text-align: right; }
    .totals { width: 280px; margin-left: auto; }
    .totals td { border: none; padding: 4px 8px; }
    .totals tr.grand td { border-top: 2px solid #1a1f24; font-weight: 700; font-size: 14px; padding-top: 8px; }
    .footer { margin-top: 32px; padding-top: 10px; border-top: 1px solid #e2dcd3; font-size: 10px; color: #6c7684; text-align: center; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #fcece3; color: #a13a0a; font-weight: 600; font-size: 10px; text-transform: uppercase; }
    @media print { .no-print { display: none; } body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div class="brand">
      <img src="${logoSrc}" onerror="this.onerror=null;this.src='https://www.legendaryone.in/logo.png'" alt="${business.companyName}" />
      <div>
        <h1>${business.productName}</h1>
        <div class="muted">${business.companyName} · ${business.tagline}</div>
        <div class="muted">${business.address}</div>
        <div class="muted">GSTIN (Demo): ${business.gstin} · ${business.phone}</div>
      </div>
    </div>
    <div class="right">
      <span class="badge">DEMO DOCUMENT</span>
      <div class="muted" style="margin-top:6px;">Printed: ${new Date().toLocaleString('en-IN')}</div>
    </div>
  </div>
  ${bodyHtml}
  <div class="footer">${business.invoiceFooter} · Powered by ${business.companyName} (${business.website})</div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`);
  win.document.close();
}

export function printQuoteOrInvoice(order: QuoteOrder, business: BusinessProfile): void {
  const rows = order.lineItems
    .map(
      (li, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${li.productName}</strong><br/><span class="muted">${li.sku} · ${li.sizeSpec}</span></td>
        <td>${li.unit}${li.conversionFactor !== 1 ? ` (×${li.conversionFactor})` : ''}</td>
        <td class="right">${li.qty}</td>
        <td class="right">${formatINR(li.rate, { decimals: 2 })}</td>
        <td class="right">${li.taxPercent}%</td>
        <td class="right">${formatINR(li.lineTotal, { decimals: 2 })}</td>
      </tr>`
    )
    .join('');

  const body = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px;">
      <div>
        <div class="muted">${order.kind === 'quote' ? 'QUOTATION FOR' : 'BILL TO'}</div>
        <h2 style="margin-top:2px;">${order.customerName}</h2>
        ${order.projectSite ? `<div class="muted">Site: ${order.projectSite}</div>` : ''}
        ${order.customerPhone ? `<div class="muted">Phone: ${order.customerPhone}</div>` : ''}
      </div>
      <div class="right">
        <div class="muted">${order.kind === 'quote' ? 'QUOTATION NO.' : 'INVOICE NO.'}</div>
        <h2 style="margin-top:2px;">${order.refId}</h2>
        <div class="muted">Date: ${formatDate(order.issueDate)}</div>
        <div class="muted">Status: <strong>${order.status.replace(/_/g, ' ').toUpperCase()}</strong></div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th><th>Item & Spec</th><th>Unit</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <table class="totals">
      <tr><td>Subtotal</td><td class="right">${formatINR(order.subtotal, { decimals: 2 })}</td></tr>
      <tr><td>Discount</td><td class="right">-${formatINR(order.discount, { decimals: 2 })}</td></tr>
      <tr><td>Delivery Fee</td><td class="right">${formatINR(order.deliveryFee, { decimals: 2 })}</td></tr>
      <tr><td>Tax (GST)</td><td class="right">${formatINR(order.taxTotal, { decimals: 2 })}</td></tr>
      <tr class="grand"><td>Grand Total</td><td class="right">${formatINR(order.grandTotal, { decimals: 2 })}</td></tr>
      ${
        order.kind === 'invoice'
          ? `<tr><td>Paid</td><td class="right">${formatINR(order.paidAmount, { decimals: 2 })}</td></tr>
             <tr><td><strong>Outstanding</strong></td><td class="right"><strong>${formatINR(Math.max(0, order.grandTotal - order.paidAmount), { decimals: 2 })}</strong></td></tr>`
          : ''
      }
    </table>
    ${order.notes ? `<div class="muted" style="margin-top:16px;"><strong>Notes:</strong> ${order.notes}</div>` : ''}
  `;

  printDocumentHTML(`${order.refId} ${order.kind === 'quote' ? 'Quotation' : 'Invoice'}`, body, business);
}
