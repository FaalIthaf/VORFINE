// Base TypeScript & fallback entry untuk notificationService.
// Metro otomatis memilih:
// - Android/iOS -> notificationService.native.ts (expo-notifications)
// - Web         -> notificationService.web.ts (Web Notification API + banner in-app)
export * from "./notificationService.web";
