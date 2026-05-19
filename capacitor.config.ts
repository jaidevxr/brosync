import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.brosync.app',
  appName: 'Brosync',
  webDir: 'dist',
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
  android: {
    // Allow loading audio from external URLs (Invidious instances)
    allowMixedContent: true,
  },
  server: {
    // Allow all external URLs for audio streaming
    androidScheme: 'https',
  },
};

export default config;
