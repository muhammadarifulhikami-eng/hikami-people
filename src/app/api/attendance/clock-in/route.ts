import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { getDemoDb } from '@/lib/demoStore';
import {
  burnWatermarkToPhoto,
  calculateDistanceMeters,
  checkImpossibleTravel,
  formatLocalDateISO,
  verifyHmacSignature,
} from '@/lib/zeroTrust';

export const maxDuration = 15;

const STORAGE_BUCKET = 'attendance-photos';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      employeeId,
      outletId,
      attendanceType = 'CLOCK_IN',
      latitude,
      longitude,
      accuracyMeters = 20,
      isMocked = false,
      detectedBssids = [],
      livenessScore = 0.96,
      faceMatchScore = 0.95,
      isOfflineSync = false,
      offlineCapturedAt,
      selfieBase64,
    } = body;

    const deviceId = req.headers.get('x-device-id') || body.deviceId || 'web_unknown';
    const requestNonce = req.headers.get('x-request-nonce') || body.requestNonce || crypto.randomUUID();
    const signature = req.headers.get('x-signature') || '';

    if (signature && !verifyHmacSignature(`${employeeId}:${requestNonce}`, signature, 'hikami-attend-client-proof')) {
      return NextResponse.json(
        { error: 'Zero-Trust Block: X-Signature HMAC-SHA256 tidak valid.' },
        { status: 403 }
      );
    }

    if (isMocked) {
      return NextResponse.json(
        { error: 'Zero-Trust Block: Terdeteksi Fake GPS / Mock Location atau perangkat di-root.' },
        { status: 403 }
      );
    }

    const db = getDemoDb();
    if (db.usedNonces.has(requestNonce)) {
      return NextResponse.json(
        { error: 'Zero-Trust Block: Replay attack terdeteksi (request_nonce sudah digunakan).' },
        { status: 409 }
      );
    }
    db.usedNonces.add(requestNonce);

    const employee = db.employees.find((e) => e.id === employeeId || e.employee_code === employeeId);
    if (!employee) {
      return NextResponse.json({ error: 'Karyawan tidak ditemukan.' }, { status: 404 });
    }

    const company = db.companies.find((c) => c.id === employee.company_id) || db.companies[0];
    const outlet = db.outlets.find((o) => o.id === (outletId || employee.outlet_id) && o.is_active);
    if (!outlet) {
      return NextResponse.json({ error: 'Unit / Outlet tidak aktif atau tidak ditemukan.' }, { status: 404 });
    }

    // Device Binding check (1 Akun = 1 HP)
    if (company.strict_device_binding && employee.bound_device_id && employee.bound_device_id !== deviceId) {
      // In web demo, allow if user hasn't bound yet or if same prefix, else flag/block
      if (!deviceId.startsWith('web_') || !employee.bound_device_id.startsWith('web_')) {
        return NextResponse.json(
          {
            error: `Device Binding Terkunci: Akun ${employee.employee_code} terikat ke perangkat lain (${employee.bound_device_id}). Ajukan Reset Device di tab Akun.`,
          },
          { status: 403 }
        );
      }
    }
    if (!employee.bound_device_id) {
      employee.bound_device_id = deviceId;
    }

    // Dual Spatial Validation: GPS Haversine OR Wi-Fi BSSID
    const distanceMeters = Math.round(
      calculateDistanceMeters(latitude, longitude, outlet.latitude, outlet.longitude)
    );
    const activeBssids = outlet.wifi_bssids.filter((w) => w.is_active).map((w) => w.bssid_mac.toUpperCase());
    const matchedBssid = (detectedBssids as string[]).find((b) => activeBssids.includes(b.toUpperCase())) || null;

    const gpsValid = distanceMeters <= outlet.allowed_radius_meters && accuracyMeters <= 150;
    const wifiValid = Boolean(matchedBssid);

    if (!gpsValid && !wifiValid && !isOfflineSync) {
      return NextResponse.json(
        {
          error: `Di luar area presensi: Jarak ${distanceMeters}m (maks ${outlet.allowed_radius_meters}m, akurasi ${accuracyMeters}m) dan Wi-Fi BSSID tidak cocok.`,
          distanceMeters,
        },
        { status: 403 }
      );
    }

    const verificationMethod = isOfflineSync
      ? 'OFFLINE_SYNC'
      : gpsValid && wifiValid
      ? 'GPS_AND_WIFI'
      : wifiValid
      ? 'WIFI_BSSID'
      : 'GPS_HAVERSINE';

    // Impossible Travel Check (> 120 km/h within < 2 hours)
    const serverTime = new Date();
    const prevLog = db.attendanceLogs.find((l) => l.employee_id === employee.id);
    let isFlaggedAnomaly = false;
    let anomalyReason: string | null = null;

    if (prevLog) {
      const travel = checkImpossibleTravel(
        prevLog.latitude,
        prevLog.longitude,
        prevLog.server_timestamp,
        latitude,
        longitude,
        serverTime
      );
      if (travel.flagged) {
        isFlaggedAnomaly = true;
        anomalyReason = `Impossible Travel: ${travel.speedKmh} km/jam dari log sebelumnya (< 2 jam).`;
      }
    }
    if (faceMatchScore >= 0.85 && faceMatchScore <= 0.88) {
      isFlaggedAnomaly = true;
      anomalyReason = (anomalyReason ? anomalyReason + ' ' : '') + `Skor biometrik ambang batas (${Math.round(faceMatchScore * 100)}%).`;
    }

    const auditId = `AUD-${serverTime.getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
    const localDate = formatLocalDateISO(serverTime, outlet.timezone);

    // Late calculation (against 08:00 local shift start for demo)
    const localHourMin = new Intl.DateTimeFormat('en-GB', {
      timeZone: outlet.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(serverTime);
    const [hh, mm] = localHourMin.split(':').map(Number);
    const minsSinceMidnight = hh * 60 + mm;
    const isLate = attendanceType === 'CLOCK_IN' && minsSinceMidnight > 8 * 60 + 10;
    const lateMinutes = isLate ? minsSinceMidnight - 8 * 60 : 0;

    // Server-Side Watermarking with sharp + 3 Photo Policy Modes
    let watermarkedPreviewDataUrl: string | null = null;
    let selfieStoragePath: string | null = null;
    const policy = company.photo_storage_policy;

    const shouldStorePhoto =
      policy === 'STORE_ALL_RETENTION' ||
      (policy === 'ANOMALY_ONLY' && (isFlaggedAnomaly || isOfflineSync || faceMatchScore <= 0.88));

    if (shouldStorePhoto) {
      let rawBuffer: Buffer;
      if (selfieBase64 && typeof selfieBase64 === 'string' && selfieBase64.includes('base64,')) {
        rawBuffer = Buffer.from(selfieBase64.split('base64,')[1], 'base64');
      } else {
        // Generate clean synthetic camera frame if camera unavailable in headless test
        rawBuffer = await sharp({
          create: {
            width: 720,
            height: 960,
            channels: 3,
            background: { r: 15, g: 23, b: 42 },
          },
        })
          .jpeg()
          .toBuffer();
      }

      const watermarkedBuffer = await burnWatermarkToPhoto(rawBuffer, {
        auditId,
        employeeName: employee.full_name,
        employeeCode: employee.employee_code,
        outletName: outlet.name,
        latitude,
        longitude,
        verificationMethod,
        serverTime,
        timezone: outlet.timezone,
      });

      selfieStoragePath = `${company.id}/${localDate}/${auditId}.jpg`;
      watermarkedPreviewDataUrl = `data:image/jpeg;base64,${watermarkedBuffer.toString('base64')}`;

      const supabase = getSupabaseAdmin();
      if (supabase) {
        await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(selfieStoragePath, watermarkedBuffer, { contentType: 'image/jpeg', upsert: true });
      }
    }

    const expiresAt = new Date(serverTime.getTime() + company.photo_retention_days * 86400 * 1000).toISOString();

    const newLog = {
      id: `att-${Date.now()}`,
      audit_id: auditId,
      company_id: company.id,
      outlet_id: outlet.id,
      outlet_name: outlet.name,
      employee_id: employee.id,
      employee_name: employee.full_name,
      employee_code: employee.employee_code,
      attendance_type: attendanceType as 'CLOCK_IN' | 'CLOCK_OUT',
      server_timestamp: serverTime.toISOString(),
      local_date: localDate,
      latitude,
      longitude,
      accuracy_meters: accuracyMeters,
      distance_meters: distanceMeters,
      detected_bssid: matchedBssid,
      verification_method: verificationMethod as 'GPS_HAVERSINE' | 'WIFI_BSSID' | 'GPS_AND_WIFI' | 'OFFLINE_SYNC',
      liveness_score: livenessScore,
      face_match_score: faceMatchScore,
      is_late: isLate,
      late_minutes: lateMinutes,
      is_offline_sync: Boolean(isOfflineSync),
      offline_captured_at: offlineCapturedAt || null,
      is_flagged_anomaly: isFlaggedAnomaly,
      anomaly_reason: anomalyReason,
      device_id: deviceId,
      request_nonce: requestNonce,
      selfie_storage_path: selfieStoragePath,
      watermarked_preview_data_url: watermarkedPreviewDataUrl,
      photo_expires_at: shouldStorePhoto ? expiresAt : null,
    };

    db.attendanceLogs.unshift(newLog);

    if (isFlaggedAnomaly) {
      db.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        company_id: company.id,
        actor_name: `${employee.full_name} (${employee.employee_code})`,
        event_type: 'ATTENDANCE_ANOMALY',
        severity: 'WARNING',
        description: anomalyReason || 'Anomali presensi terdeteksi.',
        created_at: serverTime.toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      log: newLog,
      policyApplied: policy,
      message: `${attendanceType === 'CLOCK_IN' ? 'Absen Masuk' : 'Absen Pulang'} berhasil diverifikasi (${verificationMethod}).`,
    });
  } catch (err) {
    console.error('Clock-in error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server saat memproses presensi.' }, { status: 500 });
  }
}
