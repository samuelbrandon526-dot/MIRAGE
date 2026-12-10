import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.mirage.personalos',
  appName: 'MIRAGE',
  webDir: 'dist',
  android: { allowMixedContent: false },
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_mirage', iconColor: '#2563EB' },
    CapacitorSQLite: { androidIsEncryption: false },
  },
};

export default config;
