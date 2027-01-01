import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.queshen.mahjong',
  appName: '雀神茶馆',
  webDir: 'dist',
  backgroundColor: '#0d2b24',
  ios: {
    contentInset: 'always',
    preferredContentMode: 'mobile',
  },
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
};

export default config;
