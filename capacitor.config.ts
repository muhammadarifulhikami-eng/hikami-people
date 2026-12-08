import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.hikami.attend',
  appName: 'Hikami Attend',
  webDir: 'out',
  server: {
    // Saat live di Vercel, arahkan ke URL produksi agar API /api/* dan sharp watermarking berjalan di server:
    // url: 'https://attend.hikami.id/app',
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
