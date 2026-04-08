import { PaymentStatus } from '@prisma/client';
import PDFDocument from 'pdfkit';

import { env } from '../../env.js';
import { prisma } from '../../lib/prisma.js';

const toRupees = (paise: number) => `INR ${(paise / 100).toFixed(2)}`;

const toInvoiceNumber = (orderNumber: string) => `INV-${orderNumber}`;

const INVOICE_TIMEZONE = 'Asia/Kolkata';
const PAGE_MARGIN = 36;
const CARD_RADIUS = 8;
const HEADER_BG = '#0D3B66';
const HEADER_TEXT = '#FFFFFF';
const BORDER_COLOR = '#DCE3EA';
const MUTED_TEXT = '#5F6B76';
const BODY_TEXT = '#1F2933';
const TABLE_HEADER_BG = '#EEF4FA';

type InvoiceDocument = InstanceType<typeof PDFDocument>;
type JsonRecord = Record<string, unknown>;
type InvoicePayment = {
  status: PaymentStatus;
  provider: string;
  providerPaymentId: string | null;
  paidAt: Date | null;
  createdAt: Date;
  rawPayload: unknown;
};
type PaymentSummary = {
  transactionId: string;
  method: string;
  platform: string;
  vpa: string | null;
  gatewayReference: string | null;
};

const toDate = (value: Date | string) =>
  new Date(value).toLocaleDateString('en-IN', { timeZone: INVOICE_TIMEZONE });

