import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import type { DispatchBillingFormData } from '../types/invoiceDc.types';
import type { TaxIssueSettings } from '../../generalSettings/types/generalSettings.types';
import { fmtIsoDateDisplay } from '../services/invoiceDc.service';

const fmtIn = (n: number, decimals = 2): string =>
  (Number(n) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const integerToWordsIndian = (num: number): string => {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = [
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
    'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const two = (v: number): string => {
    if (v === 0) return '';
    if (v < 10) return ones[v];
    if (v < 20) return teens[v - 10];
    return `${tens[Math.floor(v / 10)]}${v % 10 ? ' ' + ones[v % 10] : ''}`.trim();
  };

  const three = (v: number): string => {
    const h = Math.floor(v / 100);
    const r = v % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && r ? ' ' : ''}${two(r)}`.trim();
  };

  let rem = n;
  const parts: string[] = [];
  if (rem >= 10000000) {
    parts.push(`${integerToWordsIndian(Math.floor(rem / 10000000))} Crore`);
    rem %= 10000000;
  }
  if (rem >= 100000) {
    parts.push(`${two(Math.floor(rem / 100000))} Lakh`);
    rem %= 100000;
  }
  if (rem >= 1000) {
    parts.push(`${two(Math.floor(rem / 1000))} Thousand`);
    rem %= 1000;
  }
  if (rem > 0) parts.push(three(rem));
  return parts.join(' ').trim();
};

const amountToInrWords = (amount: number): string => {
  const abs = Math.abs(Number(amount) || 0);
  const rupees = Math.floor(abs);
  const paise = Math.round((abs - rupees) * 100);
  const rupeeWords = integerToWordsIndian(rupees);
  if (paise > 0) {
    return `INR ${rupeeWords} and ${integerToWordsIndian(paise)} Paise Only`;
  }
  return `INR ${rupeeWords} Only`;
};

const buildQrDataUrl = async (payload: string): Promise<string | null> => {
  try {
    return await QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
    });
  } catch {
    return null;
  }
};

const drawCellText = (
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  boldValue = true
) => {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.text(label, x + 4, y + 10);
  if (value) {
    doc.setFont('helvetica', boldValue ? 'bold' : 'normal');
    doc.setFontSize(8);
    const lines = doc.splitTextToSize(value, maxWidth - 8);
    doc.text(lines.slice(0, 2), x + 4, y + 20);
  }
};

const drawPartyBlock = (
  doc: jsPDF,
  title: string,
  name: string,
  address: string,
  gstin: string,
  stateName: string,
  stateCode: string,
  x: number,
  y: number,
  maxW: number,
  showGstin = true
) => {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.text(title, x + 4, y + 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  const nameLines = doc.splitTextToSize(name || '—', maxW - 8);
  doc.text(nameLines[0] || '—', x + 4, y + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const addrLines = doc.splitTextToSize(address || '—', maxW - 8).slice(0, 3);
  let cy = y + 30;
  addrLines.forEach((line: string) => {
    doc.text(line, x + 4, cy);
    cy += 8.5;
  });

  if (showGstin && gstin) {
    doc.text(`GSTIN/UIN        : ${gstin}`, x + 4, cy + 1);
    cy += 9;
  }
  doc.text(`State Name       : ${stateName || '—'}, Code : ${stateCode || '—'}`, x + 4, cy + 1);
};

interface TallyInvoiceOptions {
  kind: 'DC' | 'NORMAL_INVOICE' | 'EINVOICE';
  copyLabel: string;
  qrDataUrl?: string | null;
}

const renderTallyStylePage = (
  doc: jsPDF,
  b: DispatchBillingFormData,
  tax: TaxIssueSettings,
  opts: TallyInvoiceOptions
) => {
  const pageW = doc.internal.pageSize.getWidth(); // 595.28 A4 Portrait
  const left = 28;
  const right = pageW - 28;
  const totalW = right - left; // ~539.28

  const isDC = opts.kind === 'DC';
  const isEInv = opts.kind === 'EINVOICE';

  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.6);
  doc.setTextColor(0, 0, 0);

  // ── Page Header ────────────────────────────────────────────────────────────
  let cursorY = 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(isDC ? 'DELIVERY NOTE' : 'Tax Invoice', pageW / 2, cursorY, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.text(opts.copyLabel, right - 110, cursorY);

  if (isEInv) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('e-Invoice', right - 44, cursorY);
  }

  cursorY += 10;

  // ── e-Invoice IRN + Ack + QR Block ─────────────────────────────────────────
  if (isEInv) {
    const irnText = b.irn || 'PENDING — GENERATE VIA GST PORTAL API';
    const ackNoText = b.ackNo || '—';
    const ackDtText = b.ackDate ? fmtIsoDateDisplay(b.ackDate) : fmtIsoDateDisplay(b.invoiceDate);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('IRN', left + 2, cursorY + 12);
    doc.text(':', left + 52, cursorY + 12);
    doc.setFont('helvetica', 'bold');
    const irnLines = doc.splitTextToSize(irnText, 240);
    doc.text(irnLines.slice(0, 2), left + 60, cursorY + 12);

    doc.setFont('helvetica', 'normal');
    doc.text('Ack No.', left + 2, cursorY + 34);
    doc.text(':', left + 52, cursorY + 34);
    doc.setFont('helvetica', 'bold');
    doc.text(ackNoText, left + 60, cursorY + 34);

    doc.setFont('helvetica', 'normal');
    doc.text('Ack Date', left + 2, cursorY + 46);
    doc.text(':', left + 52, cursorY + 46);
    doc.setFont('helvetica', 'bold');
    doc.text(ackDtText, left + 60, cursorY + 46);

    if (opts.qrDataUrl) {
      doc.addImage(opts.qrDataUrl, 'PNG', right - 84, cursorY - 4, 80, 80);
    } else {
      doc.rect(right - 84, cursorY - 4, 80, 80);
      doc.setFontSize(6.5);
      doc.text('QR CODE', right - 44, cursorY + 38, { align: 'center' });
    }
    cursorY += 82;
  }

  // ── Upper Outer Box (Seller / Consignee / Buyer + Right Metadata Grid) ──────
  const boxTop = cursorY;
  const splitX = left + 258;
  const midRightX = splitX + Math.round((right - splitX) / 2);

  // Left: 3 stacked compartments (Seller 76pt, Consignee 76pt, Buyer 76pt = 228pt)
  const sellerH = 74;
  const consigneeH = 76;
  const buyerH = 76;
  const upperH = sellerH + consigneeH + buyerH; // 226pt

  doc.rect(left, boxTop, totalW, upperH);
  doc.line(splitX, boxTop, splitX, boxTop + upperH);

  // Seller
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(tax.companyName || 'ZION METALS', left + 4, boxTop + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const sellerAddr = [tax.addressLine1, tax.addressLine2, tax.pinCode].filter(Boolean).join(', ');
  const sellerLines = doc.splitTextToSize(sellerAddr, splitX - left - 10).slice(0, 2);
  let sy = boxTop + 20;
  sellerLines.forEach((l: string) => {
    doc.text(l, left + 4, sy);
    sy += 8.5;
  });
  doc.text(`GSTIN/UIN: ${tax.gstin || '—'}`, left + 4, boxTop + 44);
  doc.text(
    `State Name : ${tax.cityState || 'Tamil Nadu'}, Code : ${tax.gstStateCode || '33'}`,
    left + 4,
    boxTop + 54
  );
  doc.text(`E-Mail : ${tax.billingEmail || '—'}`, left + 4, boxTop + 64);

  // Consignee
  const cTop = boxTop + sellerH;
  doc.line(left, cTop, splitX, cTop);
  drawPartyBlock(
    doc,
    'Consignee (Ship to)',
    b.consignee.name,
    b.consignee.address,
    b.consignee.gstin,
    b.consignee.stateName,
    b.consignee.stateCode,
    left,
    cTop,
    splitX - left,
    !isDC || Boolean(b.consignee.gstin)
  );

  // Buyer
  const bTop = cTop + consigneeH;
  doc.line(left, bTop, splitX, bTop);
  drawPartyBlock(
    doc,
    'Buyer (Bill to)',
    b.buyer.name,
    b.buyer.address,
    b.buyer.gstin,
    b.buyer.stateName,
    b.buyer.stateCode,
    left,
    bTop,
    splitX - left,
    !isDC || Boolean(b.buyer.gstin)
  );

  // Right Grid: 6 rows above Terms of Delivery
  const rowH = 25;
  const colW = midRightX - splitX;
  for (let r = 1; r <= 6; r++) {
    doc.line(splitX, boxTop + r * rowH, right, boxTop + r * rowH);
  }
  doc.line(midRightX, boxTop, midRightX, boxTop + 6 * rowH);

  // Row 1
  if (isEInv) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.text('Invoice No.', splitX + 4, boxTop + 9);
    doc.text('e-Way Bill No.', splitX + 76, boxTop + 9);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.text(b.invoiceNo || '—', splitX + 4, boxTop + 19);
    doc.text(b.ewbNo || '—', splitX + 76, boxTop + 19);
    drawCellText(doc, 'Dated', fmtIsoDateDisplay(b.invoiceDate), midRightX, boxTop, colW);
  } else if (isDC) {
    drawCellText(doc, 'Delivery Note No.', b.dcNo || '—', splitX, boxTop, colW);
    drawCellText(doc, 'Dated', fmtIsoDateDisplay(b.dcDate), midRightX, boxTop, colW);
  } else {
    drawCellText(doc, 'Invoice No.', b.invoiceNo || '—', splitX, boxTop, colW);
    drawCellText(doc, 'Dated', fmtIsoDateDisplay(b.invoiceDate), midRightX, boxTop, colW);
  }

  // Row 2
  drawCellText(doc, isDC ? '' : 'Delivery Note', isDC ? '' : (b.dcNo || ''), splitX, boxTop + rowH, colW);
  drawCellText(doc, 'Mode/Terms of Payment', b.modeOfPayment || '', midRightX, boxTop + rowH, colW);

  // Row 3
  drawCellText(doc, 'Reference No. & Date.', b.referenceNoDate || '', splitX, boxTop + rowH * 2, colW);
  drawCellText(doc, 'Other References', b.otherReferences || '', midRightX, boxTop + rowH * 2, colW);

  // Row 4
  drawCellText(doc, "Buyer's Order No.", b.buyersOrderNo || '', splitX, boxTop + rowH * 3, colW);
  drawCellText(
    doc,
    'Dated',
    b.buyersOrderDate ? fmtIsoDateDisplay(b.buyersOrderDate) : '',
    midRightX,
    boxTop + rowH * 3,
    colW
  );

  // Row 5
  drawCellText(doc, 'Dispatch Doc No.', b.dispatchDocNo || b.dispatchNumber, splitX, boxTop + rowH * 4, colW);
  drawCellText(
    doc,
    isDC ? '' : 'Delivery Note Date',
    isDC ? '' : fmtIsoDateDisplay(b.deliveryNoteDate || b.dcDate),
    midRightX,
    boxTop + rowH * 4,
    colW
  );

  // Row 6
  drawCellText(doc, 'Dispatched through', b.dispatchedThrough || 'BY ROAD', splitX, boxTop + rowH * 5, colW);
  drawCellText(doc, 'Destination', b.destination || '', midRightX, boxTop + rowH * 5, colW);

  // Row 7 (LR-RR No + Vehicle No) OR Terms of Delivery below
  const row7Y = boxTop + rowH * 6;
  doc.line(splitX, row7Y + rowH, right, row7Y + rowH);
  doc.line(midRightX, row7Y, midRightX, row7Y + rowH);
  drawCellText(doc, 'Bill of Lading/LR-RR No.', b.billOfLadingNo || '', splitX, row7Y, colW);
  drawCellText(doc, 'Motor Vehicle No.', b.vehicleNumber || '', midRightX, row7Y, colW);

  const termsY = row7Y + rowH;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('Terms of Delivery', splitX + 4, termsY + 9);
  if (isDC && b.dcTerms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    const termLines = doc.splitTextToSize(b.dcTerms.toUpperCase(), right - splitX - 10).slice(0, 4);
    doc.text(termLines, splitX + 4, termsY + 19);
  }

  // ── Item Table ─────────────────────────────────────────────────────────────
  const itemTop = boxTop + upperH;
  const itemHeaderH = 22;
  const itemBodyH = 148;
  const itemTotalH = 18;
  const itemBoxH = itemHeaderH + itemBodyH + itemTotalH;

  // Column x boundaries inside left..right (totalW = 539.28)
  const cSl = left + 22;
  const cDesc = left + 258;
  const cHsn = left + 314;
  const cQty = left + 382;
  const cRate = left + 436;
  const cPer = left + 462;

  doc.rect(left, itemTop, totalW, itemBoxH);
  doc.line(left, itemTop + itemHeaderH, right, itemTop + itemHeaderH);
  doc.line(left, itemTop + itemHeaderH + itemBodyH, right, itemTop + itemHeaderH + itemBodyH);

  [cSl, cDesc, cHsn, cQty, cRate, cPer].forEach((cx) => {
    doc.line(cx, itemTop, cx, itemTop + itemBoxH);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('Sl', left + 11, itemTop + 9, { align: 'center' });
  doc.text('No.', left + 11, itemTop + 18, { align: 'center' });
  doc.text('Description of Goods', (cSl + cDesc) / 2, itemTop + 13, { align: 'center' });
  doc.text('HSN/SAC', (cDesc + cHsn) / 2, itemTop + 13, { align: 'center' });
  doc.text('Quantity', (cHsn + cQty) / 2, itemTop + 13, { align: 'center' });
  doc.text('Rate', (cQty + cRate) / 2, itemTop + 13, { align: 'center' });
  doc.text('per', (cRate + cPer) / 2, itemTop + 13, { align: 'center' });
  doc.text('Amount', (cPer + right) / 2, itemTop + 13, { align: 'center' });

  // Item Rows (supports multi-line Raw Material sales or single Dispatch row)
  const pdfRows =
    b.lineItems && b.lineItems.length > 0
      ? b.lineItems
      : [
          {
            description: b.description || b.alloyType,
            hsnSac: b.hsnSac || '—',
            quantity: b.quantityKg,
            rate: b.ratePerKg,
            unit: b.unit || 'KGS',
            amount: b.taxableValue,
          },
        ];

  const showPrice = !isDC || b.dcShowRate;
  let iy = itemTop + itemHeaderH + 14;
  pdfRows.slice(0, 6).forEach((row, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(String(idx + 1), left + 11, iy, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    const descLines = doc.splitTextToSize(row.description, cDesc - cSl - 10).slice(0, 2);
    doc.text(descLines, cSl + 4, iy);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(row.hsnSac || '—', (cDesc + cHsn) / 2, iy, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.text(`${fmtIn(row.quantity, 3)} ${row.unit || 'KGS'}`, cQty - 4, iy, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text(showPrice ? fmtIn(row.rate, 2) : '—', cRate - 4, iy, { align: 'right' });
    doc.text(row.unit || 'KGS', (cRate + cPer) / 2, iy, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(showPrice ? fmtIn(row.amount, 2) : '—', right - 5, iy, { align: 'right' });

    iy += descLines.length > 1 ? 22 : 16;
  });

  // Tax Lines inside item body for Invoices
  if (!isDC) {
    let ty = Math.max(iy + 6, itemTop + itemHeaderH + 40);
    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(8);
    if (b.isInterstate) {
      doc.text('IGST', cDesc - 8, ty, { align: 'right' });
      doc.setFont('helvetica', 'italic');
      doc.text(String(b.igstRate), cRate - 4, ty, { align: 'right' });
      doc.text('%', (cRate + cPer) / 2, ty, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(fmtIn(b.igstAmount, 2), right - 5, ty, { align: 'right' });
      ty += 12;
    } else {
      doc.text('CGST', cDesc - 8, ty, { align: 'right' });
      doc.setFont('helvetica', 'italic');
      doc.text(String(b.cgstRate), cRate - 4, ty, { align: 'right' });
      doc.text('%', (cRate + cPer) / 2, ty, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(fmtIn(b.cgstAmount, 2), right - 5, ty, { align: 'right' });
      ty += 12;

      doc.setFont('helvetica', 'bolditalic');
      doc.text('SGST', cDesc - 8, ty, { align: 'right' });
      doc.setFont('helvetica', 'italic');
      doc.text(String(b.sgstRate), cRate - 4, ty, { align: 'right' });
      doc.text('%', (cRate + cPer) / 2, ty, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(fmtIn(b.sgstAmount, 2), right - 5, ty, { align: 'right' });
      ty += 12;
    }

    if (b.roundOff !== 0) {
      doc.setFont('helvetica', 'normal');
      doc.text('Less :', cSl + 4, ty);
      doc.setFont('helvetica', 'bolditalic');
      doc.text('ROUND OFF', cDesc - 8, ty, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      const rStr = b.roundOff < 0 ? `(-)${Math.abs(b.roundOff).toFixed(2)}` : fmtIn(b.roundOff, 2);
      doc.text(rStr, right - 5, ty, { align: 'right' });
    }
  }

  // Total Row
  const totRowY = itemTop + itemHeaderH + itemBodyH + 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Total', cDesc - 6, totRowY, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(`${fmtIn(b.quantityKg, 3)} ${b.unit || 'KGS'}`, cQty - 4, totRowY, { align: 'right' });
  const grandTotalShown = isDC ? (b.dcShowRate ? b.taxableValue : 0) : b.totalAmount;
  doc.setFontSize(9);
  doc.text(showPrice ? `Rs. ${fmtIn(grandTotalShown, 2)}` : '—', right - 5, totRowY, { align: 'right' });

  // ── Amount Chargeable (in words) ───────────────────────────────────────────
  const wordsBoxY = itemTop + itemBoxH;
  const wordsBoxH = 26;
  doc.rect(left, wordsBoxY, totalW, wordsBoxH);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.text('Amount Chargeable (in words)', left + 4, wordsBoxY + 9);
  doc.setFont('helvetica', 'italic');
  doc.text('E. & O.E', right - 4, wordsBoxY + 9, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(
    showPrice ? amountToInrWords(grandTotalShown) : 'NIL',
    left + 4,
    wordsBoxY + 21
  );

  // ── HSN/SAC Summary Table ──────────────────────────────────────────────────
  const hsnBoxY = wordsBoxY + wordsBoxH;
  const hsnHeaderH = 22;
  const hsnRowH = 14;
  const hsnTotH = 14;
  const hsnBoxH = hsnHeaderH + hsnRowH + hsnTotH;
  doc.rect(left, hsnBoxY, totalW, hsnBoxH);
  doc.line(left, hsnBoxY + hsnHeaderH, right, hsnBoxY + hsnHeaderH);
  doc.line(left, hsnBoxY + hsnHeaderH + hsnRowH, right, hsnBoxY + hsnHeaderH + hsnRowH);

  if (isDC) {
    const xTaxVal = right - 95;
    doc.line(xTaxVal, hsnBoxY, xTaxVal, hsnBoxY + hsnBoxH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text('HSN/SAC', (left + xTaxVal) / 2, hsnBoxY + 13, { align: 'center' });
    doc.text('Taxable', (xTaxVal + right) / 2, hsnBoxY + 9, { align: 'center' });
    doc.text('Value', (xTaxVal + right) / 2, hsnBoxY + 18, { align: 'center' });

    doc.setFontSize(7.8);
    doc.text(b.hsnSac || '—', left + 4, hsnBoxY + hsnHeaderH + 10);
    doc.text(showPrice ? fmtIn(b.taxableValue, 2) : '—', right - 5, hsnBoxY + hsnHeaderH + 10, {
      align: 'right',
    });

    doc.setFont('helvetica', 'bold');
    doc.text('Total', xTaxVal - 6, hsnBoxY + hsnHeaderH + hsnRowH + 10, { align: 'right' });
    doc.text(
      showPrice ? fmtIn(b.taxableValue, 2) : '—',
      right - 5,
      hsnBoxY + hsnHeaderH + hsnRowH + 10,
      { align: 'right' }
    );
  } else if (b.isInterstate) {
    const xTaxVal = left + 258;
    const xIgst = left + 332;
    const xIgstAmt = left + 422;
    const xTotTax = right - 74;

    doc.line(xTaxVal, hsnBoxY, xTaxVal, hsnBoxY + hsnBoxH);
    doc.line(xIgst, hsnBoxY, xIgst, hsnBoxY + hsnBoxH);
    doc.line(xTotTax, hsnBoxY, xTotTax, hsnBoxY + hsnBoxH);
    doc.line(xIgst, hsnBoxY + 11, xTotTax, hsnBoxY + 11);
    doc.line(xIgstAmt, hsnBoxY + 11, xIgstAmt, hsnBoxY + hsnBoxH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text('HSN/SAC', (left + xTaxVal) / 2, hsnBoxY + 13, { align: 'center' });
    doc.text('Taxable', (xTaxVal + xIgst) / 2, hsnBoxY + 9, { align: 'center' });
    doc.text('Value', (xTaxVal + xIgst) / 2, hsnBoxY + 18, { align: 'center' });
    doc.text('IGST', (xIgst + xTotTax) / 2, hsnBoxY + 8, { align: 'center' });
    doc.text('Rate', (xIgst + xIgstAmt) / 2, hsnBoxY + 19, { align: 'center' });
    doc.text('Amount', (xIgstAmt + xTotTax) / 2, hsnBoxY + 19, { align: 'center' });
    doc.text('Total', (xTotTax + right) / 2, hsnBoxY + 9, { align: 'center' });
    doc.text('Tax Amount', (xTotTax + right) / 2, hsnBoxY + 18, { align: 'center' });

    doc.setFontSize(7.6);
    const ry = hsnBoxY + hsnHeaderH + 10;
    doc.text(b.hsnSac || '—', left + 4, ry);
    doc.text(fmtIn(b.taxableValue, 2), xIgst - 4, ry, { align: 'right' });
    doc.text(`${b.igstRate}%`, xIgstAmt - 4, ry, { align: 'right' });
    doc.text(fmtIn(b.igstAmount, 2), xTotTax - 4, ry, { align: 'right' });
    doc.text(fmtIn(b.igstAmount, 2), right - 4, ry, { align: 'right' });

    const ty = hsnBoxY + hsnHeaderH + hsnRowH + 10;
    doc.setFont('helvetica', 'bold');
    doc.text('Total', xTaxVal - 6, ty, { align: 'right' });
    doc.text(fmtIn(b.taxableValue, 2), xIgst - 4, ty, { align: 'right' });
    doc.text(fmtIn(b.igstAmount, 2), xTotTax - 4, ty, { align: 'right' });
    doc.text(fmtIn(b.igstAmount, 2), right - 4, ty, { align: 'right' });
  } else {
    // Intra-state CGST + SGST
    const xTaxVal = left + 210;
    const xCgst = left + 282;
    const xCgstAmt = left + 332;
    const xSgst = left + 388;
    const xSgstAmt = left + 434;
    const xTotTax = right - 58;

    [xTaxVal, xCgst, xSgst, xTotTax].forEach((cx) => doc.line(cx, hsnBoxY, cx, hsnBoxY + hsnBoxH));
    doc.line(xCgst, hsnBoxY + 11, xTotTax, hsnBoxY + 11);
    doc.line(xCgstAmt, hsnBoxY + 11, xCgstAmt, hsnBoxY + hsnBoxH);
    doc.line(xSgstAmt, hsnBoxY + 11, xSgstAmt, hsnBoxY + hsnBoxH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.text('HSN/SAC', (left + xTaxVal) / 2, hsnBoxY + 13, { align: 'center' });
    doc.text('Taxable Value', (xTaxVal + xCgst) / 2, hsnBoxY + 13, { align: 'center' });
    doc.text('CGST', (xCgst + xSgst) / 2, hsnBoxY + 8, { align: 'center' });
    doc.text('Rate', (xCgst + xCgstAmt) / 2, hsnBoxY + 19, { align: 'center' });
    doc.text('Amount', (xCgstAmt + xSgst) / 2, hsnBoxY + 19, { align: 'center' });
    doc.text('SGST', (xSgst + xTotTax) / 2, hsnBoxY + 8, { align: 'center' });
    doc.text('Rate', (xSgst + xSgstAmt) / 2, hsnBoxY + 19, { align: 'center' });
    doc.text('Amount', (xSgstAmt + xTotTax) / 2, hsnBoxY + 19, { align: 'center' });
    doc.text('Total Tax', (xTotTax + right) / 2, hsnBoxY + 13, { align: 'center' });

    const ry = hsnBoxY + hsnHeaderH + 10;
    const totTax = b.cgstAmount + b.sgstAmount;
    doc.setFontSize(7.4);
    doc.text(b.hsnSac || '—', left + 4, ry);
    doc.text(fmtIn(b.taxableValue, 2), xCgst - 3, ry, { align: 'right' });
    doc.text(`${b.cgstRate}%`, xCgstAmt - 3, ry, { align: 'right' });
    doc.text(fmtIn(b.cgstAmount, 2), xSgst - 3, ry, { align: 'right' });
    doc.text(`${b.sgstRate}%`, xSgstAmt - 3, ry, { align: 'right' });
    doc.text(fmtIn(b.sgstAmount, 2), xTotTax - 3, ry, { align: 'right' });
    doc.text(fmtIn(totTax, 2), right - 3, ry, { align: 'right' });

    const ty = hsnBoxY + hsnHeaderH + hsnRowH + 10;
    doc.setFont('helvetica', 'bold');
    doc.text('Total', xTaxVal - 5, ty, { align: 'right' });
    doc.text(fmtIn(b.taxableValue, 2), xCgst - 3, ty, { align: 'right' });
    doc.text(fmtIn(b.cgstAmount, 2), xSgst - 3, ty, { align: 'right' });
    doc.text(fmtIn(b.sgstAmount, 2), xTotTax - 3, ty, { align: 'right' });
    doc.text(fmtIn(totTax, 2), right - 3, ty, { align: 'right' });
  }

  // ── Footer Declaration, PAN & Signature Box ────────────────────────────────
  const footY = hsnBoxY + hsnBoxH;
  const footH = isDC ? 82 : 94;
  doc.rect(left, footY, totalW, footH);

  const totalTaxAmt = b.isInterstate ? b.igstAmount : b.cgstAmount + b.sgstAmount;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('Tax Amount (in words)  :', left + 4, footY + 12);
  doc.setFont('helvetica', 'bold');
  doc.text(
    isDC && b.dcTaxNil ? 'NIL' : amountToInrWords(totalTaxAmt),
    left + 98,
    footY + 12
  );

  doc.setFont('helvetica', 'normal');
  doc.text("Company's PAN", left + 4, footY + (isDC ? 36 : 34));
  doc.setFont('helvetica', 'bold');
  doc.text(`: ${tax.pan || '—'}`, left + 122, footY + (isDC ? 36 : 34));

  const sigBoxX = left + 258;
  const sigBoxTop = footY + (isDC ? 42 : 46);
  doc.line(sigBoxX, sigBoxTop, right, sigBoxTop);
  doc.line(sigBoxX, sigBoxTop, sigBoxX, footY + footH);

  if (isDC) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Recd. in Good Condition', left + 4, sigBoxTop + 12);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Declaration', left + 4, sigBoxTop + 8);
    doc.line(left + 4, sigBoxTop + 9.5, left + 45, sigBoxTop + 9.5);
    const decl =
      tax.legalDeclaration ||
      'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.';
    const declLines = doc.splitTextToSize(decl, sigBoxX - left - 12).slice(0, 3);
    doc.text(declLines, left + 4, sigBoxTop + 19);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text(`for ${tax.companyName || 'ZION METALS'}`, right - 6, sigBoxTop + 11, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(tax.signatoryDesignation || 'Authorised Signatory', right - 6, footY + footH - 5, {
    align: 'right',
  });

  doc.setFontSize(7.5);
  doc.text(
    isDC ? 'This is a Computer Generated Document' : 'This is a Computer Generated Invoice',
    pageW / 2,
    footY + footH + 14,
    { align: 'center' }
  );
};

// ─── 1. Delivery Note (DC) — 3 Copies PDF ───────────────────────────────────
export const downloadDeliveryNotePdf = (b: DispatchBillingFormData, tax: TaxIssueSettings) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const copies = [
    '(ORIGINAL FOR CONSIGNEE)',
    '(DUPLICATE FOR TRANSPORTER)',
    '(TRIPLICATE FOR CONSIGNER)',
  ];
  copies.forEach((copyLabel, idx) => {
    if (idx > 0) doc.addPage();
    renderTallyStylePage(doc, b, tax, { kind: 'DC', copyLabel });
  });
  const safeNo = (b.dcNo || b.dispatchNumber).replace(/[^\w.-]/g, '_');
  doc.save(`${safeNo}_Delivery_Note.pdf`);
};

// ─── 2. Normal Tax Invoice — 3 Copies PDF ───────────────────────────────────
export const downloadNormalInvoicePdf = (b: DispatchBillingFormData, tax: TaxIssueSettings) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const copies = [
    '(ORIGINAL FOR RECIPIENT)',
    '(DUPLICATE FOR TRANSPORTER)',
    '(TRIPLICATE FOR SUPPLIER)',
  ];
  copies.forEach((copyLabel, idx) => {
    if (idx > 0) doc.addPage();
    renderTallyStylePage(doc, b, tax, { kind: 'NORMAL_INVOICE', copyLabel });
  });
  const safeNo = (b.invoiceNo || b.dispatchNumber).replace(/[^\w.-]/g, '_');
  doc.save(`${safeNo}_Tax_Invoice.pdf`);
};

// ─── 3. e-Invoice (Tax Invoice + IRN + QR) — 3 Copies PDF ────────────────────
export const downloadEInvoicePdf = async (b: DispatchBillingFormData, tax: TaxIssueSettings) => {
  const qrPayload =
    b.signedQRCode ||
    JSON.stringify({
      SellerGstin: tax.gstin,
      BuyerGstin: b.buyer.gstin || 'URP',
      DocNo: b.invoiceNo,
      DocDt: fmtIsoDateDisplay(b.invoiceDate),
      TotInvVal: b.totalAmount,
      ItemCnt: 1,
      MainHsnCode: b.hsnSac,
      Irn: b.irn || 'PENDING',
    });
  const qrDataUrl = await buildQrDataUrl(qrPayload);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const copies = [
    '(ORIGINAL FOR RECIPIENT)',
    '(DUPLICATE FOR TRANSPORTER)',
    '(TRIPLICATE FOR SUPPLIER)',
  ];
  copies.forEach((copyLabel, idx) => {
    if (idx > 0) doc.addPage();
    renderTallyStylePage(doc, b, tax, { kind: 'EINVOICE', copyLabel, qrDataUrl });
  });
  const safeNo = (b.invoiceNo || b.dispatchNumber).replace(/[^\w.-]/g, '_');
  doc.save(`${safeNo}_eInvoice.pdf`);
};

// ─── 4. e-Way Bill PDF (Government Format) ───────────────────────────────────
export const downloadEWayBillPdf = async (b: DispatchBillingFormData, tax: TaxIssueSettings) => {
  const qrPayload =
    b.ewbNo
      ? `${b.ewbNo}/${tax.gstin}/${fmtIsoDateDisplay(b.invoiceDate)}`
      : `${b.invoiceNo}/${tax.gstin}/${b.vehicleNumber}`;
  const qrDataUrl = await buildQrDataUrl(qrPayload);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const left = 28;
  const right = pageW - 28;
  const totalW = right - left;

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('e-Way Bill', pageW / 2, 26, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text('e-Way Bill', right - 46, 26);

  let y = 46;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.text('Doc No.', left, y);
  doc.text(':', left + 54, y);
  doc.setFont('helvetica', 'bold');
  doc.text(`Tax Invoice - ${b.invoiceNo}`, left + 62, y);

  y += 11;
  doc.setFont('helvetica', 'normal');
  doc.text('Date', left, y);
  doc.text(':', left + 54, y);
  doc.setFont('helvetica', 'bold');
  doc.text(fmtIsoDateDisplay(b.invoiceDate), left + 62, y);

  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.text('IRN', left, y);
  doc.text(':', left + 54, y);
  doc.setFont('helvetica', 'bold');
  doc.text(doc.splitTextToSize(b.irn || '—', 280), left + 62, y);

  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.text('Ack No.', left, y);
  doc.text(':', left + 54, y);
  doc.setFont('helvetica', 'bold');
  doc.text(b.ackNo || '—', left + 62, y);

  y += 11;
  doc.setFont('helvetica', 'normal');
  doc.text('Ack Date', left, y);
  doc.text(':', left + 54, y);
  doc.setFont('helvetica', 'bold');
  doc.text(b.ackDate ? fmtIsoDateDisplay(b.ackDate) : fmtIsoDateDisplay(b.invoiceDate), left + 62, y);

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', right - 82, 34, 78, 78);
  }

  // Section 1: e-Way Bill Details
  y = 128;
  doc.setDrawColor(60, 60, 60);
  doc.setLineWidth(0.6);
  doc.line(left, y, right, y);
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('1. e-Way Bill Details', left, y);
  y += 6;
  doc.line(left, y, right, y);

  const col1 = left;
  const col2 = left + 185;
  const col3 = left + 355;

  const kv = (label: string, val: string, x: number, yy: number, w = 85) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(label, x, yy);
    doc.text(':', x + w, yy);
    doc.setFont('helvetica', 'bold');
    doc.text(val || '—', x + w + 6, yy);
  };

  y += 13;
  kv('e-Way Bill No.', b.ewbNo || 'PENDING', col1, y, 72);
  kv('Mode', b.transportMode || '1 - Road', col2, y, 68);
  kv('Generated Date', b.ewbGeneratedDate || fmtIsoDateDisplay(b.invoiceDate), col3, y, 68);

  y += 12;
  kv('Generated By', tax.gstin || '—', col1, y, 72);
  kv('Approx Distance', b.approxDistanceKm ? `${b.approxDistanceKm} KM` : '—', col2, y, 68);
  kv('Valid Upto', b.ewbValidUpto || '—', col3, y, 68);

  y += 12;
  kv('Supply Type', b.supplyType || 'Outward-Supply', col1, y, 72);
  kv('Transaction Type', b.transactionType || 'Regular', col2, y, 68);

  // Section 2: Address Details
  y += 10;
  doc.line(left, y, right, y);
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('2. Address Details', left, y);
  y += 6;
  doc.line(left, y, right, y);

  const addrLeftX = left;
  const addrRightX = left + 275;
  const addrColW = 260;

  y += 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text('From', addrLeftX, y);
  doc.text('To', addrRightX, y);
  y += 11;
  doc.setFont('helvetica', 'normal');
  doc.text(tax.companyName || 'ZION METALS', addrLeftX, y);
  doc.text(b.buyer.name || '—', addrRightX, y);
  y += 10;
  doc.text(`GSTIN : ${tax.gstin || '—'}`, addrLeftX, y);
  doc.text(`GSTIN : ${b.buyer.gstin || 'URP'}`, addrRightX, y);
  y += 10;
  doc.text(tax.cityState || 'Tamil Nadu', addrLeftX, y);
  doc.text(b.buyer.stateName || '—', addrRightX, y);

  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.text('Dispatch From', addrLeftX, y);
  doc.text('Ship To', addrRightX, y);
  y += 11;
  doc.setFont('helvetica', 'normal');
  const fromFull = [tax.addressLine1, tax.addressLine2, tax.cityState, tax.pinCode]
    .filter(Boolean)
    .join(', ');
  const toFull = `${b.consignee.address || '—'} ${b.consignee.stateName || ''}`;
  const fromL = doc.splitTextToSize(fromFull, addrColW).slice(0, 3);
  const toL = doc.splitTextToSize(toFull, addrColW).slice(0, 3);
  doc.text(fromL, addrLeftX, y);
  doc.text(toL, addrRightX, y);

  // Section 3: Goods Details
  y += 38;
  doc.line(left, y, right, y);
  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('3. Goods Details', left, y);
  y += 6;
  doc.line(left, y, right, y);

  y += 12;
  doc.setFontSize(7.6);
  doc.text('HSN Code', left, y);
  doc.text('Product Name & Desc', left + 56, y);
  doc.text('Quantity', left + 356, y, { align: 'right' });
  doc.text('Taxable Amt', left + 448, y, { align: 'right' });
  doc.text('Tax Rate', right, y, { align: 'right' });
  y += 5;
  doc.line(left, y, right, y);

  y += 13;
  doc.setFont('helvetica', 'bold');
  doc.text(b.hsnSac || '—', left, y);
  doc.setFont('helvetica', 'normal');
  const descLines = doc.splitTextToSize(b.description || b.alloyType, 230).slice(0, 2);
  doc.text(descLines, left + 56, y);
  doc.text(`${fmtIn(b.quantityKg, 0)} ${b.unit || 'KGS'}`, left + 356, y, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(fmtIn(b.taxableValue, 2), left + 448, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  const rateText = b.isInterstate
    ? `${b.igstRate}% (I)`
    : `${b.cgstRate}+${b.sgstRate}% (C+S)`;
  doc.text(rateText, right, y, { align: 'right' });

  // Totals section near bottom
  const totalsY = 670;
  doc.line(left, totalsY, right, totalsY);
  kv('Tot.Taxable Amt', fmtIn(b.taxableValue, 2), left, totalsY + 13, 88);
  kv(
    'Other Amt',
    b.roundOff < 0 ? `(-)${Math.abs(b.roundOff).toFixed(2)}` : fmtIn(b.roundOff, 2),
    left + 195,
    totalsY + 13,
    62
  );
  kv('Total Inv Amt', fmtIn(b.totalAmount, 2), left + 365, totalsY + 13, 72);

  if (b.isInterstate) {
    kv('IGST Amt', fmtIn(b.igstAmount, 2), left, totalsY + 26, 88);
  } else {
    kv('CGST Amt', fmtIn(b.cgstAmount, 2), left, totalsY + 26, 88);
    kv('SGST Amt', fmtIn(b.sgstAmount, 2), left + 195, totalsY + 26, 62);
  }

  // Section 4: Transportation Details
  const sec4Y = totalsY + 38;
  doc.line(left, sec4Y, right, sec4Y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('4. Transportation Details', left, sec4Y + 12);
  doc.line(left, sec4Y + 18, right, sec4Y + 18);
  kv('Transporter ID', b.transporterId || '', left, sec4Y + 31, 88);
  kv('Doc No.', b.dispatchDocNo || b.dispatchNumber, left + 365, sec4Y + 31, 56);
  kv('Name', b.transporterName || '', left, sec4Y + 43, 88);
  kv('Date', fmtIsoDateDisplay(b.invoiceDate), left + 365, sec4Y + 43, 56);

  // Section 5: Vehicle Details
  const sec5Y = sec4Y + 55;
  doc.line(left, sec5Y, right, sec5Y);
  doc.setFont('helvetica', 'bold');
  doc.text('5. Vehicle Details', left, sec5Y + 12);
  doc.line(left, sec5Y + 18, right, sec5Y + 18);
  kv('Vehicle No.', b.vehicleNumber || '—', left, sec5Y + 31, 68);
  kv('From', tax.cityState || 'CHENNAI', left + 175, sec5Y + 31, 40);
  kv('CEWB No.', b.cewbNo || '', left + 365, sec5Y + 31, 56);

  const safeNo = (b.ewbNo || b.invoiceNo || b.dispatchNumber).replace(/[^\w.-]/g, '_');
  doc.save(`${safeNo}_eWayBill.pdf`);
  void totalW;
};
