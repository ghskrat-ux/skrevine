/**
 * إعدادات Capacitor لتحويل نفس تطبيق الويب (`dist`) إلى Android و iOS.
 * ملاحظة: لتشغيل أوامر Capacitor محلياً ثبّت:
 * npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android @capacitor/ios @capacitor/preferences
 */
interface SkCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    androidScheme?: string;
    cleartext?: boolean;
  };
  plugins?: {
    SplashScreen?: {
      launchAutoHide?: boolean;
    };
  };
}

const config: SkCapacitorConfig = {
  appId: "com.example.skapp",
  appName: "SkDataTable App",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
