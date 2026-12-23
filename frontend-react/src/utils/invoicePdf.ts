import type { InvoiceData } from "@/types/models";
import { formatDateTime } from "@/utils/format";

// A4 page dimensions in PDF points (1 pt = 1/72 in)
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 48;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

function toAscii(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u20B9/g, "INR ")
    .replace(/[^\x20-\x7E]/g, "");
}

function pdfEscape(text: string): string {
  return toAscii(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatInrPlain(amount: number | string | null | undefined): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "INR 0.00";
  return `INR ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = toAscii(text).trim();
  if (!clean) return [""];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function estimateWidth(text: string, fontSize: number, bold = false): number {
  return toAscii(text).length * fontSize * (bold ? 0.56 : 0.51);
}

/**
 * Generates a single-page A4 PDF (PDF 1.4, standard Helvetica fonts)
 * with no external dependencies.
 */
export function buildInvoicePdfBlob(invoice: InvoiceData): Blob {
  const ops: string[] = [];

  const setFillRgb = (r: number, g: number, b: number) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
  };
  const setStrokeRgb = (r: number, g: number, b: number) => {
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
  };
  const rect = (
    x: number,
    yTop: number,
    w: number,
    h: number,
    mode: "f" | "S" | "B" = "f"
  ) => {
    ops.push(`${x.toFixed(2)} ${(PAGE_H - yTop - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${mode}`);
  };
  const line = (x1: number, y1Top: number, x2: number, y2Top: number, width = 0.75) => {
    ops.push(`${width.toFixed(2)} w`);
    ops.push(
      `${x1.toFixed(2)} ${(PAGE_H - y1Top).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_H - y2Top).toFixed(2)} l S`
    );
  };
  const text = (
    str: string,
    x: number,
    yBaselineTop: number,
    {
      size = 10,
      bold = false,
      color = [0.067, 0.094, 0.153],
      align = "left",
    }: {
      size?: number;
      bold?: boolean;
      color?: [number, number, number];
      align?: "left" | "right";
    } = {}
  ) => {
    const safe = pdfEscape(str);
    const drawX =
      align === "right" ? x - estimateWidth(str, size, bold) : x;
    setFillRgb(color[0], color[1], color[2]);
    ops.push("BT");
    ops.push(`/${bold ? "F2" : "F1"} ${size.toFixed(1)} Tf`);
    ops.push(`1 0 0 1 ${drawX.toFixed(2)} ${(PAGE_H - yBaselineTop).toFixed(2)} Tm`);
    ops.push(`(${safe}) Tj`);
    ops.push("ET");
  };

  // Top Navy Header Band
  setFillRgb(0.078, 0.129, 0.239); // #14213D
  rect(0, 0, PAGE_W, 112, "f");

  // Gold Accent Rule
  setFillRgb(0.722, 0.584, 0.337); // #B89556
  rect(0, 112, PAGE_W, 4, "f");

  text("VOLTAGE BIDS", MARGIN_X, 50, {
    size: 20,
    bold: true,
    color: [1, 1, 1],
  });
  text("Official Platform Transaction Receipt", MARGIN_X, 72, {
    size: 10,
    color: [0.82, 0.86, 0.92],
  });

  text("INVOICE", PAGE_W - MARGIN_X, 48, {
    size: 18,
    bold: true,
    color: [0.722, 0.584, 0.337],
    align: "right",
  });
  text(invoice.invoice_number, PAGE_W - MARGIN_X, 70, {
    size: 11,
    bold: true,
    color: [1, 1, 1],
    align: "right",
  });
  text(`Transaction #${invoice.transaction_id}`, PAGE_W - MARGIN_X, 88, {
    size: 9,
    color: [0.82, 0.86, 0.92],
    align: "right",
  });

  // Meta Section: Billed To & Invoice Details
  let y = 152;
  const muted: [number, number, number] = [0.392, 0.455, 0.545];
  const dark: [number, number, number] = [0.067, 0.094, 0.153];
  const navy: [number, number, number] = [0.078, 0.129, 0.239];
  const green: [number, number, number] = [0.082, 0.502, 0.239];

  text("BILLED TO", MARGIN_X, y, { size: 8, bold: true, color: muted });
  text("INVOICE DETAILS", PAGE_W - MARGIN_X, y, {
    size: 8,
    bold: true,
    color: muted,
    align: "right",
  });

  y += 20;
  text(invoice.billed_to.username, MARGIN_X, y, {
    size: 12,
    bold: true,
    color: dark,
  });
  text(`Issued: ${formatDateTime(invoice.issued_at)}`, PAGE_W - MARGIN_X, y, {
    size: 9.5,
    color: dark,
    align: "right",
  });

  y += 17;
  text(invoice.billed_to.email, MARGIN_X, y, { size: 9.5, color: muted });
  text(`Status: ${invoice.status.toUpperCase()}`, PAGE_W - MARGIN_X, y, {
    size: 9.5,
    bold: true,
    color: invoice.status.toUpperCase() === "SUCCESS" ? green : dark,
    align: "right",
  });

  y += 16;
  text(`User ID: #${invoice.billed_to.user_id}`, MARGIN_X, y, {
    size: 9,
    color: muted,
  });
  text(
    `Method: ${String(invoice.payment_method || "ONLINE").replace(/_/g, " ")}`,
    PAGE_W - MARGIN_X,
    y,
    { size: 9.5, color: muted, align: "right" }
  );

  // Divider
  y += 26;
  setStrokeRgb(0.886, 0.91, 0.941);
  line(MARGIN_X, y, PAGE_W - MARGIN_X, y, 1);

  // Line Items Table Header
  y += 24;
  setFillRgb(0.945, 0.957, 0.976); // #F1F4F9
  rect(MARGIN_X, y, CONTENT_W, 28, "f");
  setStrokeRgb(0.886, 0.91, 0.941);
  line(MARGIN_X, y + 28, PAGE_W - MARGIN_X, y + 28, 0.75);

  text("DESCRIPTION", MARGIN_X + 12, y + 18, { size: 8, bold: true, color: muted });
  text("PAYMENT METHOD", MARGIN_X + 275, y + 18, { size: 8, bold: true, color: muted });
  text("AMOUNT", PAGE_W - MARGIN_X - 12, y + 18, {
    size: 8,
    bold: true,
    color: muted,
    align: "right",
  });

  // Main Transaction Row
  y += 28;
  const typeLabel = invoice.transaction_type.replace(/_/g, " ");
  const descLines = invoice.order
    ? wrapText(`${typeLabel} - Order #${invoice.order.order_id}: ${invoice.order.product_title}`, 44)
    : [typeLabel];

  const rowH = Math.max(40, descLines.length * 14 + 22);
  let lineY = y + 20;
  for (const dl of descLines) {
    text(dl, MARGIN_X + 12, lineY, { size: 10, bold: lineY === y + 20, color: dark });
    lineY += 14;
  }
  text(String(invoice.payment_method || "ONLINE").replace(/_/g, " "), MARGIN_X + 275, y + 20, {
    size: 9.5,
    color: muted,
  });
  text(formatInrPlain(invoice.amount), PAGE_W - MARGIN_X - 12, y + 20, {
    size: 10,
    bold: true,
    color: dark,
    align: "right",
  });

  y += rowH;
  setStrokeRgb(0.886, 0.91, 0.941);
  line(MARGIN_X, y, PAGE_W - MARGIN_X, y, 0.75);

  // Total Amount Highlight Box
  y += 24;
  const totalBoxW = 240;
  const totalBoxX = PAGE_W - MARGIN_X - totalBoxW;
  setFillRgb(0.969, 0.949, 0.91); // #F7F2E8
  rect(totalBoxX, y, totalBoxW, 48, "f");
  setStrokeRgb(0.722, 0.584, 0.337);
  rect(totalBoxX, y, totalBoxW, 48, "S");

  text("TOTAL AMOUNT", totalBoxX + 14, y + 19, {
    size: 8,
    bold: true,
    color: muted,
  });
  text(formatInrPlain(invoice.amount), PAGE_W - MARGIN_X - 14, y + 36, {
    size: 15,
    bold: true,
    color: navy,
    align: "right",
  });

  y += 48;

  // Order Breakdown Box (if linked to an order)
  if (invoice.order) {
    y += 32;
    setFillRgb(0.973, 0.976, 0.988); // #F8F9FC
    setStrokeRgb(0.886, 0.91, 0.941);
    const titleLines = wrapText(
      `Order #${invoice.order.order_id} - ${invoice.order.product_title}`,
      72
    );
    const boxH = 92 + (titleLines.length - 1) * 13;
    rect(MARGIN_X, y, CONTENT_W, boxH, "f");
    rect(MARGIN_X, y, CONTENT_W, boxH, "S");

    text("ORDER BREAKDOWN", MARGIN_X + 16, y + 20, {
      size: 8,
      bold: true,
      color: muted,
    });
    let oy = y + 36;
    for (const tl of titleLines) {
      text(tl, MARGIN_X + 16, oy, { size: 10, bold: true, color: dark });
      oy += 13;
    }

    oy += 8;
    const drawSummaryRow = (label: string, val: string, isBold = false) => {
      text(label, MARGIN_X + 16, oy, {
        size: 9.5,
        bold: isBold,
        color: isBold ? dark : muted,
      });
      text(val, PAGE_W - MARGIN_X - 16, oy, {
        size: 9.5,
        bold: isBold,
        color: dark,
        align: "right",
      });
      oy += 16;
    };

    drawSummaryRow("Order Total", formatInrPlain(invoice.order.order_amount));
    drawSummaryRow("Platform Commission", formatInrPlain(invoice.order.commission_amount));
    drawSummaryRow("Net Seller Payout", formatInrPlain(invoice.order.net_seller_payout), true);
  }

  // Footer
  setStrokeRgb(0.886, 0.91, 0.941);
  line(MARGIN_X, PAGE_H - 72, PAGE_W - MARGIN_X, PAGE_H - 72, 0.75);
  text(
    "This is a computer-generated invoice issued by Voltage Bids and does not require a physical signature.",
    MARGIN_X,
    PAGE_H - 52,
    { size: 8.5, color: muted }
  );
  text(`Reference: ${invoice.invoice_number}  |  Page 1 of 1`, MARGIN_X, PAGE_H - 36, {
    size: 8,
    color: muted,
  });

  const streamContent = ops.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export function downloadInvoicePdf(invoice: InvoiceData): void {
  const blob = buildInvoicePdfBlob(invoice);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${invoice.invoice_number}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
