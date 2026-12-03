import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.agenda.universitaria',
  appName: 'Agenda Universitaria',
  webDir: 'dist',
  // El APK de GitHub es una compilación «debug»: sin esto, cada llamada nativa (con el enlace privado
  // del campus o los tokens de transferencia) quedaría escrita en el registro de Android
  loggingBehavior: 'none',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_agenda',
      iconColor: '#00639B',
    },
  },
};

export default config;
