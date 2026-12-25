export type ScheduleCategory =
  | "Rutinitas"
  | "Domestik"
  | "Pekerjaan"
  | "Lainnya";

export interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  category: ScheduleCategory;
  completed: boolean;
  dateKey?: string;
  alarmEnabled?: boolean;
  reminderTime?: string;
  startTime?: string;
  endTime?: string;
  profileId?: string;
  reminderTriggered?: boolean;
  notificationId?: string | null;
}

export interface Profile {
  id: string;
  name: string;
  isCurrent: boolean;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  avatar?: string;
  biometricsEnabled: boolean;
  smartNotifications: boolean;
  sensor3DActive: boolean;
  encryptionStandard: string;
  securitySessionActive: boolean;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  rememberMe: boolean;
  isLoading: boolean;
}

export interface FinanceData {
  totalBalance: number;
  dailyExpense: number;
  monthlyIncome: number;
  monthlyExpense: number;
  yearlyExpense: number;
  monthName: string;
  dailyBudget: number;
  monthlyBudget: number;
  yearlyBudget: number;
}

export type TabType = "home" | "finance" | "schedule" | "menu";

export type TransactionType = "income" | "expense";

export interface TransactionItem {
  id: string;
  title: string;
  note?: string;
  date: string;
  amount: string;
  balance: string;
  type: TransactionType;
  category?: string;
  rawDate?: string;
  timestamp?: number;
  numericAmount?: number;
  profileId?: string;
  receiptUri?: string;
}

export type PeriodFilterMode = "all" | "day" | "month" | "year";

export interface NotificationItem {
  id: string;
  title?: string;
  body?: string;
  message: string;
  time: string;
  isRead: boolean;
  category?: "schedule" | "budget" | string;
  profileId?: string;
  timestamp?: number;
  meta?: Record<string, any>;
}

// App Info & Changelog Types
export interface ChangelogItem {
  id: string;
  tag: "Fix" | "New" | "Imp" | string;
  description: string;
}

export interface ChangelogSection {
  id: string;
  title: string;
  icon: string;
  items: ChangelogItem[];
}

export interface ChangelogRelease {
  version: string;
  date: string;
  isLatest?: boolean;
  sections: ChangelogSection[];
}

export interface AppAdvantage {
  id: string;
  icon: string;
  title: string;
  description: string;
}

export interface AppFeatureItem {
  id: string;
  title: string;
  icon: string;
}

export interface AppInfoData {
  appName: string;
  version: string;
  releaseDate: string;
  heroSubtitle: string;
  aboutDescription: string;
  advantages: AppAdvantage[];
  features: AppFeatureItem[];
  changelogs: ChangelogRelease[];
}
