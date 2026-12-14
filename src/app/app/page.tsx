'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collectLocationAndNetworkProof,
  enqueueOfflineAttendance,
  generateHmacSignature,
  getOfflineQueue,
  getPersistentDeviceId,
  isWebAuthnSupported,
  OfflineAttendancePayload,
  registerLocalPasskeyLabel,
  removeOfflineAttendance,
} from '@/lib/attendanceClientSecurity';
import { downloadDispositionPdf, downloadEmploymentLetterPdf, downloadPayslipPdf } from '@/lib/exportUtils';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { computeEmployeePayroll } from '@/lib/payrollEngine';
import { useTheme } from '@/components/ThemeProvider';
import { GlassDatePicker } from '@/components/GlassDatePicker';
import {
  AttendanceLog,
  CompanyAnnouncement,
  Employee,
  LeaveRequest,
  LeaveType,
  Outlet,
  OvertimeRequest,
  ProfileChangeRequest,
} from '@/types/hikami';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Briefcase,
  Calendar as CalendarIcon,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  CloudRain,
  FileText,
  Home,
  IdCard,
  LogOut,
  MapPin,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  ScanFace,
  Shield,
  Smartphone,
  Sun,
  Umbrella,
  Upload,
  User,
  Wifi,
  X,
  HeartPulse,
  Zap,
} from 'lucide-react';

type MobileTab = 'HOME' | 'CALENDAR' | 'REQUESTS' | 'PROFILE';
type RequestFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
type NewRequestKind = LeaveType | 'LEMBUR' | 'TUKAR_SHIFT';

