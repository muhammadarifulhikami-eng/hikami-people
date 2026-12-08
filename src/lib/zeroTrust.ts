import sharp from 'sharp';
import crypto from 'crypto';

export function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] || c)
  );
}

export function formatLocalTime(date: Date, timeZone: string): string {
  const tzLabel = timeZone === 'Asia/Makassar' ? 'WITA' : timeZone === 'Asia/Jayapura' ? 'WIT' : 'WIB';
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date) + ` ${tzLabel}`
  );
}

export function formatLocalDateISO(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function verifyHmacSignature(payloadString: string, signatureHex: string, customSecret?: string): boolean {
  const secret = customSecret || process.env.ATTENDANCE_HMAC_SECRET || 'hikami-attend-dev-hmac-secret-key-32-characters';
  const expected = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
  if (expected.length !== signatureHex.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHex));
}

export function checkImpossibleTravel(
  prevLat: number,
  prevLon: number,
  prevTimeIso: string,
  currLat: number,
  currLon: number,
  currTime: Date
): { flagged: boolean; speedKmh: number } {
  const diffHours = Math.abs(currTime.getTime() - new Date(prevTimeIso).getTime()) / (1000 * 60 * 60);
  if (diffHours <= 0 || diffHours >= 2) {
    return { flagged: false, speedKmh: 0 };
  }
  const distKm = calculateDistanceMeters(prevLat, prevLon, currLat, currLon) / 1000;
  const speedKmh = distKm / Math.max(diffHours, 0.01);
  return { flagged: speedKmh > 120, speedKmh: Math.round(speedKmh) };
}

export async function burnWatermarkToPhoto(
  rawBuffer: Buffer,
  meta: {
    auditId: string;
    employeeName: string;
    employeeCode: string;
    outletName: string;
    latitude: number;
    longitude: number;
    verificationMethod: string;
    serverTime: Date;
    timezone: string;
  }
): Promise<Buffer> {
  const baseImage = sharp(rawBuffer).rotate().resize({ width: 900, withoutEnlargement: true });
  const imgMeta = await baseImage.metadata();
  const width = imgMeta.width || 900;
  const height = imgMeta.height || 1200;
  const bannerHeight = 148;
  const localTimeStr = formatLocalTime(meta.serverTime, meta.timezone);

  const svgOverlay = `
    <svg width="${width}" height="${bannerHeight}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${width}" height="${bannerHeight}" fill="#070B14" fill-opacity="0.82" />
      <rect x="0" y="0" width="6" height="${bannerHeight}" fill="#38BDF8" />
      <text x="20" y="30" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#38BDF8">
        HIKAMI PEOPLE ZERO-TRUST VERIFIED
      </text>
      <text x="20" y="56" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#FFFFFF">
        ${escapeXml(meta.employeeName)} (${escapeXml(meta.employeeCode)})
      </text>
      <text x="20" y="80" font-family="Arial, sans-serif" font-size="14" fill="#CBD5E1">
        Unit: ${escapeXml(meta.outletName)} | ${escapeXml(localTimeStr)}
      </text>
      <text x="20" y="104" font-family="Arial, sans-serif" font-size="13" fill="#94A3B8">
        GPS: ${meta.latitude.toFixed(6)}, ${meta.longitude.toFixed(6)} | Metode: ${escapeXml(meta.verificationMethod)}
      </text>
      <text x="20" y="128" font-family="monospace" font-size="12" fill="#10B981">
        Audit ID: ${escapeXml(meta.auditId)}
      </text>
    </svg>
  `;

  return baseImage
    .composite([
      {
        input: Buffer.from(svgOverlay),
        top: Math.max(0, height - bannerHeight),
        left: 0,
      },
    ])
    .jpeg({ quality: 84 })
    .toBuffer();
}
