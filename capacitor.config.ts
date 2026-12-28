import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mplay.music',
  appName: 'Mplay',
  webDir: 'dist',
  backgroundColor: '#EEF3FC',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#EEF3FC',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