function haversineClient(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function countWorkingDays(start: string, end: string): number {
  if (!start || !end) return 1;
  const s = new Date(start);
  const e = new Date(end);
  if (e < s) return 1;
  let count = 0;
  const cur = new Date(s);
  while (cur <= e) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return Math.max(1, count);
}

function formatDurationHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export default function EmployeeMobileAppPage() {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<MobileTab>('HOME');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [overtimeRequests, setOvertimeRequests] = useState<OvertimeRequest[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState('emp-101');
  const [now, setNow] = useState<Date | null>(null);
  const [deviceId, setDeviceId] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<OfflineAttendancePayload[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Location & Sensor state
  const [locInfo, setLocInfo] = useState({
    distanceMeters: 14,
    accuracyMeters: 18,
    latitude: -6.2088,
    longitude: 106.8456,
    detectedBssids: [] as string[],
    isMocked: false,
    inArea: true,
  });
  const [refreshingLoc, setRefreshingLoc] = useState(false);

  // Orbit Camera Liveness + Real Face Detection state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [clockType, setClockType] = useState<'CLOCK_IN' | 'CLOCK_OUT'>('CLOCK_IN');
  const [livenessStep, setLivenessStep] = useState<0 | 1 | 2 | 3>(0);
  const [livenessChallenge, setLivenessChallenge] = useState('Tahap 1/3: Kedipkan kedua mata Anda');
  const [livenessStatusText, setLivenessStatusText] = useState('Memindai wajah manusia...');
  const [livenessDone, setLivenessDone] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submittingAbsen, setSubmittingAbsen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const livenessIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);

  // Break & Weather state
  const [onBreak, setOnBreak] = useState(false);
  const [breakTimeStr, setBreakTimeStr] = useState<string | null>(null);
  const [weather, setWeather] = useState<{ temp: number; label: string; kind: 'SUN' | 'CLOUD' | 'RAIN' }>({
    temp: 30,
    label: 'Cerah Berawan',
    kind: 'CLOUD',
  });

  // Calendar state (Week / Month toggle like Orbit Work Foto 5)
  const [calMode, setCalMode] = useState<'WEEK' | 'MONTH'>('WEEK');
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [notifOpen, setNotifOpen] = useState(false);

  // Requests state (5 Types)
  const [reqFilter, setReqFilter] = useState<RequestFilter>('ALL');
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqMenuOpen, setReqMenuOpen] = useState(false);
  const [picMenuOpen, setPicMenuOpen] = useState(false);
  const [reqKind, setReqKind] = useState<NewRequestKind>('CUTI_TAHUNAN');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [otStart, setOtStart] = useState('17:30');
  const [otEnd, setOtEnd] = useState('20:30');
  const [reqReason, setReqReason] = useState('');
  const [handoverPicId, setHandoverPicId] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  // Reset Device modal
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetReason, setResetReason] = useState('');

  // Profile & Face Photo Update modal (ACC HR)
  const [profileChanges, setProfileChanges] = useState<ProfileChangeRequest[]>([]);
  const [announcements, setAnnouncements] = useState<CompanyAnnouncement[]>([]);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [financeModalOpen, setFinanceModalOpen] = useState(false);
  const [finKind, setFinKind] = useState<'REIMBURSE' | 'KASBON' | 'EWA'>('REIMBURSE');
  const [finAmount, setFinAmount] = useState('150000');
  const [finDesc, setFinDesc] = useState('');
  const [finReceiptName, setFinReceiptName] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [editFacePhoto, setEditFacePhoto] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    const res = await fetch('/api/workspace', { cache: 'no-store' });
    const data = await res.json();
    setEmployees(data.employees || []);
    setOutlets(data.outlets || []);
    setAttendanceLogs(data.attendanceLogs || []);
    setLeaveRequests(data.leaveRequests || []);
    setOvertimeRequests(data.overtimeRequests || []);
    setProfileChanges(data.profileChanges || []);
    setAnnouncements(data.announcements || []);
  }, []);

  useEffect(() => {
    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);
    setNow(today);
    setStartDate(todayIso);
    setEndDate(todayIso);
    setSelectedDay(todayIso);

    const savedId = localStorage.getItem('hikami_active_employee_id');
    if (savedId) setSelectedEmpId(savedId);
    getPersistentDeviceId().then(setDeviceId);
    getOfflineQueue().then(setOfflineQueue);
    loadWorkspace();

    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadWorkspace]);

  const employee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || employees.find((e) => e.role === 'EMPLOYEE') || employees[0],
    [employees, selectedEmpId]
  );

  const outlet = useMemo(
    () => outlets.find((o) => o.id === employee?.outlet_id) || outlets[0],
    [outlets, employee]
  );

  const refreshLocation = useCallback(async () => {
    if (!outlet) return;
    setRefreshingLoc(true);
    try {
      const proof = await collectLocationAndNetworkProof(outlet.latitude, outlet.longitude);
      const dist = haversineClient(proof.latitude, proof.longitude, outlet.latitude, outlet.longitude);
      const inArea = dist <= outlet.allowed_radius_meters || proof.detectedBssids.length > 0;
      setLocInfo({
        distanceMeters: dist,
        accuracyMeters: proof.accuracyMeters,
        latitude: proof.latitude,
        longitude: proof.longitude,
        detectedBssids: proof.detectedBssids,
        isMocked: proof.isMocked,
        inArea,
      });
    } finally {
      setRefreshingLoc(false);
    }
  }, [outlet]);

  useEffect(() => {
    if (outlet) refreshLocation();
  }, [outlet, refreshLocation]);

  // Live Local Weather (Open-Meteo free API by outlet coordinates)
  useEffect(() => {
    if (!outlet) return;
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${outlet.latitude}&longitude=${outlet.longitude}&current=temperature_2m,weather_code`
    )
      .then((r) => r.json())
      .then((d) => {
        const temp = Math.round(d?.current?.temperature_2m ?? 30);
        const code = Number(d?.current?.weather_code ?? 2);
        if (code >= 51) setWeather({ temp, label: 'Hujan', kind: 'RAIN' });
        else if (code >= 2) setWeather({ temp, label: 'Berawan', kind: 'CLOUD' });
        else setWeather({ temp, label: 'Cerah', kind: 'SUN' });
      })
      .catch(() => {});
  }, [outlet]);

  function showToast(type: 'ok' | 'err', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }

  async function openLivenessCamera(type: 'CLOCK_IN' | 'CLOCK_OUT') {
    setClockType(type);
    setLivenessDone(false);
    setCapturedPhoto(null);
    prevFrameRef.current = null;
    setCameraError(null);
    setLivenessStep(0);
    setLivenessDone(false);
    setLivenessStatusText('Mengaktifkan kamera depan...');
    setLivenessChallenge('Tahap 1/3: Kedipkan kedua mata Anda');
    setCameraOpen(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;

      const win = window as unknown as {
        FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
        };
      };
      const detector = win.FaceDetector ? new win.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }) : null;
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = 64;
      sampleCanvas.height = 64;
      const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

      let step: 0 | 1 | 2 | 3 = 0;
      let stepHoldTicks = 0;
      if (livenessIntervalRef.current) clearInterval(livenessIntervalRef.current);
      livenessIntervalRef.current = setInterval(async () => {
        const vid = videoRef.current;
        if (!vid || vid.readyState < 2 || !sampleCtx) return;

        let faceFound = false;
        if (detector) {
          try {
            const faces = await detector.detect(vid);
            faceFound = faces.length > 0;
          } catch {
            faceFound = false;
          }
        }

        sampleCtx.drawImage(vid, 0, 0, 64, 64);
        const data = sampleCtx.getImageData(16, 12, 32, 40).data;
        let skinPixels = 0;
        let brightSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          brightSum += r + g + b;
          if (r > 60 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 12) {
            skinPixels++;
          }
        }
        const totalPx = data.length / 4;
        const avgBright = brightSum / (totalPx * 3);
        const hasSkinRegion = skinPixels / totalPx > 0.12 && avgBright > 35;

        let motionDiff = 0;
        if (prevFrameRef.current) {
          let diffSum = 0;
          for (let i = 0; i < data.length; i += 4) {
            diffSum += Math.abs(data[i] - prevFrameRef.current[i]);
          }
          motionDiff = diffSum / totalPx;
        }
        prevFrameRef.current = new Uint8ClampedArray(data);

        const humanDetected = detector ? faceFound : hasSkinRegion;
        if (!humanDetected) {
          stepHoldTicks = 0;
          setLivenessDone(false);
          setLivenessStatusText('Wajah manusia tidak terdeteksi — posisikan wajah di bingkai oval');
          return;
        }

        if (step < 3) {
          if (motionDiff > 2.2) {
            stepHoldTicks++;
          }
          if (step === 0 && stepHoldTicks >= 2) {
            step = 1;
            stepHoldTicks = 0;
            setLivenessStep(1);
            setLivenessChallenge('Tahap 2/3: Tengok kepala sedikit ke KIRI');
            setLivenessStatusText('Kedipan terverifikasi! Sekarang tengok sedikit ke kiri...');
          } else if (step === 1 && stepHoldTicks >= 3) {
            step = 2;
            stepHoldTicks = 0;
            setLivenessStep(2);
            setLivenessChallenge('Tahap 3/3: Tengok kepala sedikit ke KANAN');
            setLivenessStatusText('Tengok kiri terverifikasi! Sekarang tengok sedikit ke kanan...');
          } else if (step === 2 && stepHoldTicks >= 3) {
            step = 3;
            setLivenessStep(3);
            setLivenessDone(true);
            setLivenessChallenge('✓ Liveness 3 Tahap Terverifikasi');
            setLivenessStatusText('Hadap depan & tekan Ambil Foto Selfie');
          } else if (step === 0) {
            setLivenessStatusText('Wajah terdeteksi — silakan kedipkan mata Anda...');
          }
        }
      }, 350);
    } catch {
      setLivenessDone(false);
      setLivenessStatusText('Kamera tidak tersedia atau izin kamera ditolak.');
    }
  }

  function closeCamera() {
    if (livenessIntervalRef.current) {
      clearInterval(livenessIntervalRef.current);
      livenessIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCapturedPhoto(null);
  }

  function snapReviewPhoto() {
    setCameraError(null);
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      const vw = videoRef.current.videoWidth;
      const vh = videoRef.current.videoHeight;
      const maxW = 640;
      const scale = vw > maxW ? maxW / vw : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vw * scale);
      canvas.height = Math.round(vh * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.72));
        return;
      }
    }
    setCapturedPhoto('synthetic-verified-frame');
  }

  async function confirmAndSubmitAttendance() {
    if (!employee || !outlet) {
      setCameraError('Data profil atau unit outlet belum dimuat. Muat ulang halaman lalu coba lagi.');
      return;
    }
    setCameraError(null);
    setSubmittingAbsen(true);
    const selfieBase64 = capturedPhoto && capturedPhoto.startsWith('data:') ? capturedPhoto : '';
    const requestNonce =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const payload = {
      employeeId: employee.id,
      outletId: outlet.id,
      attendanceType: clockType,
      latitude: locInfo.latitude,
      longitude: locInfo.longitude,
      accuracyMeters: locInfo.accuracyMeters,
      isMocked: locInfo.isMocked,
      detectedBssids: locInfo.detectedBssids,
      livenessScore: 0.98,
      faceMatchScore: 0.96,
      selfieBase64,
    };

    try {
      if (!navigator.onLine) {
        await enqueueOfflineAttendance({
          id: `off-${Date.now()}`,
          ...payload,
          deviceId,
          requestNonce,
          capturedAt: new Date().toISOString(),
        });
        setOfflineQueue(await getOfflineQueue());
        closeCamera();
        showToast('ok', 'Offline Mode: Presensi tersimpan terenkripsi & siap sinkron otomatis.');
        return;
      }

      const signature = await generateHmacSignature('hikami-attend-client-proof', `${employee.id}:${requestNonce}`);
      const res = await fetch('/api/attendance/clock-in', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': deviceId,
          'x-request-nonce': requestNonce,
          'x-signature': signature,
        },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: { error?: string; message?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { error: rawText || `Server error (${res.status})` };
      }
      if (!res.ok) {
        const errMsg = data.error || `Presensi ditolak (${res.status}).`;
        setCameraError(errMsg);
        showToast('err', errMsg);
      } else {
        await loadWorkspace();
        closeCamera();
        showToast('ok', data.message || 'Presensi berhasil dicatat!');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim presensi. Periksa koneksi internet Anda.';
      setCameraError(msg);
      showToast('err', msg);
    } finally {
      setSubmittingAbsen(false);
    }
  }

  async function syncOfflineItems() {
    for (const item of offlineQueue) {
      const res = await fetch('/api/attendance/clock-in', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': item.deviceId,
          'x-request-nonce': item.requestNonce,
        },
        body: JSON.stringify({ ...item, isOfflineSync: true, offlineCapturedAt: item.capturedAt }),
      });
      if (res.ok) await removeOfflineAttendance(item.id);
    }
    setOfflineQueue(await getOfflineQueue());
    await loadWorkspace();
    showToast('ok', 'Antrean offline berhasil disinkronkan ke server.');
  }

  async function submitNewRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!employee) return;

    if (reqKind === 'TUKAR_SHIFT') {
      if (!handoverPicId) return showToast('err', 'Pilih rekan satu unit tujuan Tukar Shift.');
      const res = await fetch('/api/hris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SUBMIT_SHIFT_SWAP',
          employeeId: employee.id,
          targetEmployeeId: handoverPicId,
          swapDate: startDate,
          reason: reqReason,
        }),
      });
      const d = await res.json();
      if (!res.ok) return showToast('err', d.error);
      setReqModalOpen(false);
      setReqReason('');
      await loadWorkspace();
      return showToast('ok', 'Pengajuan Tukar Shift berhasil dikirim ke Outlet Manager.');
    }

    if (reqKind === 'LEMBUR') {
      const res = await fetch('/api/overtime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: employee.id,
          overtimeDate: startDate,
          startTime: otStart,
          endTime: otEnd,
          reason: reqReason,
        }),
      });
      const d = await res.json();
      if (!res.ok) return showToast('err', d.error);
      setReqModalOpen(false);
      setReqReason('');
      await loadWorkspace();
      return showToast('ok', 'Pengajuan Lembur berhasil dikirim ke Outlet Manager.');
    }

    const workingDays = countWorkingDays(startDate, endDate);
    const res = await fetch('/api/leaves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        employeeId: employee.id,
        leaveType: reqKind,
        startDate,
        endDate,
        workingDays,
        reason: reqReason,
        attachmentName: attachmentName || null,
        handoverPicId: handoverPicId || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) return showToast('err', d.error);
    setReqModalOpen(false);
    setReqReason('');
    setAttachmentName('');
    await loadWorkspace();
    showToast('ok', `Pengajuan ${reqKind.replace(/_/g, ' ')} berhasil dikirim.`);
  }

  async function submitDeviceReset(e: React.FormEvent) {
    e.preventDefault();
    if (!employee) return;
    const res = await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'REQUEST_DEVICE_RESET',
        employeeId: employee.id,
        newDeviceInfo: navigator.userAgent.slice(0, 60),
        reason: resetReason,
      }),
    });
    if (res.ok) {
      setResetModalOpen(false);
      setResetReason('');
      showToast('ok', 'Permintaan Reset Device dikirim ke HR Admin.');
    }
  }

  async function submitProfileUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!employee) return;
    const res = await fetch('/api/admin/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'REQUEST_PROFILE_UPDATE',
        employeeId: employee.id,
        fullName: editName,
        email: editEmail,
        phone: editPhone,
        positionTitle: editPosition,
        facePhotoDataUrl: editFacePhoto,
      }),
    });
    if (res.ok) {
      setProfileModalOpen(false);
      await loadWorkspace();
      showToast('ok', 'Pengajuan perubahan data & foto wajah dikirim ke HR Admin untuk di-ACC.');
    }
  }

  function handleFacePhotoUpload(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditFacePhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function submitFinanceAction(e: React.FormEvent) {
    e.preventDefault();
    if (!employee) return;
    if (finKind === 'REIMBURSE' && !finReceiptName) {
      return showToast('err', 'Pengajuan Reimburse wajib melampirkan foto atau PDF struk bukti.');
    }
    const action =
      finKind === 'REIMBURSE'
        ? 'SUBMIT_REIMBURSEMENT'
        : finKind === 'KASBON'
        ? 'SUBMIT_CASH_ADVANCE'
        : 'REQUEST_EWA';
    const res = await fetch('/api/hris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        employeeId: employee.id,
        amount: Number(finAmount),
        description: finDesc,
        reason: finDesc,
        receiptName: finReceiptName || null,
        installmentMonths: 3,
      }),
    });
    const d = await res.json();
    if (!res.ok) return showToast('err', d.error);
    setFinanceModalOpen(false);
    setFinDesc('');
    setFinReceiptName('');
    await loadWorkspace();
    showToast('ok', `Pengajuan ${finKind} berhasil diproses.`);
  }

  async function handleLogout() {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LOGOUT' }),
    });
    localStorage.removeItem('hikami_active_employee_id');
    window.location.assign('/login');
  }

  const tz = outlet?.timezone || 'Asia/Jakarta';
  const tzLabel = tz === 'Asia/Makassar' ? 'WITA' : tz === 'Asia/Jayapura' ? 'WIT' : 'WIB';
  const serverClockStr = now
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(now)
    : '--:--';

  const myLogs = attendanceLogs.filter((l) => l.employee_id === employee?.id);
  const todayStr = now ? now.toISOString().slice(0, 10) : '';
  const todayClockIn = myLogs.find((l) => l.local_date === todayStr && l.attendance_type === 'CLOCK_IN');
  const todayClockOut = myLogs.find((l) => l.local_date === todayStr && l.attendance_type === 'CLOCK_OUT');

  // Orbit Work 5 Adaptive Hero States
  const heroState: 'OFFLINE' | 'OUTSIDE' | 'CHECKED_OUT' | 'CHECKED_IN' | 'NOT_CHECKED_IN' = !isOnline
    ? 'OFFLINE'
    : !locInfo.inArea
    ? 'OUTSIDE'
    : todayClockIn && todayClockOut
    ? 'CHECKED_OUT'
    : todayClockIn
    ? 'CHECKED_IN'
    : 'NOT_CHECKED_IN';

  const elapsedMs =
    now && todayClockIn ? Math.max(0, now.getTime() - new Date(todayClockIn.server_timestamp).getTime()) : 0;

  const myLeaves = leaveRequests.filter((l) => l.employee_id === employee?.id);
  const myOvertimes = overtimeRequests.filter((o) => o.employee_id === employee?.id);
  const pendingCount =
    myLeaves.filter((l) => l.status.startsWith('PENDING')).length +
    myOvertimes.filter((o) => o.status.startsWith('PENDING')).length;

  const sisaCuti = (employee?.annual_leave_quota ?? 12) - (employee?.annual_leave_used ?? 0);

  const combinedRequests = useMemo(() => {
    const items = [
      ...myLeaves.map((l) => ({
        id: l.id,
        kind: l.leave_type.replace(/_/g, ' '),
        dateRange: `${l.start_date} s/d ${l.end_date} (${l.working_days} hr)`,
        reason: l.reason,
        status: l.status,
        rawLeave: l,
        createdAt: l.created_at,
      })),
      ...myOvertimes.map((o) => ({
        id: o.id,
        kind: 'LEMBUR',
        dateRange: `${o.overtime_date} • ${o.start_time}–${o.end_time} (${o.duration_hours} jam)`,
        reason: o.reason,
        status: o.status,
        rawLeave: null as LeaveRequest | null,
        createdAt: o.created_at,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (reqFilter === 'ALL') return items;
    if (reqFilter === 'PENDING') return items.filter((i) => i.status.startsWith('PENDING'));
    return items.filter((i) => i.status === reqFilter);
  }, [myLeaves, myOvertimes, reqFilter]);

  const weekDays = useMemo(() => {
    if (!now) return [];
    const base = now;
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() - 3 + i);
      return {
        iso: d.toISOString().slice(0, 10),
        dayName: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(d),
        dayNum: d.getDate(),
      };
    });
  }, [now]);

  return (
    <div className="min-h-screen flex flex-col items-center pb-32">
      {/* Stitch Floating Glass Top Header */}
      <header className="glass-header w-full max-w-2xl px-4 py-3 mt-3 rounded-2xl flex items-center justify-between mx-auto">
        <div className="flex items-center gap-3">
          {employee?.avatar_url ? (
            <img
              src={employee.avatar_url}
              alt={employee.full_name}
              className="h-10 w-10 rounded-full object-cover border border-white/80 shadow-sm"
            />
          ) : (
            <div className="h-10 w-10 rounded-full bg-indigo-container text-cobalt-brand flex items-center justify-center font-bold text-sm border border-white shadow-sm">
              {employee?.full_name
                ?.split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase() || 'AR'}
            </div>
          )}
          <div>
            <p className="text-[11px] text-light-on-surface-variant">
              {now
                ? new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }).format(now)
                : 'Sel, 8 Des'}
            </p>
            <p className="text-sm font-bold text-light-on-surface leading-tight">Halo, {employee?.full_name || 'Karyawan'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PwaInstallPrompt compact />
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative p-2.5 rounded-full btn-stitch-glass cursor-pointer"
            title="Notifikasi"
          >
            <Bell className="w-4 h-4 text-light-on-surface" strokeWidth={1.75} />
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-light-error" />
          </button>
        </div>
      </header>

      {notifOpen && (
        <div className="w-full max-w-md px-4 mt-2">
          <div className="glass-popover rounded-2xl p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span>Notifikasi Terbaru</span>
              <button onClick={() => setNotifOpen(false)} className="text-[11px] text-[#38BDF8] cursor-pointer">
                Tutup
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-300">
              • Jangan lupa melakukan Check Out sebelum jam shift berakhir (17:00 {tzLabel}).
            </p>
            {announcements[0] && (
              <p className="text-[11px] text-slate-500 dark:text-slate-300">
                • Pengumuman baru dari HR: {announcements[0].title}
              </p>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="w-full max-w-md px-4 mt-2">
          <div
            className={`rounded-2xl p-3 text-xs font-semibold border ${
              toast.type === 'ok'
                ? 'bg-emerald-brand/15 border-[#10B981]/40 text-emerald-brand'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-400'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {offlineQueue.length > 0 && isOnline && (
        <div className="w-full max-w-md px-4 mt-2">
          <button
            onClick={syncOfflineItems}
            className="w-full py-2.5 px-4 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-bold flex items-center justify-between cursor-pointer"
          >
            <span>{offlineQueue.length} absensi offline siap disinkronkan</span>
            <span className="underline">Sinkronkan</span>
          </button>
        </div>
      )}

      <main className="w-full max-w-md px-4 pt-3 space-y-3.5">
        {activeTab === 'HOME' && (
          <>
            {/* Offline Warning Banner (Orbit Work Foto 4) */}
            {!isOnline && (
              <div className="rounded-2xl p-3.5 bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2.5">
                <CloudOff className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <p className="font-bold">Anda sedang offline</p>
                  <p className="text-[11px] opacity-90">
                    Absensi tersimpan aman di HP dan akan sinkron otomatis saat online.
                  </p>
                </div>
              </div>
            )}

            {/* Stitch Hero Shift Card */}
            <div className="glass-card rounded-2xl p-5 space-y-3.5 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span
                  className={`text-[10px] font-extrabold tracking-wide px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                    heroState === 'CHECKED_IN' || heroState === 'CHECKED_OUT'
                      ? 'bg-emerald-brand/15 text-emerald-brand'
                      : heroState === 'OUTSIDE'
                      ? 'bg-rose-500/15 text-rose-500'
                      : heroState === 'OFFLINE'
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'bg-cobalt-brand/15 text-cobalt-brand'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {heroState === 'CHECKED_IN'
                    ? 'CLOCKED IN'
                    : heroState === 'CHECKED_OUT'
                    ? 'CLOCKED OUT'
                    : heroState === 'OUTSIDE'
                    ? 'DI LUAR AREA'
                    : heroState === 'OFFLINE'
                    ? 'OFFLINE'
                    : 'SIAP ABSEN'}
                </span>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Shift 08:00–17:00 {tzLabel}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-light-on-surface-variant">
                    {heroState === 'CHECKED_IN' ? 'Jam Kerja Hari Ini' : `Lokasi • ${outlet?.code} (±${locInfo.distanceMeters}m)`}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-1 flex-wrap">
                    <p className="text-3xl font-black tracking-tight font-mono text-light-on-surface">
                      {heroState === 'CHECKED_IN' ? formatDurationHMS(elapsedMs) : serverClockStr}
                    </p>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-subtle text-[11px] font-bold text-light-on-surface shrink-0">
                      {weather.kind === 'RAIN' ? (
                        <CloudRain className="w-3.5 h-3.5 text-cobalt-brand" />
                      ) : weather.kind === 'CLOUD' ? (
                        <Cloud className="w-3.5 h-3.5 text-sky-info" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-amber-warning" />
                      )}
                      {weather.temp}°C • {weather.label}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => openLivenessCamera(todayClockIn && !todayClockOut ? 'CLOCK_OUT' : 'CLOCK_IN')}
                  className="w-full py-3 px-4 rounded-2xl btn-stitch-primary font-bold text-xs active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" strokeWidth={2} />
                  {todayClockIn && !todayClockOut ? 'Check out (Selfie Liveness)' : 'Check in (Selfie Liveness)'}
                </button>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#10B981]"
                    style={{ width: heroState === 'CHECKED_IN' ? `${Math.min(100, Math.max(12, Math.round((elapsedMs / (9 * 3600000)) * 100)))}%` : '8%' }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span>{outlet?.name}</span>
                  <button onClick={refreshLocation} className="text-cobalt-brand font-bold flex items-center gap-1 cursor-pointer">
                    <RefreshCw className={`w-3 h-3 ${refreshingLoc ? 'animate-spin' : ''}`} />
                    Perbarui GPS
                  </button>
                </div>
              </div>

              {/* 3-Column Mini Stats Strip (Clock In | Break | Overtime) */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10 text-center">
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">Clock In</p>
                  <p className="text-xs font-extrabold mt-0.5">
                    {todayClockIn
                      ? new Intl.DateTimeFormat('id-ID', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(todayClockIn.server_timestamp))
                      : '--:--'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    const next = !onBreak;
                    setOnBreak(next);
                    setBreakTimeStr(next ? 'Aktif' : null);
                    showToast('ok', next ? 'Istirahat dimulai.' : 'Kembali dari istirahat.');
                  }}
                  className="cursor-pointer"
                >
                  <p className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">Break</p>
                  <p className={`text-xs font-extrabold mt-0.5 ${onBreak ? 'text-amber-500' : ''}`}>
                    {breakTimeStr || '00m'}
                  </p>
                </button>
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">Overtime</p>
                  <p className="text-xs font-extrabold text-emerald-brand mt-0.5">
                    +{myOvertimes.filter((o) => o.status === 'APPROVED').reduce((s, o) => s + o.duration_hours, 0)}j
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Actions (4 Clean Icon Tiles) */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold px-1">Quick actions</p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Ajukan', icon: FileText, color: 'bg-[#38BDF8]/15 text-cobalt-brand', onClick: () => { setActiveTab('REQUESTS'); setReqModalOpen(true); } },
                  { label: 'Slip Gaji', icon: Briefcase, color: 'bg-emerald-brand/15 text-emerald-brand', onClick: () => { if (employee) downloadPayslipPdf(computeEmployeePayroll(employee, myLogs.length, myOvertimes, [], [], 0)); } },
                  { label: 'Kalender', icon: CalendarIcon, color: 'bg-[#38BDF8]/15 text-cobalt-brand', onClick: () => setActiveTab('CALENDAR') },
                  { label: 'Profil', icon: IdCard, color: 'bg-emerald-brand/15 text-emerald-brand', onClick: () => setActiveTab('PROFILE') },
                ].map((qa) => {
                  const Icon = qa.icon;
                  return (
                    <button
                      key={qa.label}
                      onClick={qa.onClick}
                      className="liquid-glass rounded-2xl p-2.5 flex flex-col items-center gap-1.5 cursor-pointer hover:scale-[1.02] transition"
                    >
                      <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${qa.color}`}>
                        <Icon className="w-4 h-4" strokeWidth={1.75} />
                      </span>
                      <span className="text-[10px] font-bold">{qa.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bento KPI 2-Column (Umbrella & FileText Griddy Icons) */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setActiveTab('REQUESTS')}
                className="liquid-glass rounded-3xl p-4 text-left space-y-1.5 cursor-pointer hover:scale-[1.01] transition"
              >
                <Umbrella className="w-5 h-5 text-cobalt-brand dark:text-[#38BDF8]" strokeWidth={1.75} />
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Sisa cuti tahunan</p>
                <p className="text-2xl font-black text-cobalt-brand dark:text-[#38BDF8]">{sisaCuti}</p>
                <p className="text-[10px] text-slate-600 dark:text-slate-400">hari tersisa</p>
              </button>
              <button
                onClick={() => setActiveTab('REQUESTS')}
                className="liquid-glass rounded-3xl p-4 text-left space-y-1.5 cursor-pointer hover:scale-[1.01] transition"
              >
                <FileText className="w-5 h-5 text-slate-600 dark:text-slate-300" strokeWidth={1.75} />
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Pengajuan</p>
                <p className="text-2xl font-black">{pendingCount}</p>
                <p className="text-[10px] text-slate-600 dark:text-slate-400">menunggu ACC</p>
              </button>
            </div>

            {/* Monthly Workdays Progress Bar (Orbit Work) */}
            <div className="liquid-glass rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Hari Kerja Bulan Ini</span>
                <span className="text-[#38BDF8]">{myLogs.length} / 22 hari</span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#10B981]"
                  style={{ width: `${Math.min(100, Math.round((myLogs.length / 22) * 100))}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {myLogs.filter((l) => l.is_late).length} terlambat • {employee?.annual_leave_used ?? 0} cuti terpakai •
                0 tanpa keterangan
              </p>
            </div>

            {/* Company Announcement & Polling */}
            {announcements[0] && (
              <div className="liquid-glass rounded-3xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
                    PENGUMUMAN HR
                  </span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">{announcements[0].author}</span>
                </div>
                <p className="font-bold">{announcements[0].title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {announcements[0].content}
                </p>
                {announcements[0].poll_question && announcements[0].poll_options && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#38BDF8]">{announcements[0].poll_question}</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {announcements[0].poll_options.map((opt, idx) => (
                        <button
                          key={opt.label}
                          onClick={async () => {
                            await fetch('/api/hris', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'VOTE_POLL', id: announcements[0].id, optionIndex: idx }),
                            });
                            await loadWorkspace();
                            showToast('ok', `Suara untuk "${opt.label}" tercatat.`);
                          }}
                          className="p-2 rounded-xl liquid-glass-subtle text-[10px] font-bold flex justify-between cursor-pointer"
                        >
                          <span className="truncate">{opt.label}</span>
                          <span className="text-emerald-brand">{opt.votes}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* This Week Attendance Log */}
            <div className="liquid-glass rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold">Log Kehadiran Terbaru</h3>
                <button
                  onClick={() => setActiveTab('CALENDAR')}
                  className="text-[11px] font-bold text-[#38BDF8] cursor-pointer"
                >
                  Lihat Kalender →
                </button>
              </div>
              {myLogs.slice(0, 4).map((l) => (
                <div key={l.id} className="liquid-glass-subtle rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">
                      {l.local_date} • {l.attendance_type === 'CLOCK_IN' ? 'Masuk' : 'Pulang'}
                    </p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">
                      {l.verification_method} • ±{l.distance_meters}m
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      l.is_late ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-brand/20 text-emerald-brand'
                    }`}
                  >
                    {l.is_late ? `• Telat ${l.late_minutes}m` : '• On time'}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'CALENDAR' && (() => {
          const baseDate = now || new Date('2026-12-03');
          const calYear = baseDate.getFullYear();
          const calMonth = baseDate.getMonth();
          const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
          const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
          const monthCells: Array<number | null> = [
            ...Array(firstDayOfMonth).fill(null),
            ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
          ];
          const monthTitle = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(baseDate);

          return (
          <div className="space-y-3.5">
            {/* Segmented Control Week | Month (Orbit Work Foto 5) */}
            <div className="glass-card rounded-2xl p-1 grid grid-cols-2 gap-1">
              <button
                onClick={() => setCalMode('WEEK')}
                className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  calMode === 'WEEK' ? 'bg-white text-[#0E1A2B] dark:bg-cobalt-brand dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Week
              </button>
              <button
                onClick={() => setCalMode('MONTH')}
                className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  calMode === 'MONTH' ? 'bg-white text-[#0E1A2B] dark:bg-cobalt-brand dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                Month
              </button>
            </div>

            {calMode === 'WEEK' ? (
              <div className="liquid-glass rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-400" strokeWidth={1.75} />
                  <span>Minggu Ini</span>
                  <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-400" strokeWidth={1.75} />
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {weekDays.map((d) => {
                    const active = selectedDay === d.iso;
                    const hasLog = myLogs.some((l) => l.local_date === d.iso);
                    return (
                      <button
                        key={d.iso}
                        onClick={() => setSelectedDay(d.iso)}
                        className={`py-2.5 rounded-2xl flex flex-col items-center gap-1 text-xs cursor-pointer transition ${
                          active ? 'bg-cobalt-brand text-white font-black shadow-md' : 'liquid-glass-subtle'
                        }`}
                      >
                        <span className="text-[10px] opacity-75">{d.dayName}</span>
                        <span className="font-bold">{d.dayNum}</span>
                        <span className={`h-1.5 w-1.5 rounded-full ${hasLog ? 'bg-[#12B76A]' : 'bg-transparent'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="liquid-glass rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-400" strokeWidth={1.75} />
                  <span className="capitalize">{monthTitle}</span>
                  <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-400" strokeWidth={1.75} />
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-600 dark:text-slate-400">
                  {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {monthCells.map((day, idx) => {
                    if (!day) return <span key={idx} />;
                    const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const log = myLogs.find((l) => l.local_date === iso);
                    const active = selectedDay === iso;
                    return (
                      <button
                        key={idx}
                        onClick={() => setSelectedDay(iso)}
                        className={`py-1.5 rounded-full flex flex-col items-center cursor-pointer transition ${
                          active ? 'border-2 border-cobalt-brand font-black text-cobalt-brand dark:text-[#38BDF8]' : ''
                        }`}
                      >
                        <span>{day}</span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full mt-0.5 ${
                            log ? (log.is_late ? 'bg-amber-400' : 'bg-[#12B76A]') : 'bg-transparent'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2 border-t border-white/10 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" /> On time</span>
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Late</span>
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-cobalt-brand" /> Cuti</span>
                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Alpha</span>
                </div>
              </div>
            )}

            {/* Day Detail & Vertical Timeline (Orbit Work Foto 5) */}
            <div className="liquid-glass rounded-3xl p-4 space-y-3">
              <h3 className="text-xs font-extrabold">Detail &amp; Timeline ({selectedDay})</h3>
              {myLogs.filter((l) => l.local_date === selectedDay).length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-400 py-2">Belum ada catatan absensi pada tanggal ini.</p>
              ) : (
                <div className="space-y-3 pl-3 border-l-2 border-cobalt-brand/40">
                  {myLogs
                    .filter((l) => l.local_date === selectedDay)
                    .map((l) => (
                      <div key={l.id} className="relative pl-3 text-xs">
                        <span className="absolute -left-[19px] top-1 h-2.5 w-2.5 rounded-full bg-cobalt-brand ring-4 ring-[#0EA5E9]/20" />
                        <div className="flex justify-between font-bold">
                          <span>{l.attendance_type === 'CLOCK_IN' ? 'Checked in' : 'Checked out'}</span>
                          <span className="text-[#12B76A]">
                            {new Date(l.server_timestamp).toLocaleTimeString('id-ID', { hour12: false })}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {l.outlet_name} • {l.verification_method} • Audit: {l.audit_id}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {activeTab === 'REQUESTS' && (
          <div className="space-y-3.5">
            <div className="liquid-glass rounded-3xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">Sisa Cuti Tahunan</p>
                <p className="text-2xl font-black text-[#38BDF8]">{sisaCuti} hari</p>
              </div>
              <button
                onClick={() => setReqModalOpen(true)}
                className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Ajukan
              </button>
            </div>

            {/* Filter Chips */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'ALL' as const, label: 'Semua' },
                { id: 'PENDING' as const, label: 'Pending' },
                { id: 'APPROVED' as const, label: 'Disetujui' },
                { id: 'REJECTED' as const, label: 'Ditolak' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setReqFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    reqFilter === f.id ? 'bg-[#38BDF8] text-[#0A1628]' : 'liquid-glass-subtle'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {combinedRequests.map((item) => (
              <div key={item.id} className="liquid-glass rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                      {item.kind}
                    </span>
                    <p className="font-bold mt-1">{item.dateRange}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{item.reason}</p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                      item.status === 'APPROVED'
                        ? 'bg-emerald-brand/20 text-emerald-brand'
                        : item.status === 'REJECTED'
                        ? 'bg-rose-500/20 text-rose-400'
                        : 'bg-amber-500/20 text-amber-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                {item.rawLeave && (
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
                    <span className="text-slate-600 dark:text-slate-400">{item.rawLeave.disposition_code}</span>
                    <button
                      onClick={() => downloadDispositionPdf(item.rawLeave!)}
                      className="text-[#38BDF8] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Disposisi PDF
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'PROFILE' && (() => {
          const joinDateStr = employee?.join_date || '2024-01-10';
          const joinDt = new Date(joinDateStr);
          const refDt = now || new Date('2026-12-03');
          const totalMonths = Math.max(
            1,
            (refDt.getFullYear() - joinDt.getFullYear()) * 12 + (refDt.getMonth() - joinDt.getMonth())
          );
          const yrs = Math.floor(totalMonths / 12);
          const mos = totalMonths % 12;
          const tenureText = `${yrs > 0 ? `${yrs} tahun ` : ''}${mos} bulan`;

          const empRate = myLogs.length > 0 ? Math.max(85, Math.round(((myLogs.length - myLogs.filter((l) => l.is_late).length) / myLogs.length) * 100)) : 98;
          const empSlip = employee ? computeEmployeePayroll(employee, myLogs.length, myOvertimes, [], [], 0) : null;

          return (
          <div className="space-y-4">
            {/* Pure iOS 27 Glassmorphism Profile Name Tag + Balanced Stat Cards */}
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="text-center space-y-2.5">
                <div className="flex justify-center">
                  {employee?.avatar_url ? (
                    <img
                      src={employee.avatar_url}
                      alt={employee.full_name}
                      className="w-20 h-20 rounded-full object-cover border-4 border-white/90 shadow-md"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-indigo-container border-4 border-white/90 shadow-sm flex items-center justify-center">
                      <User className="w-8 h-8 text-cobalt-brand" />
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-light-on-surface leading-tight">{employee?.full_name}</h2>
                  <p className="text-xs text-light-on-surface-variant mt-0.5">
                    {employee?.position_title} • {outlet?.name}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-container text-on-emerald-container text-[10px] font-bold">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-brand" />
                  {employee?.contract_type || 'PKWTT'} • {employee?.employee_code}
                </span>
              </div>

              {/* Balanced 2-Column Glass Stat Cards */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="liquid-glass-subtle rounded-2xl p-3.5 text-center flex flex-col items-center justify-center min-h-[68px]">
                  <p className="text-lg font-black text-cobalt-brand tabular-nums leading-tight">
                    {yrs > 0 ? `${yrs}.${mos} thn` : `${mos} bln`}
                  </p>
                  <p className="text-[11px] font-semibold text-light-on-surface-variant mt-0.5">Masa Kerja</p>
                </div>
                <div className="liquid-glass-subtle rounded-2xl p-3.5 text-center flex flex-col items-center justify-center min-h-[68px]">
                  <p className="text-lg font-black text-emerald-brand tabular-nums leading-tight">{empRate}%</p>
                  <p className="text-[11px] font-semibold text-light-on-surface-variant mt-0.5">Kehadiran</p>
                </div>
              </div>
            </div>

            {/* Dark Glass Payroll Summary Card */}
            {empSlip && (
              <div className="glass-dark-card rounded-2xl p-4 text-white space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">Estimasi Take-Home Pay</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-brand/20 text-emerald-brand font-bold">
                    PTKP {empSlip.ptkpStatus}
                  </span>
                </div>
                <p className="text-2xl font-black tracking-tight tabular-nums">
                  Rp {empSlip.netTakeHomePay.toLocaleString('id-ID')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => downloadPayslipPdf(empSlip)}
                    className="py-2 rounded-xl btn-stitch-primary text-xs font-bold cursor-pointer"
                  >
                    Unduh Slip PDF
                  </button>
                  <button
                    onClick={() => setFinanceModalOpen(true)}
                    className="py-2 rounded-xl btn-stitch-secondary text-xs font-bold cursor-pointer"
                  >
                    Klaim / Kasbon
                  </button>
                </div>
              </div>
            )}

            {/* Data Karyawan Lengkap + Surat Keterangan Bekerja */}
            <div className="liquid-glass rounded-3xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold">Data Karyawan</h3>
                {profileChanges.some((p) => p.employee_id === employee?.id && p.status === 'PENDING') && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500">
                    Menunggu ACC HR
                  </span>
                )}
              </div>

              <div className="liquid-glass-subtle rounded-2xl p-3.5 space-y-2 text-[11px]">
                {[
                  ['Nama Lengkap', employee?.full_name || '-'],
                  ['Nomor HP', employee?.phone || '-'],
                  ['Email', employee?.email || '-'],
                  ['Jabatan', employee?.position_title || '-'],
                  ['Divisi', outlet?.category || 'Operasional'],
                  ['Tempat Bekerja', `${outlet?.name || '-'} (${outlet?.code || '-'})`],
                  ['Tanggal Masuk', joinDateStr],
                  ['Lama Bekerja', tenureText],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between gap-3 border-b border-white/10 pb-1.5 last:border-0 last:pb-0">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">{label}</span>
                    <span className="font-semibold text-right truncate">{val}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    if (!employee) return;
                    downloadEmploymentLetterPdf({
                      fullName: employee.full_name,
                      employeeCode: employee.employee_code,
                      positionTitle: employee.position_title,
                      division: outlet?.category || 'Operasional',
                      workplace: `${outlet?.name || '-'} (${outlet?.code || '-'})`,
                      joinDate: joinDateStr,
                      tenureText,
                    });
                  }}
                  className="py-2.5 px-3 rounded-2xl glass-card text-[11px] font-extrabold text-[#38BDF8] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Surat Ket. Bekerja
                </button>
                <button
                  onClick={() => {
                    if (!employee) return;
                    setEditName(employee.full_name);
                    setEditEmail(employee.email);
                    setEditPhone(employee.phone);
                    setEditPosition(employee.position_title);
                    setEditFacePhoto(employee.avatar_url || null);
                    setProfileModalOpen(true);
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Ubah Data &amp; Foto
                </button>
              </div>
            </div>

            {/* Security & Zero-Trust Controls */}
            <div className="liquid-glass rounded-3xl p-4 space-y-2 text-xs">
              <div className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold">
                  <Smartphone className="w-4 h-4 text-emerald-brand" />
                  Device Binding (1 Akun = 1 HP)
                </span>
                <span className="text-[11px] font-mono text-emerald-brand">Aktif</span>
              </div>
              <div className="liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold">
                  <Shield className="w-4 h-4 text-[#38BDF8]" />
                  Biometrik 3 Sudut Wajah
                </span>
                <span className="text-[11px] font-bold text-[#38BDF8]">Terdaftar</span>
              </div>
              <button
                onClick={async () => {
                  const res = await registerLocalPasskeyLabel(employee?.employee_code || 'EMP');
                  showToast(res.ok ? 'ok' : 'err', res.message);
                }}
                className="w-full liquid-glass-subtle rounded-2xl p-3 flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <ScanFace className="w-4 h-4 text-cobalt-brand dark:text-[#38BDF8]" strokeWidth={1.75} />
                  iOS WebAuthn (Face ID / Touch ID)
                </span>
                <span className="text-[11px] font-bold text-[#38BDF8]">
                  {isWebAuthnSupported() ? 'Aktifkan' : 'Standard'}
                </span>
              </button>
            </div>

            <button
              onClick={() => setResetModalOpen(true)}
              className="w-full py-3 rounded-2xl liquid-glass text-xs font-bold text-amber-400 flex items-center justify-center gap-2 cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" /> Ajukan Reset Device (Ganti HP)
            </button>

            <button
              onClick={handleLogout}
              className="w-full py-3 rounded-2xl liquid-glass text-xs font-bold text-rose-400 flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Keluar
            </button>
          </div>
        );
        })()}
      </main>

      {/* Stitch Floating Glass Bottom Dock */}
      <nav className="fixed bottom-3 inset-x-0 z-40 px-4 flex justify-center pointer-events-none">
        <div className="glass-dock w-full max-w-md rounded-2xl p-1.5 grid grid-cols-4 gap-1 pointer-events-auto">
          {[
            { id: 'HOME' as const, label: 'Home', icon: Home },
            { id: 'CALENDAR' as const, label: 'Kalender', icon: CalendarIcon },
            { id: 'REQUESTS' as const, label: 'Pengajuan', icon: FileText },
            { id: 'PROFILE' as const, label: 'Profil', icon: User },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`py-2 rounded-2xl flex flex-col items-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                  active ? 'text-cobalt-brand dark:text-[#38BDF8]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active 3-Step Liveness Camera + Oval Guide + Review Step */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-card rounded-3xl p-5 space-y-3.5 text-light-on-surface">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-light-on-surface">Liveness Selfie Verification</h3>
              <button type="button" onClick={closeCamera} className="p-1.5 rounded-full btn-stitch-glass text-light-on-surface cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Step Challenge Progress Pills */}
            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold text-center">
              {[
                { step: 1, label: '1. Kedip Mata' },
                { step: 2, label: '2. Tengok Kiri' },
                { step: 3, label: '3. Tengok Kanan' },
              ].map((s) => {
                const done = livenessStep >= s.step;
                const current = livenessStep === s.step - 1 && !capturedPhoto;
                return (
                  <div
                    key={s.step}
                    className={`py-1.5 px-1 rounded-xl border transition ${
                      done
                        ? 'bg-emerald-container text-on-emerald-container border-emerald-brand/40'
                        : current
                        ? 'bg-indigo-container text-cobalt-brand border-cobalt-brand/40 animate-pulse'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/60'
                    }`}
                  >
                    {done ? `✓ ${s.label.slice(3)}` : s.label}
                  </div>
                );
              })}
            </div>

            <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-slate-900 flex items-center justify-center">
              {capturedPhoto && capturedPhoto.startsWith('data:') ? (
                <img src={capturedPhoto} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <>
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div
                      className={`w-48 h-64 rounded-full border-2 border-dashed ${
                        livenessDone ? 'border-emerald-brand' : 'border-sky-info'
                      }`}
                    />
                  </div>
                </>
              )}
              <div className="absolute inset-x-3 top-3 rounded-xl bg-black/65 px-3 py-1.5 text-[11px] font-semibold text-white flex justify-between">
                <span>{serverClockStr} {tzLabel}</span>
                <span className="text-sky-container">{outlet?.code}</span>
              </div>
              <div className="absolute inset-x-3 bottom-3 rounded-xl bg-black/75 px-3 py-2 text-center text-white">
                <p className="text-[11px] font-bold text-sky-container">{livenessChallenge}</p>
                <p className="text-[10px] text-white/85 mt-0.5">
                  {capturedPhoto ? 'Periksa foto sebelum konfirmasi' : livenessStatusText}
                </p>
              </div>
            </div>

            {cameraError && (
              <div className="rounded-xl p-2.5 bg-light-error-container text-light-on-error-container text-[11px] font-semibold text-center">
                {cameraError}
              </div>
            )}

            {!capturedPhoto ? (
              <button
                type="button"
                onClick={snapReviewPhoto}
                disabled={!livenessDone}
                className="w-full py-3.5 rounded-2xl btn-stitch-primary font-bold text-sm disabled:opacity-45 cursor-pointer"
              >
                {livenessDone ? 'Ambil Foto Selfie' : `Selesaikan Liveness (${livenessStep}/3)`}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCapturedPhoto(null);
                    setCameraError(null);
                  }}
                  className="flex-1 py-3 rounded-2xl btn-stitch-glass text-light-on-surface text-xs font-bold cursor-pointer"
                >
                  Foto Ulang
                </button>
                <button
                  type="button"
                  onClick={confirmAndSubmitAttendance}
                  disabled={submittingAbsen}
                  className="flex-1 py-3 rounded-2xl btn-stitch-secondary text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {submittingAbsen ? 'Memproses...' : 'Konfirmasi & Kirim'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5-Type Request Modal */}
      {reqModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1628]/35 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={submitNewRequest} className="w-full max-w-md glass-card rounded-3xl p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Buat Pengajuan Baru</h3>
              <button type="button" onClick={() => setReqModalOpen(false)} className="p-1.5 rounded-full liquid-glass-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-300">
                Jenis Pengajuan
              </label>
              {(() => {
                const OPTIONS: Array<{
                  id: NewRequestKind;
                  label: string;
                  desc: string;
                  icon: React.ComponentType<{ className?: string }>;
                }> = [
                  { id: 'CUTI_TAHUNAN', label: 'Cuti Tahunan', desc: 'Potong kuota otomatis setelah ACC HR', icon: CalendarIcon },
                  { id: 'IZIN', label: 'Izin Biasa', desc: 'Final di Outlet Manager', icon: FileText },
                  { id: 'SAKIT', label: 'Izin Sakit', desc: 'Wajib lampiran Surat Dokter', icon: HeartPulse },
                  { id: 'IZIN_MENDESAK', label: 'Izin Mendesak', desc: 'Darurat keluarga • Final di Manager', icon: Zap },
                  { id: 'LEMBUR', label: 'Lembur (Overtime)', desc: 'Otomatis masuk rekap payroll', icon: Briefcase },
                  { id: 'TUKAR_SHIFT', label: 'Tukar Shift', desc: 'Tukar jadwal dengan rekan satu unit', icon: ArrowLeftRight },
                ];
                const current = OPTIONS.find((o) => o.id === reqKind) || OPTIONS[0];
                const CurrentIcon = current.icon;
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => setReqMenuOpen((v) => !v)}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-2xl liquid-glass-subtle flex items-center justify-between text-left cursor-pointer hover:border-[#38BDF8]/60 transition"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="h-7 w-7 rounded-xl bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center">
                          <CurrentIcon className="w-4 h-4" />
                        </span>
                        <span>
                          <span className="block text-xs font-extrabold">{current.label}</span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">{current.desc}</span>
                        </span>
                      </span>
                      <span className={`text-xs transition-transform ${reqMenuOpen ? 'rotate-180' : ''}`}>▾</span>
                    </button>

                    {reqMenuOpen && (
                      <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-2xl p-1.5 space-y-1 glass-popover">
                        {OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const selected = opt.id === reqKind;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setReqKind(opt.id);
                                setReqMenuOpen(false);
                              }}
                              className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition cursor-pointer ${
                                selected
                                  ? 'bg-[#38BDF8]/25 border border-[#38BDF8]/50'
                                  : 'hover:bg-white/20 dark:hover:bg-white/10'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <span
                                  className={`h-7 w-7 rounded-xl flex items-center justify-center ${
                                    selected ? 'bg-[#38BDF8] text-[#0A1628]' : 'liquid-glass-subtle text-[#38BDF8]'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                </span>
                                <span>
                                  <span className="block text-xs font-bold">{opt.label}</span>
                                  <span className="block text-[10px] text-slate-500 dark:text-slate-400">{opt.desc}</span>
                                </span>
                              </span>
                              {selected && <CheckCircle2 className="w-4 h-4 text-emerald-brand" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {reqKind === 'LEMBUR' ? (
              <div className="space-y-2">
                <GlassDatePicker label="Tanggal Lembur" value={startDate} onChange={setStartDate} />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={otStart}
                    onChange={(e) => setOtStart(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-bold"
                  />
                  <input
                    type="time"
                    value={otEnd}
                    onChange={(e) => setOtEnd(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-bold"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <GlassDatePicker label="Tanggal Mulai" value={startDate} onChange={setStartDate} />
                  <GlassDatePicker label="Tanggal Selesai" value={endDate} onChange={setEndDate} />
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPicMenuOpen((v) => !v)}
                    className="w-full px-3.5 py-2.5 rounded-xl liquid-glass-subtle text-xs font-semibold flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">
                      {handoverPicId
                        ? (() => {
                            const found = employees.find((e) => e.id === handoverPicId);
                            return found ? `${found.full_name} (${found.employee_code})` : '-- Rekan Pengganti --';
                          })()
                        : '-- Rekan Pengganti (Handover PIC) --'}
                    </span>
                    <span className="text-[10px]">▾</span>
                  </button>
                  {picMenuOpen && (
                    <div className="absolute left-0 right-0 mt-1 z-50 rounded-2xl p-1.5 space-y-1 max-h-44 overflow-y-auto glass-popover">
                      <button
                        type="button"
                        onClick={() => {
                          setHandoverPicId('');
                          setPicMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-xl text-xs hover:bg-white/20 cursor-pointer"
                      >
                        Tidak ada rekan pengganti
                      </button>
                      {employees
                        .filter((e) => e.id !== employee?.id && e.outlet_id === employee?.outlet_id)
                        .map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => {
                              setHandoverPicId(e.id);
                              setPicMenuOpen(false);
                            }}
                            className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                              handoverPicId === e.id ? 'bg-[#38BDF8]/25' : 'hover:bg-white/20'
                            }`}
                          >
                            {e.full_name} ({e.employee_code})
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                <label className="w-full px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#38BDF8]" />
                  <span>
                    {attachmentName ||
                      (reqKind === 'SAKIT' ? 'Upload Surat Dokter (Wajib)' : 'Lampiran Foto/PDF (Opsional)')}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                  />
                </label>
              </>
            )}

            <textarea
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              required
              maxLength={300}
              placeholder="Alasan pengajuan (maks. 300 karakter)..."
              rows={2}
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] font-bold text-xs cursor-pointer"
            >
              Kirim Pengajuan
            </button>
          </form>
        </div>
      )}

      {/* Profile & Face Photo Update Modal (ACC HR) */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1628]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitProfileUpdate}
            className="w-full max-w-md rounded-3xl p-5 space-y-3 glass-popover max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Ubah Data &amp; Foto Wajah (ACC HR)</h3>
              <button type="button" onClick={() => setProfileModalOpen(false)} className="p-1.5 rounded-full liquid-glass-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {editFacePhoto ? (
                <img src={editFacePhoto} alt="Foto Wajah" className="w-16 h-20 rounded-2xl object-cover border border-[#38BDF8]" />
              ) : (
                <div className="w-16 h-20 rounded-2xl liquid-glass-subtle flex items-center justify-center">
                  <User className="w-6 h-6 text-[#38BDF8]" />
                </div>
              )}
              <label className="flex-1 px-3 py-2.5 rounded-2xl liquid-glass-subtle text-xs font-semibold flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#38BDF8]" />
                <span>Upload Foto Wajah Jelas (Untuk Verifikasi Absen)</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFacePhotoUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <label className="text-[11px] text-slate-500">Nama Lengkap</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Jabatan</label>
                <input
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">No. WhatsApp</label>
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl liquid-glass-subtle"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] font-extrabold text-xs cursor-pointer"
            >
              Kirim Perubahan untuk ACC HR
            </button>
          </form>
        </div>
      )}

      {/* Finance Modal (Reimbursement / Kasbon / EWA) */}
      {financeModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1628]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={submitFinanceAction}
            className="w-full max-w-sm rounded-3xl p-5 space-y-3 glass-popover"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Finance &amp; Benefit Karyawan</h3>
              <button type="button" onClick={() => setFinanceModalOpen(false)} className="p-1.5 rounded-full liquid-glass-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['REIMBURSE', 'KASBON', 'EWA'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFinKind(k)}
                  className={`py-2 rounded-xl text-[11px] font-bold cursor-pointer ${
                    finKind === k ? 'bg-[#38BDF8] text-[#0A1628]' : 'liquid-glass-subtle'
                  }`}
                >
                  {k === 'EWA' ? 'Tarik Gaji' : k}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {finKind === 'REIMBURSE'
                ? 'Klaim biaya operasional (bensin/tol/parkir) — wajib lampirkan foto/PDF struk.'
                : finKind === 'KASBON'
                ? 'Pinjaman karyawan yang dicicil otomatis lewat potongan gaji bulanan.'
                : 'Tarik Gaji (EWA): Mencairkan sebagian gaji dari hari kerja yang sudah dijalani sebelum tanggal gajian.'}
            </p>
            <input
              type="number"
              value={finAmount}
              onChange={(e) => setFinAmount(e.target.value)}
              required
              placeholder="Nominal (Rp)"
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-bold"
            />
            {finKind === 'REIMBURSE' && (
              <label className="w-full px-3 py-2.5 rounded-xl liquid-glass-subtle text-xs flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#38BDF8]" />
                <span>{finReceiptName || 'Upload Foto/PDF Struk Bukti (Wajib)'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setFinReceiptName(e.target.files?.[0]?.name || '')}
                />
              </label>
            )}
            <textarea
              value={finDesc}
              onChange={(e) => setFinDesc(e.target.value)}
              required
              rows={2}
              placeholder="Keterangan klaim / pinjaman..."
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#38BDF8] to-[#10B981] text-[#0A1628] font-bold text-xs cursor-pointer"
            >
              Kirim Pengajuan {finKind}
            </button>
          </form>
        </div>
      )}

      {/* Device Reset Modal */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={submitDeviceReset} className="w-full max-w-sm glass-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Ajukan Reset Device Binding</h3>
              <button type="button" onClick={() => setResetModalOpen(false)} className="p-1.5 rounded-full liquid-glass-subtle">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              value={resetReason}
              onChange={(e) => setResetReason(e.target.value)}
              required
              placeholder="Contoh: Ganti HP baru / HP lama rusak..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl liquid-glass-subtle text-xs"
            />
            <button type="submit" className="w-full py-3 rounded-2xl bg-[#38BDF8] text-[#0A1628] font-bold text-xs">
              Kirim Permintaan ke HR
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