const toTime = (value: Date | string) =>
  new Date(value).toLocaleTimeString('en-IN', {
    timeZone: INVOICE_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

const asRecord = (value: unknown): JsonRecord | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  return value as JsonRecord;
};

const asString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const withFirstUpper = (value: string) =>
  value.length > 0 ? `${value.slice(0, 1).toUpperCase()}${value.slice(1).toLowerCase()}` : value;

const normalizeMethod = (value: string | undefined) => {
  const method = value?.toLowerCase();
  if (!method) return 'Unknown';

  if (method === 'upi') return 'UPI';
  if (method === 'card') return 'Card';
  if (method === 'netbanking') return 'Netbanking';
  if (method === 'wallet') return 'Wallet';
  if (method === 'emi') return 'EMI';
  if (method === 'paylater') return 'Pay Later';
  if (method === 'bank_transfer') return 'Bank Transfer';
  return withFirstUpper(method);
};

const inferUpiPlatformFromVpa = (vpa: string | null) => {
  if (!vpa) return null;

  const handle = (vpa.split('@')[1] ?? '').toLowerCase();
  if (!handle) return null;

  if (
    handle.startsWith('okaxis') ||
    handle.startsWith('okhdfcbank') ||
    handle.startsWith('okicici') ||
    handle.startsWith('oksbi') ||
    handle.startsWith('okyes') ||
    handle.startsWith('okbizaxis')
  ) {
    return 'Google Pay';
  }
  if (handle.startsWith('ybl') || handle.startsWith('ibl') || handle.startsWith('axl')) {
    return 'PhonePe';
  }
  if (handle.includes('paytm')) {
    return 'Paytm';
  }
  if (handle.includes('apl')) {
    return 'Amazon Pay';
  }
  if (handle.includes('upi')) {
    return 'BHIM UPI';
  }
  return null;
};

const extractGatewayPayment = (rawPayload: unknown) => {
  const raw = asRecord(rawPayload);
  if (!raw) return undefined;

  const gatewayPayment = asRecord(raw.gatewayPayment);
  if (gatewayPayment) return gatewayPayment;

  const payload = asRecord(raw.payload);
  const payment = asRecord(payload?.payment);
  const entity = asRecord(payment?.entity);
  if (entity) return entity;

  return raw;
};

const summarizePayment = (payment: InvoicePayment | undefined): PaymentSummary => {
  if (!payment) {
    return {
      transactionId: 'Not available',
      method: 'Unknown',
      platform: 'Unknown',
      vpa: null,
      gatewayReference: null,
    };
  }

  const gatewayPayment = extractGatewayPayment(payment.rawPayload);
  const upiRecord = asRecord(gatewayPayment?.upi);
  const cardRecord = asRecord(gatewayPayment?.card);
  const acquirerData = asRecord(gatewayPayment?.acquirer_data);

  const gatewayMethod = asString(gatewayPayment?.method);
  const gatewayWallet = asString(gatewayPayment?.wallet);
  const gatewayBank = asString(gatewayPayment?.bank);
  const gatewayVpa = asString(gatewayPayment?.vpa) ?? asString(upiRecord?.vpa) ?? null;
  const gatewayCardNetwork = asString(cardRecord?.network);
  const gatewayCardLast4 = asString(cardRecord?.last4);
  const gatewayPaymentId = asString(gatewayPayment?.id);
  const gatewayReference =
    asString(acquirerData?.upi_transaction_id) ??
    asString(acquirerData?.rrn) ??
    asString(acquirerData?.bank_transaction_id) ??
    null;

  const method = normalizeMethod(gatewayMethod);
  const inferredUpiPlatform = inferUpiPlatformFromVpa(gatewayVpa);

  let platform = method;
  if (gatewayMethod?.toLowerCase() === 'upi') {
    platform = inferredUpiPlatform ? `${inferredUpiPlatform} (UPI)` : 'UPI';
  } else if (gatewayMethod?.toLowerCase() === 'wallet' && gatewayWallet) {
    platform = `${withFirstUpper(gatewayWallet)} Wallet`;
  } else if (gatewayMethod?.toLowerCase() === 'netbanking' && gatewayBank) {
    platform = `${gatewayBank.toUpperCase()} Netbanking`;
  } else if (gatewayMethod?.toLowerCase() === 'card') {
    const cardNetwork = gatewayCardNetwork ? `${gatewayCardNetwork.toUpperCase()} Card` : 'Card';
    platform = gatewayCardLast4 ? `${cardNetwork} (xxxx ${gatewayCardLast4})` : cardNetwork;
  } else if (!gatewayMethod) {
    platform = payment.provider === 'RAZORPAY' ? 'Razorpay' : payment.provider;
  }

  const providerPaymentId =
    payment.providerPaymentId && !payment.providerPaymentId.startsWith('pending_')
      ? payment.providerPaymentId
      : null;

  return {
    transactionId: providerPaymentId ?? gatewayPaymentId ?? 'Not available',
    method,
    platform,
    vpa: gatewayVpa,
    gatewayReference,
  };
};

const pickInvoicePayment = (payments: InvoicePayment[]) => {
  const successful = payments
    .filter((payment) => payment.status === PaymentStatus.CAPTURED)
    .sort(
      (a, b) => (b.paidAt ?? b.createdAt).getTime() - (a.paidAt ?? a.createdAt).getTime(),
    );
  if (successful.length > 0) {
    return successful[0];
  }

  const fallback = [...payments].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return fallback[0];
};

const drawCard = (
  doc: InvoiceDocument,
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor = '#FFFFFF',
) => {
  doc
    .save()
    .roundedRect(x, y, width, height, CARD_RADIUS)
    .lineWidth(1)
    .fillAndStroke(fillColor, BORDER_COLOR)
    .restore();
};

const drawItemImagePlaceholder = (
  doc: InvoiceDocument,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  doc
    .save()
    .roundedRect(x, y, width, height, 4)
    .lineWidth(0.7)
    .stroke('#C9D4DF');
  doc.font('Helvetica').fontSize(6).fillColor(MUTED_TEXT).text('No image', x, y + height / 2 - 3, {
    width,
    align: 'center',
  });
  doc.restore();
};

const configuredBaseUrls = () => {
  const urls = new Set<string>([`http://localhost:${env.port}`]);
  for (const value of env.frontendUrl.split(',')) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      urls.add(`${parsed.protocol}//${parsed.host}`);
    } catch {
      // Ignore malformed origins from env.
    }
  }
  return [...urls];
};

