import { BUSINESS_INFO } from './constants.js';

export function formatBDT(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return `${BUSINESS_INFO.currencySymbol}0`;
  const rounded = Math.round(num);
  return `${BUSINESS_INFO.currencySymbol}${rounded.toLocaleString('en-IN')}`;
}

export function getDhakaDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_INFO.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function getDhakaDayBoundsUtc(dateStr: string): { startIso: string; endIso: string } {
  // Asia/Dhaka is fixed UTC+06:00 (no DST)
  const start = new Date(`${dateStr}T00:00:00.000+06:00`);
  const end = new Date(`${dateStr}T23:59:59.999+06:00`);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function formatDhakaDateTime(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: BUSINESS_INFO.timezone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function buildGeneralWhatsAppUrl(message?: string): string {
  const text =
    message ??
    `আসসালামু আলাইকুম, ${BUSINESS_INFO.nameBn} (${BUSINESS_INFO.nameEn}) থেকে পণ্য সম্পর্কে জানতে চাচ্ছি।`;
  return `${BUSINESS_INFO.whatsappUrl}?text=${encodeURIComponent(text)}`;
}

export function buildProductWhatsAppUrl(params: {
  productNameBn: string;
  productNameEn: string;
  sku: string;
  size: string;
  price: number;
  productUrl: string;
}): string {
  const text = [
    `আসসালামু আলাইকুম! ${BUSINESS_INFO.nameBn} থেকে এই পণ্যটি সম্পর্কে জানতে চাই:`,
    `পণ্য: ${params.productNameBn} (${params.productNameEn})`,
    `SKU: ${params.sku}`,
    `সাইজ: ${params.size}`,
    `মূল্য: ${formatBDT(params.price)}`,
    `লিংক: ${params.productUrl}`,
  ].join('\n');
  return `${BUSINESS_INFO.whatsappUrl}?text=${encodeURIComponent(text)}`;
}

export function buildOrderWhatsAppUrl(orderRef: string, customerName?: string): string {
  const text = [
    `আসসালামু আলাইকুম! ${BUSINESS_INFO.nameBn} এ আমার অর্ডার সম্পর্কে সহায়তা প্রয়োজন।`,
    `অর্ডার রেফারেন্স: ${orderRef}`,
    customerName ? `নাম: ${customerName}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return `${BUSINESS_INFO.whatsappUrl}?text=${encodeURIComponent(text)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}