const toImageCandidates = (imageUrl: string) => {
  const trimmed = imageUrl.trim();
  if (!trimmed) return [] as string[];
  if (/^https?:\/\//i.test(trimmed)) return [trimmed];

  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const uploadPath = normalizedPath.startsWith('/uploads/')
    ? normalizedPath
    : `/uploads/${normalizedPath.replace(/^\/+/, '')}`;

  const candidates: string[] = [];
  for (const baseUrl of configuredBaseUrls()) {
    candidates.push(`${baseUrl}${normalizedPath}`);
    candidates.push(`${baseUrl}${uploadPath}`);
  }

  return [...new Set(candidates)];
};

const fetchImageBuffer = async (url: string): Promise<Buffer | null> => {
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 5000);

  try {
    const response = await fetch(url, { signal: abortController.signal });
    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') ?? '';
    if (
      !contentType.includes('image/jpeg') &&
      !contentType.includes('image/jpg') &&
      !contentType.includes('image/png')
    ) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

const resolveImageBuffer = async (imageUrl: string | null | undefined) => {
  if (!imageUrl) return null;

  const candidates = toImageCandidates(imageUrl);
  for (const candidate of candidates) {
    const buffer = await fetchImageBuffer(candidate);
    if (buffer) return buffer;
  }
  return null;
};

export const ensureInvoiceForOrder = async (orderId: string) => {
  const existing = await prisma.invoice.findUnique({ where: { orderId } });
  if (existing) {
    return existing;
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new Error('Order not found for invoice');
  }

  const cgstPaise = Math.floor(order.gstPaise / 2);
  const sgstPaise = order.gstPaise - cgstPaise;

  return prisma.invoice.create({
    data: {
      orderId: order.id,
      invoiceNumber: toInvoiceNumber(order.orderNumber),
      gstin: env.businessGstin,
      cgstPaise,
      sgstPaise,
      totalPaise: order.totalPaise,
    },
  });
};

export const renderInvoicePdfBuffer = async (orderNumber: string) => {
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: {
        include: {
          productVariant: {
            include: {
              product: {
                select: {
                  imageUrl: true,
                },
              },
            },
          },
        },
      },
      invoice: true,
      payments: true,
    },
  });

  if (!order) {
    throw new Error('Order not found');
  }

  const invoice = order.invoice ?? (await ensureInvoiceForOrder(order.id));
  const payment = pickInvoicePayment(order.payments as InvoicePayment[]);
  const paymentSummary = summarizePayment(payment);
  const shippingAddress = `${order.addressLine1}${order.addressLine2 ? `, ${order.addressLine2}` : ''}, ${order.city}, ${order.district}, ${order.state} - ${order.pincode}`;
  const totalQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const itemImageBuffers = new Map<string, Buffer | null>();
  const uniqueImageUrls = [
    ...new Set(
      order.items
        .map((item) => item.productVariant?.product?.imageUrl)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const imageBufferEntries = await Promise.all(
    uniqueImageUrls.map(async (imageUrl) => [imageUrl, await resolveImageBuffer(imageUrl)] as const),
  );
  for (const [imageUrl, buffer] of imageBufferEntries) {
    itemImageBuffers.set(imageUrl, buffer);
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: PAGE_MARGIN, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - PAGE_MARGIN * 2;
    let y = PAGE_MARGIN;

    drawCard(doc, PAGE_MARGIN, y, contentWidth, 94, HEADER_BG);
    doc.fillColor(HEADER_TEXT).font('Helvetica-Bold').fontSize(22).text(env.businessName, PAGE_MARGIN + 18, y + 20, {
      width: contentWidth - 210,
      ellipsis: true,
    });
    doc.font('Helvetica').fontSize(9.5).text(env.businessAddress, PAGE_MARGIN + 18, y + 50, {
      width: contentWidth - 210,
      lineGap: 1,
    });
    doc.font('Helvetica-Bold').fontSize(18).text('TAX INVOICE', PAGE_MARGIN + contentWidth - 190, y + 20, {
      width: 170,
      align: 'right',
    });
    doc.font('Helvetica').fontSize(10).text(`Invoice No: ${invoice.invoiceNumber}`, PAGE_MARGIN + contentWidth - 190, y + 47, {
      width: 170,
      align: 'right',
    });
    doc.text(`Issue Date: ${toDate(invoice.issuedAt)}`, PAGE_MARGIN + contentWidth - 190, y + 60, {
      width: 170,
      align: 'right',
    });
    y += 110;

    const cardGap = 12;
    const leftCardWidth = Math.floor((contentWidth - cardGap) * 0.52);
    const rightCardWidth = contentWidth - cardGap - leftCardWidth;
    const cardHeight = 222;
    const leftCardX = PAGE_MARGIN;
    const rightCardX = leftCardX + leftCardWidth + cardGap;

    drawCard(doc, leftCardX, y, leftCardWidth, cardHeight);
    drawCard(doc, rightCardX, y, rightCardWidth, cardHeight);

    doc.fillColor(BODY_TEXT).font('Helvetica-Bold').fontSize(12).text('Bill To', leftCardX + 14, y + 14);
    doc.font('Helvetica-Bold').fontSize(11).text(order.customerName, leftCardX + 14, y + 36, {
      width: leftCardWidth - 28,
      ellipsis: true,
    });
    doc.font('Helvetica').fontSize(10).fillColor(BODY_TEXT).text(`Phone: ${order.customerMobile}`, leftCardX + 14, y + 54, {
      width: leftCardWidth - 28,
      ellipsis: true,
    });
    doc.text(`Email: ${order.customerEmail}`, leftCardX + 14, y + 68, {
      width: leftCardWidth - 28,
      ellipsis: true,
    });
    doc.font('Helvetica-Bold').fontSize(10).text('Shipping Address', leftCardX + 14, y + 92);
    doc.font('Helvetica').fontSize(9.6).fillColor(BODY_TEXT).text(shippingAddress, leftCardX + 14, y + 108, {
      width: leftCardWidth - 28,
      lineGap: 1.2,
    });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(BODY_TEXT).text('Bill From', leftCardX + 14, y + 164);
    doc.font('Helvetica').fontSize(9.5).fillColor(BODY_TEXT).text(env.businessName, leftCardX + 14, y + 180, {
      width: leftCardWidth - 28,
      ellipsis: true,
    });
    if (env.businessPhone) {
      doc.text(`Phone: ${env.businessPhone}`, leftCardX + 14, y + 194, {
        width: leftCardWidth - 28,
        ellipsis: true,
      });
    }
    if (env.businessEmail) {
      doc.text(`Email: ${env.businessEmail}`, leftCardX + 14, y + 206, {
        width: leftCardWidth - 28,
        ellipsis: true,
      });
    }

    doc.fillColor(BODY_TEXT).font('Helvetica-Bold').fontSize(12).text('Invoice Details', rightCardX + 14, y + 14);
    const keyWidth = 96;
    const valueWidth = rightCardWidth - 14 - 14 - keyWidth;
    let detailY = y + 36;
    const drawDetail = (label: string, value: string) => {
      doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTED_TEXT).text(label, rightCardX + 14, detailY, {
        width: keyWidth,
      });
      doc.font('Helvetica').fontSize(9.6).fillColor(BODY_TEXT).text(value, rightCardX + 14 + keyWidth, detailY, {
        width: valueWidth,
      });
      const lineHeight = Math.max(
        doc.heightOfString(label, { width: keyWidth }),
        doc.heightOfString(value, { width: valueWidth }),
      );
      detailY += lineHeight + 6;
    };

    drawDetail('Order No', order.orderNumber);
    drawDetail('Order ID', order.id);
    drawDetail('Order Date', `${toDate(order.createdAt)} ${toTime(order.createdAt)}`);
    drawDetail('Transaction ID', paymentSummary.transactionId);
    drawDetail('Payment Method', paymentSummary.method);
    drawDetail('Paid Via', paymentSummary.platform);
    if (paymentSummary.vpa) {
      drawDetail('UPI ID', paymentSummary.vpa);
    }
    if (paymentSummary.gatewayReference) {
      drawDetail('Gateway Ref', paymentSummary.gatewayReference);
    }
    if (payment?.paidAt) {
      drawDetail('Paid At', `${toDate(payment.paidAt)} ${toTime(payment.paidAt)}`);
    }

    y += cardHeight + 16;

    doc.fillColor(BODY_TEXT).font('Helvetica-Bold').fontSize(12).text('Items', PAGE_MARGIN, y);
    y += 18;

    const tableX = PAGE_MARGIN;
    const tableColumns = [
      { label: '#', width: 24, align: 'center' as const },
      { label: 'Image', width: 62, align: 'center' as const },
      { label: 'Product', width: 220, align: 'left' as const },
      { label: 'Qty', width: 40, align: 'center' as const },
      { label: 'Unit Price', width: 88, align: 'right' as const },
      { label: 'Amount', width: 88, align: 'right' as const },
    ];
    const tableWidth = tableColumns.reduce((sum, column) => sum + column.width, 0);
    const tableHeaderHeight = 24;
    const tableRowHeight = 58;

    const drawTableHeader = (tableY: number) => {
      doc
        .save()
        .rect(tableX, tableY, tableWidth, tableHeaderHeight)
        .fillAndStroke(TABLE_HEADER_BG, BORDER_COLOR)
        .restore();

      let columnX = tableX;
      for (const column of tableColumns) {
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(BODY_TEXT)
          .text(column.label, columnX + 4, tableY + 7, {
            width: column.width - 8,
            align: column.align,
          });
        columnX += column.width;
      }
    };

    const drawRowGrid = (tableY: number, rowHeight: number) => {
      doc.save().rect(tableX, tableY, tableWidth, rowHeight).lineWidth(1).stroke(BORDER_COLOR).restore();
      let columnX = tableX;
      for (let index = 0; index < tableColumns.length - 1; index += 1) {
        columnX += tableColumns[index].width;
        doc
          .save()
          .moveTo(columnX, tableY)
          .lineTo(columnX, tableY + rowHeight)
          .lineWidth(1)
          .stroke(BORDER_COLOR)
          .restore();
      }
    };

    drawTableHeader(y);
    y += tableHeaderHeight;

    for (let index = 0; index < order.items.length; index += 1) {
      if (y + tableRowHeight > pageHeight - PAGE_MARGIN - 160) {
        doc.addPage();
        y = PAGE_MARGIN;
        doc.fillColor(BODY_TEXT).font('Helvetica-Bold').fontSize(12).text(`Invoice ${invoice.invoiceNumber} (continued)`, PAGE_MARGIN, y);
        y += 18;
        drawTableHeader(y);
        y += tableHeaderHeight;
      }

      const item = order.items[index];
      drawRowGrid(y, tableRowHeight);

      let columnX = tableX;

      doc.font('Helvetica').fontSize(9.5).fillColor(BODY_TEXT).text(String(index + 1), columnX + 2, y + 24, {
        width: tableColumns[0].width - 4,
        align: 'center',
      });
      columnX += tableColumns[0].width;

      const imageCellPadding = 8;
      const imageBoxSize = 42;
      const imageX = columnX + imageCellPadding;
      const imageY = y + imageCellPadding;
      const imageUrl = item.productVariant?.product?.imageUrl;
      const imageBuffer = imageUrl ? itemImageBuffers.get(imageUrl) ?? null : null;
      if (imageBuffer) {
        try {
          doc.image(imageBuffer, imageX, imageY, { fit: [imageBoxSize, imageBoxSize], align: 'center', valign: 'center' });
        } catch {
          drawItemImagePlaceholder(doc, imageX, imageY, imageBoxSize, imageBoxSize);
        }
      } else {
        drawItemImagePlaceholder(doc, imageX, imageY, imageBoxSize, imageBoxSize);
      }
      columnX += tableColumns[1].width;

      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(BODY_TEXT).text(item.productName, columnX + 6, y + 10, {
        width: tableColumns[2].width - 12,
        ellipsis: true,
      });
      doc.font('Helvetica').fontSize(9).fillColor(MUTED_TEXT).text(item.variantLabel, columnX + 6, y + 28, {
        width: tableColumns[2].width - 12,
        ellipsis: true,
      });
      columnX += tableColumns[2].width;

      doc.font('Helvetica').fontSize(10).fillColor(BODY_TEXT).text(String(item.quantity), columnX + 2, y + 24, {
        width: tableColumns[3].width - 4,
        align: 'center',
      });
      columnX += tableColumns[3].width;

      doc.font('Helvetica').fontSize(9.6).fillColor(BODY_TEXT).text(toRupees(item.unitPricePaise), columnX + 4, y + 24, {
        width: tableColumns[4].width - 8,
        align: 'right',
      });
      columnX += tableColumns[4].width;

      doc.font('Helvetica-Bold').fontSize(9.8).fillColor(BODY_TEXT).text(toRupees(item.lineTotalPaise), columnX + 4, y + 24, {
        width: tableColumns[5].width - 8,
        align: 'right',
      });

      y += tableRowHeight;
    }

    y += 14;
    const totalsBoxWidth = 242;
    const totalsBoxHeight = order.offerDiscountPaise > 0 ? 148 : 128;
    const totalsX = PAGE_MARGIN + contentWidth - totalsBoxWidth;

    if (y + totalsBoxHeight > pageHeight - PAGE_MARGIN - 50) {
      doc.addPage();
      y = PAGE_MARGIN;
    }

    doc.font('Helvetica').fontSize(10).fillColor(MUTED_TEXT).text(`Products: ${order.items.length}   Units: ${totalQuantity}`, PAGE_MARGIN, y + 8);

    drawCard(doc, totalsX, y, totalsBoxWidth, totalsBoxHeight);
    let totalsY = y + 12;
    const drawTotalRow = (label: string, value: string, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10.8 : 10).fillColor(BODY_TEXT).text(label, totalsX + 12, totalsY, {
        width: totalsBoxWidth - 130,
      });
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10.8 : 10).fillColor(BODY_TEXT).text(value, totalsX + 118, totalsY, {
        width: totalsBoxWidth - 130,
        align: 'right',
      });
      totalsY += bold ? 21 : 18;
    };

    drawTotalRow('Subtotal', toRupees(order.subtotalPaise));
    if (order.offerDiscountPaise > 0) {
      drawTotalRow('Offer Discount', `-${toRupees(order.offerDiscountPaise)}`);
      drawTotalRow('Taxable Subtotal', toRupees(order.subtotalPaise - order.offerDiscountPaise));
    }
    drawTotalRow('CGST', toRupees(invoice.cgstPaise));
    drawTotalRow('SGST', toRupees(invoice.sgstPaise));
    drawTotalRow('Shipping', toRupees(order.shippingPaise));
    doc.save().moveTo(totalsX + 12, totalsY - 2).lineTo(totalsX + totalsBoxWidth - 12, totalsY - 2).stroke(BORDER_COLOR).restore();
    drawTotalRow('Grand Total', toRupees(order.totalPaise), true);

    doc
      .font('Helvetica')
      .fontSize(8.7)
      .fillColor(MUTED_TEXT)
      .text('This is a computer-generated tax invoice and does not require signature.', PAGE_MARGIN, pageHeight - PAGE_MARGIN - 14, {
        width: contentWidth,
        align: 'left',
      });

    doc.end();
  });
};
