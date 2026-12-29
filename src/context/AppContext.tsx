import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import {
  FinanceData,
  NotificationItem,
  Profile,
  ScheduleItem,
  TabType,
  TransactionItem,
  TransactionType,
} from "../types";
import {
  getScheduleStartMinutes,
  sortSchedulesByTime,
  sortSchedulesChronologically,
} from "../utils/scheduleUtils";
import { parseAmountToNumber, parseTransactionDate } from "../utils/dateUtils";
import { endPerfTimer, startPerfTimer } from "../utils/perfMonitor";

import { getAccountStorageKey, loadData, saveData, STORAGE_KEYS } from "../utils/storage";
import { useAuth } from "@/features/auth";
import {
  buildBudgetAlertContent,
  cancelAllScheduledNotifications,
  cancelScheduledNotification,
  computeScheduleTriggerDate,
  configureNotifications,
  deleteSupabaseActivity,
  deleteSupabaseTransaction,
  fetchSupabaseActivities,
  fetchSupabaseBudget,
  fetchSupabaseTransactions,
  insertSupabaseActivity,
  insertSupabaseTransaction,
  NOTIFICATION_CHANNELS,
  parseReminderMinutes,
  scheduleLocalNotification,
  setAppBadgeCount,
  showImmediateNotification,
  subscribeNotificationReceived,
  updateSupabaseActivityStatus,
  updateSupabaseTransaction,
  upsertSupabaseBudget,
} from "@/services";
export interface AppContextType {
  // Real-time Time & Synchronization
  currentTime: Date;
  currentTimeStr: string;
  currentLiveDateStr: string;
  currentLiveTimeWithSeconds: string;

  // Schedules
  schedules: ScheduleItem[];
  addSchedule: (item: Omit<ScheduleItem, "id" | "completed">) => void;
  updateSchedule: (id: string, updatedFields: Partial<ScheduleItem>) => void;
  deleteSchedule: (id: string) => void;
  toggleCompleteSchedule: (id: string) => void;

  // Transactions
  transactions: TransactionItem[];
  addTransaction: (item: {
    title: string;
    note?: string;
    amount: number;
    type: TransactionType;
    category?: string;
    date?: string;
    rawDate?: string;
    receiptUri?: string;
  }) => void;
  updateTransaction: (
    id: string,
    updated: {
      title?: string;
      note?: string;
      amount?: number;
      category?: string;
      date?: string;
      receiptUri?: string | null;
    },
  ) => void;
  deleteTransaction: (id: string) => void;
  capturedReceiptUri: string | null;
  setCapturedReceiptUri: (uri: string | null) => void;

  // Calendar Date State
  currentYear: number;
  currentMonth: number; // 0-indexed (8 = September)
  selectedDay: number;
  selectedDateKey: string; // "YYYY-MM-DD"
  formattedSelectedDate: string; // "Jum'at, 18 September 2026"
  setSelectedDay: (day: number) => void;
  selectDateByKey: (dateKey: string) => void;
  prevMonth: () => void;
  nextMonth: () => void;
  monthName: string;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filteredSchedules: ScheduleItem[];

  // Profiles
  profiles: Profile[];
  selectedProfileId: string;
  selectProfile: (id: string) => void;
  addProfile: (name: string) => void;
  deleteProfile: (id: string) => void;
  currentProfile: Profile;
  resetStore: () => void;

  // Finance
  financeData: FinanceData;
  updateFinanceData: (data: Partial<FinanceData>) => void;

  // Notifications
  notifications: NotificationItem[];
  addNotification: (
    item: Omit<NotificationItem, "id" | "time" | "isRead" | "message"> & {
      message?: string;
      time?: string;
    },
  ) => void;
  toggleReadNotification: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;
  hasUnreadNotification: boolean;
  unreadNotificationCount: number;

  // Navigation
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}

const INDONESIAN_DAYS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jum'at",
  "Sabtu",
];

const INDONESIAN_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const INDONESIAN_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export const formatRupiah = (val: number): string => {
  return "Rp " + val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + ",00";
};

const createDefaultFinanceData = (monthName = "September"): FinanceData => ({
  totalBalance: 0,
  dailyExpense: 0,
  monthlyIncome: 0,
  monthlyExpense: 0,
  yearlyExpense: 0,
  monthName,
  dailyBudget: 0,
  monthlyBudget: 0,
  yearlyBudget: 0,
});

const computeFinanceSummaryFromTransactions = (
  txList: TransactionItem[],
  existing: FinanceData,
  referenceDate: Date = new Date(),
): FinanceData => {
  const curDay = referenceDate.getDate();
  const curMonth = referenceDate.getMonth();
  const curYear = referenceDate.getFullYear();

  let totalIncome = 0;
  let totalExpense = 0;
  let dailyExpense = 0;
  let monthlyIncome = 0;
  let monthlyExpense = 0;
  let yearlyExpense = 0;

  for (const tx of txList) {
    const amt = tx.numericAmount ?? parseAmountToNumber(tx.amount);
    const d = parseTransactionDate(tx);
    const sameYear = d.getFullYear() === curYear;
    const sameMonth = sameYear && d.getMonth() === curMonth;
    const sameDay = sameMonth && d.getDate() === curDay;

    if (tx.type === "income") {
      totalIncome += amt;
      if (sameMonth) monthlyIncome += amt;
    } else {
      totalExpense += amt;
      if (sameDay) dailyExpense += amt;
      if (sameMonth) monthlyExpense += amt;
      if (sameYear) yearlyExpense += amt;
    }
  }

  return {
    ...existing,
    monthName: INDONESIAN_MONTHS[curMonth],
    totalBalance: Math.max(0, totalIncome - totalExpense),
    monthlyIncome,
    dailyExpense,
    monthlyExpense,
    yearlyExpense,
  };
};

const MAX_NOTIFICATION_HISTORY = 100;

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  // Navigation State
  const [activeTab, setActiveTab] = useState<TabType>("home");

  // 1. Real-time Clock State (update hanya saat menit/hari berubah agar tidak memicu re-render massal tiap 1 detik)
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  useEffect(() => {
    const syncNow = () => {
      const next = new Date();
      setCurrentTime((prev) =>
        prev.getMinutes() !== next.getMinutes() ||
        prev.getHours() !== next.getHours() ||
        prev.getDate() !== next.getDate() ||
        prev.getMonth() !== next.getMonth() ||
        prev.getFullYear() !== next.getFullYear()
          ? next
          : prev,
      );
    };

    const timer = setInterval(syncNow, 5000);
    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        syncNow();
      }
    });

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        syncNow();
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("focus", syncNow);
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibilityChange);
      }
    }

    return () => {
      clearInterval(timer);
      appStateSub.remove();
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("focus", syncNow);
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", handleVisibilityChange);
        }
      }
    };
  }, []);

  // Track pending deferred timeouts so unmount cleans up cleanly (anti memory leak)
  const pendingTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const timers = pendingTimeoutsRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);


  const formatPad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

  // Derived real-time Indonesian date/time strings
  const currentHours = formatPad(currentTime.getHours());
  const currentMinutes = formatPad(currentTime.getMinutes());
  const currentSeconds = formatPad(currentTime.getSeconds());
  const currentTimeStr = `${currentHours}:${currentMinutes} WIB`;
  const currentLiveTimeWithSeconds = `${currentHours}:${currentMinutes}:${currentSeconds} WIB`;
  const currentLiveDayName = INDONESIAN_DAYS[currentTime.getDay()];
  const currentLiveMonthName = INDONESIAN_MONTHS[currentTime.getMonth()];
  const currentLiveDateStr = `${currentLiveDayName}, ${currentTime.getDate()} ${currentLiveMonthName} ${currentTime.getFullYear()}`;

  // Date State for Calendar Navigation (default to actual today's date)
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDay, setSelectedDayState] = useState<number>(() => new Date().getDate());

  // Search query
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Profiles State (Starts EMPTY for clean isolation per user account - Task 2 & 3)
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");

  // Dynamically sync profile 1 when active user profile changes
  useEffect(() => {
    if (user?.fullName) {
      setProfiles((prev) =>
        prev.map((p) => (p.id === "1" ? { ...p, name: user.fullName } : p))
      );
    }
  }, [user?.fullName]);

  // Isolated State Partitioned by Profile ID
  const [financeByProfile, setFinanceByProfile] = useState<
    Record<string, FinanceData>
  >({});

  const [transactionsByProfile, setTransactionsByProfile] = useState<
    Record<string, TransactionItem[]>
  >({});

  const [capturedReceiptUri, setCapturedReceiptUri] = useState<string | null>(
    null,
  );

  const [schedulesByProfile, setSchedulesByProfile] = useState<
    Record<string, ScheduleItem[]>
  >({});

  const [notificationsByProfile, setNotificationsByProfile] = useState<
    Record<string, NotificationItem[]>
  >({});

  // Persistent tracker of last notified 10% budget threshold per profile & active period
  const [budgetAlertLevelsByProfile, setBudgetAlertLevelsByProfile] = useState<
    Record<string, Record<string, number>>
  >({});
  const budgetAlertLevelsRef = useRef<Record<string, Record<string, number>>>({});

  useEffect(() => {
    budgetAlertLevelsRef.current = budgetAlertLevelsByProfile;
  }, [budgetAlertLevelsByProfile]);

  // Reset store to clear all memory on logout, account switch, or new registration
  const resetStore = useCallback(() => {
    pendingTimeoutsRef.current.forEach((t) => clearTimeout(t));
    pendingTimeoutsRef.current.clear();
    triggeredScheduleAlerts.current.clear();
    cancelAllScheduledNotifications().catch(() => {});

    setProfiles([]);
    setSelectedProfileId("");
    setFinanceByProfile({});
    setTransactionsByProfile({});
    setSchedulesByProfile({});
    setNotificationsByProfile({});
    setBudgetAlertLevelsByProfile({});
    budgetAlertLevelsRef.current = {};
    setSearchQuery("");
  }, []);

  // Account-scoped storage key helper (ensures zero data leakage between accounts)
  const getAccountKey = useCallback(
    (baseKey: string) => {
      const accountIdentifier = user?.id || user?.email || null;
      return getAccountStorageKey(baseKey, accountIdentifier);
    },
    [user?.id, user?.email]
  );

  // Synchronize state and load data strictly scoped to active user
  useEffect(() => {
    let isCancelled = false;

    const syncAccountState = async () => {
      if (!user?.id && !user?.email) {
        // No user logged in -> clear state completely
        resetStore();
        return;
      }

      try {
        startPerfTimer("app_account_sync");
        const accountId = user.id || user.email;
        const profilesKey = getAccountStorageKey(STORAGE_KEYS.PROFILES, accountId);
        const selectedKey = getAccountStorageKey(STORAGE_KEYS.SELECTED_PROFILE, accountId);
        const financeKey = getAccountStorageKey(STORAGE_KEYS.FINANCE, accountId);
        const txKey = getAccountStorageKey(STORAGE_KEYS.TRANSACTIONS, accountId);
        const schedKey = getAccountStorageKey(STORAGE_KEYS.SCHEDULES, accountId);
        const notifsKey = getAccountStorageKey(STORAGE_KEYS.NOTIFICATIONS, accountId);
        const budgetLevelsKey = getAccountStorageKey(STORAGE_KEYS.BUDGET_ALERT_LEVELS, accountId);

        let loadedProfiles = await loadData<Profile[]>(profilesKey, []);
        if (isCancelled) return;

        // Otomatis buat profil default '1' (Pribadi) jika belum ada profil
        if (loadedProfiles.length === 0) {
          const defaultProf: Profile = {
            id: "1",
            name: user.fullName || "Pribadi",
            isCurrent: true,
          };
          loadedProfiles = [defaultProf];
          await saveData(profilesKey, loadedProfiles);
        }

        const loadedSelected = await loadData<string>(selectedKey, "1");
        const loadedFinance = await loadData<Record<string, FinanceData>>(financeKey, {});
        const loadedTx = await loadData<Record<string, TransactionItem[]>>(txKey, {});
        const loadedSched = await loadData<Record<string, ScheduleItem[]>>(schedKey, {});
        const loadedNotifs = await loadData<Record<string, NotificationItem[]>>(notifsKey, {});
        const loadedBudgetLevels = await loadData<Record<string, Record<string, number>>>(budgetLevelsKey, {});

        // Bersihkan data dummy 3.750.000 jika ada, mulai dari saldo 0
        if (!loadedFinance["1"] || loadedFinance["1"].totalBalance === 3750000) {
          const currentMonthName = INDONESIAN_MONTHS[new Date().getMonth()];
          loadedFinance["1"] = createDefaultFinanceData(currentMonthName);
          await saveData(financeKey, loadedFinance);
        }

        // Hapus transaksi sample jika ada
        if (loadedTx["1"]) {
          const filtered = loadedTx["1"].filter(
            (t) => t.id !== "tx-sample-1" && t.id !== "tx-sample-2"
          );
          if (filtered.length !== loadedTx["1"].length) {
            loadedTx["1"] = filtered;
            await saveData(txKey, loadedTx);
          }
        }

        // Modul 4 Step 5: Ambil data dari tabel Supabase milik pengguna aktif (user.id)
        if (user?.id) {
          try {
            const profileId = loadedSelected || "1";
            const supabaseTx = await fetchSupabaseTransactions(user.id);
            if (supabaseTx && supabaseTx.length > 0) {
              const mappedTx: TransactionItem[] = supabaseTx.map((t) => {
                const parsed = parseTransactionDate({ date: t.date });
                return {
                  id: t.id,
                  title: t.title,
                  note: t.description || "",
                  date: t.date,
                  amount: formatRupiah(t.amount),
                  balance: `Saldo: ${(t.balanceAfter || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")},00`,
                  type: t.type,
                  category: t.category,
                  rawDate: parsed.toISOString(),
                  timestamp: parsed.getTime(),
                  numericAmount: t.amount,
                  profileId,
                };
              });

              loadedTx[profileId] = mappedTx;

              // Hitung ulang total saldo & ringkasan keuangan dari transaksi Supabase
              const nowDate = new Date();
              const existingFin =
                loadedFinance[profileId] ||
                createDefaultFinanceData(INDONESIAN_MONTHS[nowDate.getMonth()]);

              loadedFinance[profileId] = computeFinanceSummaryFromTransactions(
                mappedTx,
                existingFin,
                nowDate,
              );

              await saveData(txKey, loadedTx);
              await saveData(financeKey, loadedFinance);
            } else if (Array.isArray(supabaseTx) && supabaseTx.length === 0) {
              loadedTx[profileId] = [];
              const curMonth = new Date().getMonth();
              const existingFin =
                loadedFinance[profileId] ||
                createDefaultFinanceData(INDONESIAN_MONTHS[curMonth]);
              loadedFinance[profileId] = {
                ...existingFin,
                monthName: INDONESIAN_MONTHS[curMonth],
                totalBalance: 0,
                monthlyIncome: 0,
                dailyExpense: 0,
                monthlyExpense: 0,
                yearlyExpense: 0,
              };
              await saveData(txKey, loadedTx);
              await saveData(financeKey, loadedFinance);
            }

            const supabaseActivities = await fetchSupabaseActivities(user.id);
            if (supabaseActivities && supabaseActivities.length > 0) {
              loadedSched[profileId] = supabaseActivities.map((a) => ({
                id: a.id,
                title: a.title,
                category: a.category as any,
                dateKey: a.date,
                time: a.time,
                completed: a.completed,
                profileId,
                alarmEnabled: a.reminderEnabled,
              }));
              await saveData(schedKey, loadedSched);
            } else if (
              Array.isArray(supabaseActivities) &&
              supabaseActivities.length === 0
            ) {
              loadedSched[profileId] = [];
              await saveData(schedKey, loadedSched);
            }

            const supabaseBudget = await fetchSupabaseBudget(user.id);
            if (supabaseBudget) {
              const curFin =
                loadedFinance[profileId] ||
                createDefaultFinanceData(
                  INDONESIAN_MONTHS[new Date().getMonth()],
                );
              loadedFinance[profileId] = {
                ...curFin,
                dailyBudget: supabaseBudget.dailyBudget,
                monthlyBudget: supabaseBudget.monthlyBudget,
                yearlyBudget: supabaseBudget.yearlyBudget,
              };
              await saveData(financeKey, loadedFinance);
            }
          } catch (sbErr) {
            console.warn("[AppContext] Supabase initial data sync notice:", sbErr);
          }
        }

        // Hitung ulang ringkasan keuangan semua profil dari transaksi lokal sesuai tanggal hari ini
        // agar pemakaian harian/bulanan/tahunan tetap akurat dan otomatis reset walau offline
        const nowForSummary = new Date();
        const profileIdsToSync = new Set<string>([
          ...loadedProfiles.map((p) => p.id),
          ...Object.keys(loadedFinance),
          ...Object.keys(loadedTx),
        ]);
        let financeRecomputed = false;
        profileIdsToSync.forEach((pId) => {
          if (!pId) return;
          const existingFin =
            loadedFinance[pId] ||
            createDefaultFinanceData(
              INDONESIAN_MONTHS[nowForSummary.getMonth()],
            );
          loadedFinance[pId] = computeFinanceSummaryFromTransactions(
            loadedTx[pId] || [],
            existingFin,
            nowForSummary,
          );
          financeRecomputed = true;
        });
        if (financeRecomputed) {
          await saveData(financeKey, loadedFinance);
        }

        // Bersihkan seluruh notifikasi terjadwal sisa akun sebelumnya lalu jadwalkan ulang khusus akun aktif
        await cancelAllScheduledNotifications();
        if (isCancelled) return;

        let schedRescheduled = false;
        const nowMs = Date.now();
        for (const pId of Object.keys(loadedSched)) {
          const list = loadedSched[pId] || [];
          const nextList: ScheduleItem[] = [];
          for (const item of list) {
            const triggerDate =
              item.alarmEnabled && !item.completed && !item.reminderTriggered
                ? computeScheduleTriggerDate(item)
                : null;
            if (triggerDate && triggerDate.getTime() > nowMs) {
              const reminderMins = parseReminderMinutes(item.reminderTime);
              const reminderLabel =
                item.reminderTime || `${reminderMins} Menit Sebelum`;
              const startLabel = item.startTime || item.time;
              const newNotifId = await scheduleLocalNotification({
                title: `Pengingat Jadwal: ${item.title}`,
                body: `"${item.title}" akan dimulai dalam ${reminderMins} menit (${startLabel}).`,
                triggerDate,
                category: "schedule",
                channelId: NOTIFICATION_CHANNELS.SCHEDULE,
                data: {
                  category: "schedule",
                  route: "/schedule",
                  scheduleId: item.id,
                  profileId: pId,
                  reminderTime: reminderLabel,
                  dateKey: item.dateKey,
                  startTime: startLabel,
                },
              });
              if (newNotifId && newNotifId !== item.notificationId) {
                nextList.push({ ...item, notificationId: newNotifId });
                schedRescheduled = true;
                continue;
              }
            } else if (item.notificationId) {
              nextList.push({ ...item, notificationId: undefined });
              schedRescheduled = true;
              continue;
            }
            nextList.push(item);
          }
          loadedSched[pId] = nextList;
        }
        if (schedRescheduled && !isCancelled) {
          await saveData(schedKey, loadedSched);
        }
        if (isCancelled) return;

        setProfiles(loadedProfiles);
        setSelectedProfileId(loadedSelected || "1");
        setFinanceByProfile(loadedFinance);
        setTransactionsByProfile(loadedTx);
        setSchedulesByProfile(loadedSched);
        setNotificationsByProfile(loadedNotifs);
        setBudgetAlertLevelsByProfile(loadedBudgetLevels || {});
        budgetAlertLevelsRef.current = loadedBudgetLevels || {};
        endPerfTimer("app_account_sync");
      } catch (err) {
        endPerfTimer("app_account_sync");
        console.error("Gagal memuat data akun di AppContext:", err);
        if (!isCancelled) {
          resetStore();
        }
      }
    };

    syncAccountState();

    return () => {
      isCancelled = true;
    };
  }, [user?.id, user?.email, resetStore]);

  // Track triggered schedule alerts in-memory to prevent duplicate logs within session
  const triggeredScheduleAlerts = useRef<Set<string>>(new Set());

  // Configure expo-notifications handler once on mount (native only, safe on web)
  useEffect(() => {
    configureNotifications();
  }, []);

  // Current active profile data (safe fallback when profiles is empty)
  const currentProfile: Profile = useMemo(() => {
    const found = profiles.find((p) => p.id === selectedProfileId);
    if (found) return found;
    if (profiles.length > 0) return profiles[0];
    return {
      id: "",
      name: user?.fullName || "Belum ada profil",
      isCurrent: false,
    };
  }, [profiles, selectedProfileId, user?.fullName]);

  const currentDayKey = `${currentTime.getFullYear()}-${currentTime.getMonth()}-${currentTime.getDate()}`;
  const prevDayKeyRef = useRef<string>(currentDayKey);

  // Otomatis reset ringkasan harian (dailyExpense, dll.) & simpan ke storage saat berganti hari
  useEffect(() => {
    if (prevDayKeyRef.current === currentDayKey) return;
    const prevKey = prevDayKeyRef.current;
    prevDayKeyRef.current = currentDayKey;

    const [prevY, prevM, prevD] = prevKey.split("-").map(Number);
    const [newY, newM, newD] = currentDayKey.split("-").map(Number);
    const refDate = new Date(newY, newM, newD);

    setCurrentYear((y) => (y === prevY ? newY : y));
    setCurrentMonth((m) => (m === prevM ? newM : m));
    setSelectedDayState((d) => (d === prevD ? newD : d));

    setFinanceByProfile((prev) => {
      const profileIds = new Set<string>([
        ...Object.keys(prev),
        ...Object.keys(transactionsByProfile),
      ]);
      if (profileIds.size === 0) return prev;

      const updated: Record<string, FinanceData> = { ...prev };
      let changed = false;
      profileIds.forEach((pId) => {
        if (!pId) return;
        const existingFin =
          prev[pId] ||
          createDefaultFinanceData(INDONESIAN_MONTHS[refDate.getMonth()]);
        const nextFin = computeFinanceSummaryFromTransactions(
          transactionsByProfile[pId] || [],
          existingFin,
          refDate,
        );
        if (
          !prev[pId] ||
          nextFin.dailyExpense !== existingFin.dailyExpense ||
          nextFin.monthlyExpense !== existingFin.monthlyExpense ||
          nextFin.monthlyIncome !== existingFin.monthlyIncome ||
          nextFin.yearlyExpense !== existingFin.yearlyExpense ||
          nextFin.monthName !== existingFin.monthName
        ) {
          updated[pId] = nextFin;
          changed = true;
        }
      });

      if (changed) {
        saveData(getAccountKey(STORAGE_KEYS.FINANCE), updated);
        return updated;
      }
      return prev;
    });
  }, [currentDayKey, transactionsByProfile, getAccountKey]);

  const activeTransactions = useMemo(
    () => transactionsByProfile[selectedProfileId] || [],
    [transactionsByProfile, selectedProfileId],
  );

  const activeFinanceData = useMemo(() => {
    const [y, m, d] = currentDayKey.split("-").map(Number);
    const refDate = new Date(y, m, d);
    const baseFinance =
      financeByProfile[selectedProfileId] ||
      createDefaultFinanceData(INDONESIAN_MONTHS[refDate.getMonth()]);
    return computeFinanceSummaryFromTransactions(
      activeTransactions,
      baseFinance,
      refDate,
    );
  }, [financeByProfile, selectedProfileId, activeTransactions, currentDayKey]);

  const activeSchedules = schedulesByProfile[selectedProfileId] || [];

  const activeNotifications = notificationsByProfile[selectedProfileId] || [];

  // Compute selected date key
  const selectedDateKey = `${currentYear}-${formatPad(currentMonth + 1)}-${formatPad(selectedDay)}`;

  // Formatted date string (e.g. "Jum'at, 18 September 2026")
  const dateObj = new Date(currentYear, currentMonth, selectedDay);
  const dayName = INDONESIAN_DAYS[dateObj.getDay()];
  const monthName = INDONESIAN_MONTHS[currentMonth];
  const formattedSelectedDate = `${dayName}, ${selectedDay} ${monthName} ${currentYear}`;

  const setSelectedDay = useCallback((day: number) => {
    setSelectedDayState(day);
  }, []);

  const selectDateByKey = useCallback((dateKey: string) => {
    const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return;
    const year = parseInt(match[1], 10);
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    if (
      isNaN(year) ||
      isNaN(monthIdx) ||
      isNaN(day) ||
      monthIdx < 0 ||
      monthIdx > 11 ||
      day < 1 ||
      day > 31
    ) {
      return;
    }
    setCurrentYear(year);
    setCurrentMonth(monthIdx);
    setSelectedDayState(day);
  }, []);

  const prevMonth = useCallback(() => {
    setCurrentMonth((m) => {
      if (m === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return m - 1;
    });
  }, []);

  const nextMonth = useCallback(() => {
    setCurrentMonth((m) => {
      if (m === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return m + 1;
    });
  }, []);

  // Notification Actions (all persisted per account & profile)
  const addNotification = useCallback(
    (
      item: Omit<NotificationItem, "id" | "time" | "isRead" | "message"> & {
        message?: string;
        time?: string;
      },
    ) => {
      const targetProfileId = item.profileId || selectedProfileId;
      if (!targetProfileId) return;

      const now = new Date();
      const timeStr =
        item.time ||
        `${formatPad(now.getHours())}:${formatPad(now.getMinutes())} WIB`;
      const resolvedBody = item.body || item.message || "";
      const resolvedTitle =
        item.title ||
        (item.category === "schedule"
          ? "Pengingat Jadwal"
          : item.category === "budget"
            ? "Peringatan Budget"
            : item.category || "Notifikasi");

      const newItem: NotificationItem = {
        id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        title: resolvedTitle,
        body: resolvedBody,
        message: resolvedBody,
        time: timeStr,
        isRead: false,
        category: item.category || "Pemberitahuan",
        profileId: targetProfileId,
        timestamp: item.timestamp || Date.now(),
        meta: item.meta,
      };

      setNotificationsByProfile((prev) => {
        const nextList = [newItem, ...(prev[targetProfileId] || [])].slice(
          0,
          MAX_NOTIFICATION_HISTORY,
        );
        const updated = {
          ...prev,
          [targetProfileId]: nextList,
        };
        saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), updated);
        return updated;
      });
    },
    [selectedProfileId, getAccountKey],
  );

  const toggleReadNotification = useCallback(
    (id: string) => {
      setNotificationsByProfile((prev) => {
        const list = prev[selectedProfileId] || [];
        const updated = {
          ...prev,
          [selectedProfileId]: list.map((item) =>
            item.id === id ? { ...item, isRead: !item.isRead } : item,
          ),
        };
        saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), updated);
        return updated;
      });
    },
    [selectedProfileId, getAccountKey],
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setNotificationsByProfile((prev) => {
        const list = prev[selectedProfileId] || [];
        const updated = {
          ...prev,
          [selectedProfileId]: list.map((item) =>
            item.id === id ? { ...item, isRead: true } : item,
          ),
        };
        saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), updated);
        return updated;
      });
    },
    [selectedProfileId, getAccountKey],
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotificationsByProfile((prev) => {
      const list = prev[selectedProfileId] || [];
      const updated = {
        ...prev,
        [selectedProfileId]: list.map((item) =>
          item.isRead ? item : { ...item, isRead: true },
        ),
      };
      saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), updated);
      return updated;
    });
  }, [selectedProfileId, getAccountKey]);

  const deleteNotification = useCallback(
    (id: string) => {
      setNotificationsByProfile((prev) => {
        const list = prev[selectedProfileId] || [];
        const updated = {
          ...prev,
          [selectedProfileId]: list.filter((item) => item.id !== id),
        };
        saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), updated);
        return updated;
      });
    },
    [selectedProfileId, getAccountKey],
  );

  const clearNotifications = useCallback(() => {
    setNotificationsByProfile((prev) => {
      const updated = {
        ...prev,
        [selectedProfileId]: [],
      };
      saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), updated);
      return updated;
    });
  }, [selectedProfileId, getAccountKey]);

  const unreadNotificationCount = useMemo(
    () => activeNotifications.filter((item) => !item.isRead).length,
    [activeNotifications],
  );

  const hasUnreadNotification = unreadNotificationCount > 0;

  // Keep native OS app icon badge synchronized with unread notification count
  useEffect(() => {
    setAppBadgeCount(unreadNotificationCount);
  }, [unreadNotificationCount]);

  // Listen to native OS notifications arriving while app is open (records schedule triggers cleanly)
  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeNotificationReceived((notification) => {
      const data = notification.request?.content?.data as
        | Record<string, any>
        | undefined;
      if (!data) return;

      if (data.category === "schedule" && data.scheduleId) {
        const dedupKey = `triggered-${data.scheduleId}`;
        if (triggeredScheduleAlerts.current.has(dedupKey)) return;
        triggeredScheduleAlerts.current.add(dedupKey);

        const title =
          notification.request?.content?.title || "Pengingat Jadwal";
        const body = notification.request?.content?.body || "";

        addNotification({
          title,
          body,
          message: body,
          category: "schedule",
          profileId: data.profileId || selectedProfileId,
          meta: {
            scheduleId: data.scheduleId,
            status: "triggered",
            reminderTime: data.reminderTime,
            dateKey: data.dateKey,
            startTime: data.startTime,
          },
        });

        setSchedulesByProfile((prev) => {
          const pId = data.profileId || selectedProfileId;
          const updated = {
            ...prev,
            [pId]: (prev[pId] || []).map((s) =>
              s.id === data.scheduleId ? { ...s, reminderTriggered: true } : s,
            ),
          };
          saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
          return updated;
        });
        return;
      }

      // Catat notifikasi remote push / eksternal yang diterima saat aplikasi aktif (foreground)
      if (typeof data?.tag === "string" && data.tag.startsWith("vorfine-budget-")) {
        return;
      }

      const title = notification.request?.content?.title || "";
      const body = notification.request?.content?.body || "";
      if (!title && !body) return;

      const pushDedupKey = notification.request?.identifier
        ? `rx-${notification.request.identifier}`
        : `rx-${title}-${body}`;
      if (triggeredScheduleAlerts.current.has(pushDedupKey)) return;
      triggeredScheduleAlerts.current.add(pushDedupKey);

      addNotification({
        title: title || "Notifikasi VORFÍNE",
        body,
        message: body,
        category: data?.category === "schedule" ? "schedule" : "budget",
        profileId: data?.profileId || selectedProfileId,
        meta: data,
      });
    });

    return unsubscribe;
  }, [user, addNotification, selectedProfileId, getAccountKey]);

  // Budget Threshold Tiered Check: Setiap kenaikan kelipatan 10% (10%, 20%, ..., 100%)
  // untuk Budget Harian, Bulanan, dan Tahunan (hanya bila limit > 0)
  const checkBudgetThresholds = useCallback(
    (
      newDailySpent: number,
      newMonthlySpent: number,
      newYearlySpent: number,
      dailyLimit: number,
      monthlyLimit: number,
      yearlyLimit: number,
      profileId: string,
    ) => {
      if (!profileId) return;

      const now = new Date();
      const year = now.getFullYear();
      const month = formatPad(now.getMonth() + 1);
      const day = formatPad(now.getDate());

      const checks: Array<{
        periodType: "daily" | "monthly" | "yearly";
        periodLabel: "Harian" | "Bulanan" | "Tahunan";
        periodKey: string;
        spent: number;
        limit: number;
      }> = [
        {
          periodType: "daily",
          periodLabel: "Harian",
          periodKey: `daily-${year}-${month}-${day}`,
          spent: newDailySpent,
          limit: dailyLimit,
        },
        {
          periodType: "monthly",
          periodLabel: "Bulanan",
          periodKey: `monthly-${year}-${month}`,
          spent: newMonthlySpent,
          limit: monthlyLimit,
        },
        {
          periodType: "yearly",
          periodLabel: "Tahunan",
          periodKey: `yearly-${year}`,
          spent: newYearlySpent,
          limit: yearlyLimit,
        },
      ];

      const currentProfileLevels = {
        ...(budgetAlertLevelsRef.current[profileId] || {}),
      };
      let levelsChanged = false;

      checks.forEach(({ periodType, periodLabel, periodKey, spent, limit }) => {
        if (!limit || limit <= 0) {
          if (periodKey in currentProfileLevels) {
            delete currentProfileLevels[periodKey];
            levelsChanged = true;
          }
          return;
        }

        const rawPercent = (spent / limit) * 100;
        const level = Math.min(100, Math.floor(rawPercent / 10) * 10);
        const lastLevel = currentProfileLevels[periodKey] ?? 0;

        if (level < lastLevel) {
          // User menaikkan batas anggaran / menurunkan rasio pemakaian -> sesuaikan threshold
          currentProfileLevels[periodKey] = level;
          levelsChanged = true;
          return;
        }

        if (level >= 10 && level > lastLevel) {
          currentProfileLevels[periodKey] = level;
          levelsChanged = true;

          const alertContent = buildBudgetAlertContent({
            periodType,
            periodLabel,
            percent: rawPercent,
            level,
            spent,
            limit,
          });

          addNotification({
            title: alertContent.title,
            body: alertContent.body,
            message: alertContent.body,
            category: "budget",
            profileId,
            meta: {
              periodType,
              periodLabel,
              periodKey,
              level: alertContent.level,
              percent: alertContent.displayPercent,
              tier: alertContent.tier,
              spent,
              limit,
            },
          });

          showImmediateNotification({
            title: alertContent.title,
            body: alertContent.body,
            category: "budget",
            tier: alertContent.tier,
            channelId: NOTIFICATION_CHANNELS.BUDGET,
            data: {
              category: "budget",
              route: "/finance",
              periodType,
              periodKey,
              level: alertContent.level,
              percent: alertContent.displayPercent,
              tier: alertContent.tier,
              tag: `vorfine-budget-${periodKey}-${alertContent.level}`,
            },
          }).catch(() => {});
        }
      });

      if (levelsChanged) {
        const nextLevelsMap = {
          ...budgetAlertLevelsRef.current,
          [profileId]: currentProfileLevels,
        };
        budgetAlertLevelsRef.current = nextLevelsMap;
        setBudgetAlertLevelsByProfile(nextLevelsMap);
        saveData(getAccountKey(STORAGE_KEYS.BUDGET_ALERT_LEVELS), nextLevelsMap);
      }
    },
    [addNotification, getAccountKey],
  );

  // Transaction Actions with Real-time Timestamp and Budget Checking
  const addTransaction = useCallback(
    (item: {
      title: string;
      note?: string;
      amount: number;
      type: TransactionType;
      category?: string;
      date?: string;
      rawDate?: string;
      receiptUri?: string;
    }) => {
      const now = new Date();
      // Sinkronisasi tanggal: Jika user memasukkan tanggal (e.g. "28 Sep 2026") atau rawDate,
      // kita parse dengan parseTransactionDate agar rawDate dan timestamp sesuai dengan tanggal transaksi tersebut.
      let parsedDate = now;
      if (item.date || item.rawDate) {
        parsedDate = parseTransactionDate({
          date: item.date,
          rawDate: item.rawDate,
        });
      }

      const rawDate = item.rawDate || parsedDate.toISOString();
      const timestamp = parsedDate.getTime();
      const day = parsedDate.getDate();
      const monthShort = INDONESIAN_MONTHS_SHORT[parsedDate.getMonth()];
      const year = parsedDate.getFullYear();
      const hours = formatPad(parsedDate.getHours());
      const minutes = formatPad(parsedDate.getMinutes());

      // Format teks tanggal tampilan
      let formattedDate = item.date;
      if (!formattedDate) {
        formattedDate = `${day} ${monthShort} ${year}, ${hours}:${minutes} WIB`;
      } else if (!formattedDate.includes("WIB") && !formattedDate.includes(":")) {
        // Jika hanya tanggal saja (misal: "28 Sep 2026"), tambahkan jam saat ini agar rapi
        formattedDate = `${formattedDate}, ${formatPad(now.getHours())}:${formatPad(now.getMinutes())} WIB`;
      }

      const currentFin =
        financeByProfile[selectedProfileId] ||
        createDefaultFinanceData(INDONESIAN_MONTHS[now.getMonth()]);
      const currentList = transactionsByProfile[selectedProfileId] || [];

      const localId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const newItem: TransactionItem = {
        id: localId,
        title: item.title,
        note: item.note,
        date: formattedDate,
        amount: formatRupiah(item.amount),
        balance: "",
        type: item.type,
        category: item.category,
        rawDate,
        timestamp,
        numericAmount: item.amount,
        profileId: selectedProfileId,
        receiptUri: item.receiptUri,
      };

      const updatedFin = computeFinanceSummaryFromTransactions(
        [newItem, ...currentList],
        currentFin,
        now,
      );
      newItem.balance = `Saldo: ${updatedFin.totalBalance.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")},00`;

      setFinanceByProfile((prev) => {
        const nextFinMap = {
          ...prev,
          [selectedProfileId]: updatedFin,
        };
        saveData(getAccountKey(STORAGE_KEYS.FINANCE), nextFinMap);
        return nextFinMap;
      });

      setTransactionsByProfile((prev) => {
        const updated = {
          ...prev,
          [selectedProfileId]: [newItem, ...(prev[selectedProfileId] || [])],
        };
        saveData(getAccountKey(STORAGE_KEYS.TRANSACTIONS), updated);
        return updated;
      });

      // Modul 4 Step 5: Write Data (INSERT) ke Supabase Cloud Database dengan user_id
      if (user?.id) {
        insertSupabaseTransaction(
          {
            title: item.title,
            note: item.note,
            amount: item.amount,
            type: item.type,
            category: item.category,
            date: formattedDate,
            balance: newItem.balance,
          },
          user.id
        )
          .then((inserted) => {
            if (inserted?.id && inserted.id !== localId) {
              setTransactionsByProfile((prev) => {
                const updatedMap = {
                  ...prev,
                  [selectedProfileId]: (prev[selectedProfileId] || []).map(
                    (t) => (t.id === localId ? { ...t, id: inserted.id } : t),
                  ),
                };
                saveData(getAccountKey(STORAGE_KEYS.TRANSACTIONS), updatedMap);
                return updatedMap;
              });
            }
          })
          .catch((sbErr) => {
            console.warn("[AppContext] Supabase INSERT transaction notice:", sbErr);
          });
      }

      // Check tiered budget alert (setiap kenaikan 10%) if it was an expense
      if (item.type === "expense") {
        checkBudgetThresholds(
          updatedFin.dailyExpense,
          updatedFin.monthlyExpense,
          updatedFin.yearlyExpense || 0,
          updatedFin.dailyBudget,
          updatedFin.monthlyBudget,
          updatedFin.yearlyBudget || 0,
          selectedProfileId,
        );
      }
    },
    [
      financeByProfile,
      transactionsByProfile,
      selectedProfileId,
      checkBudgetThresholds,
      getAccountKey,
      user?.id,
    ],
  );

  const updateTransaction = useCallback(
    (
      id: string,
      updated: {
        title?: string;
        note?: string;
        amount?: number;
        category?: string;
        date?: string;
        receiptUri?: string | null;
      },
    ) => {
      const currentList = transactionsByProfile[selectedProfileId] || [];
      const oldItem = currentList.find((t) => t.id === id);
      if (!oldItem) return;

      const oldAmount =
        oldItem.numericAmount ?? parseAmountToNumber(oldItem.amount);
      const newAmount =
        updated.amount !== undefined ? updated.amount : oldAmount;

      const now = new Date();
      const currentFin =
        financeByProfile[selectedProfileId] ||
        createDefaultFinanceData(INDONESIAN_MONTHS[now.getMonth()]);

      let formattedDate = oldItem.date;
      let rawDate = oldItem.rawDate;
      let timestamp = oldItem.timestamp;

      if (updated.date !== undefined && updated.date.trim() !== "") {
        const trimmedDate = updated.date.trim();
        const parsedDate = parseTransactionDate({ date: trimmedDate });
        rawDate = parsedDate.toISOString();
        timestamp = parsedDate.getTime();
        formattedDate =
          trimmedDate.includes("WIB") || trimmedDate.includes(":")
            ? trimmedDate
            : `${trimmedDate}, ${formatPad(now.getHours())}:${formatPad(now.getMinutes())} WIB`;
      }

      const nextTitle =
        updated.title !== undefined ? updated.title.trim() : oldItem.title;
      const nextNote = updated.note !== undefined ? updated.note : oldItem.note;
      const nextCategory =
        updated.category !== undefined ? updated.category : oldItem.category;
      const nextReceiptUri =
        updated.receiptUri !== undefined
          ? updated.receiptUri || undefined
          : oldItem.receiptUri;

      const prevFin = computeFinanceSummaryFromTransactions(
        currentList,
        currentFin,
        now,
      );

      const provisionalList = currentList.map((item) =>
        item.id === id
          ? {
              ...item,
              title: nextTitle,
              note: nextNote,
              category: nextCategory,
              date: formattedDate,
              rawDate,
              timestamp,
              numericAmount: newAmount,
              amount: formatRupiah(newAmount),
              receiptUri: nextReceiptUri,
            }
          : item,
      );

      const updatedFin = computeFinanceSummaryFromTransactions(
        provisionalList,
        currentFin,
        now,
      );

      const nextBalance =
        updatedFin.totalBalance !== prevFin.totalBalance
          ? `Saldo: ${updatedFin.totalBalance.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")},00`
          : oldItem.balance;

      const nextList = provisionalList.map((item) =>
        item.id === id ? { ...item, balance: nextBalance } : item,
      );

      setFinanceByProfile((prev) => {
        const nextFinMap = {
          ...prev,
          [selectedProfileId]: updatedFin,
        };
        saveData(getAccountKey(STORAGE_KEYS.FINANCE), nextFinMap);
        return nextFinMap;
      });

      setTransactionsByProfile((prev) => {
        const updatedMap = {
          ...prev,
          [selectedProfileId]: nextList,
        };
        saveData(getAccountKey(STORAGE_KEYS.TRANSACTIONS), updatedMap);
        return updatedMap;
      });

      if (user?.id) {
        updateSupabaseTransaction(
          id,
          {
            title: nextTitle,
            amount: newAmount,
            category: nextCategory,
            date: formattedDate,
            note: nextNote || "",
            balance: nextBalance,
          },
          user.id,
        ).catch((sbErr) => {
          console.warn(
            "[AppContext] Supabase UPDATE transaction notice:",
            sbErr,
          );
        });
      }

      if (
        oldItem.type === "expense" &&
        (updatedFin.dailyExpense !== prevFin.dailyExpense ||
          updatedFin.monthlyExpense !== prevFin.monthlyExpense ||
          (updatedFin.yearlyExpense || 0) !== (prevFin.yearlyExpense || 0))
      ) {
        checkBudgetThresholds(
          updatedFin.dailyExpense,
          updatedFin.monthlyExpense,
          updatedFin.yearlyExpense || 0,
          updatedFin.dailyBudget,
          updatedFin.monthlyBudget,
          updatedFin.yearlyBudget || 0,
          selectedProfileId,
        );
      }
    },
    [
      transactionsByProfile,
      financeByProfile,
      selectedProfileId,
      checkBudgetThresholds,
      getAccountKey,
      user?.id,
    ],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      const currentList = transactionsByProfile[selectedProfileId] || [];
      const targetItem = currentList.find((item) => item.id === id);
      const nextList = currentList.filter((item) => item.id !== id);

      if (targetItem) {
        const now = new Date();
        const currentFin =
          financeByProfile[selectedProfileId] ||
          createDefaultFinanceData(INDONESIAN_MONTHS[now.getMonth()]);
        const updatedFin = computeFinanceSummaryFromTransactions(
          nextList,
          currentFin,
          now,
        );

        setFinanceByProfile((prev) => {
          const nextFinMap = {
            ...prev,
            [selectedProfileId]: updatedFin,
          };
          saveData(getAccountKey(STORAGE_KEYS.FINANCE), nextFinMap);
          return nextFinMap;
        });

        if (targetItem.type === "expense") {
          checkBudgetThresholds(
            updatedFin.dailyExpense,
            updatedFin.monthlyExpense,
            updatedFin.yearlyExpense || 0,
            updatedFin.dailyBudget,
            updatedFin.monthlyBudget,
            updatedFin.yearlyBudget || 0,
            selectedProfileId,
          );
        }
      }

      setTransactionsByProfile((prev) => {
        const updated = {
          ...prev,
          [selectedProfileId]: nextList,
        };
        saveData(getAccountKey(STORAGE_KEYS.TRANSACTIONS), updated);
        return updated;
      });

      // Modul 4 Step 5: Delete Data (DELETE) dari Supabase Cloud Database
      if (user?.id) {
        deleteSupabaseTransaction(id, user.id).catch((sbErr) => {
          console.warn("[AppContext] Supabase DELETE transaction notice:", sbErr);
        });
      }
    },
    [
      transactionsByProfile,
      financeByProfile,
      selectedProfileId,
      checkBudgetThresholds,
      getAccountKey,
      user?.id,
    ],
  );

  // Helper internal: jadwalkan notifikasi perangkat (expo-notifications / Web fallback)
  const scheduleAlarmForItem = useCallback(
    async (item: ScheduleItem, logScheduledEntry = true): Promise<string | null> => {
      if (!item.alarmEnabled || item.completed) return null;

      const triggerDate = computeScheduleTriggerDate(item);
      if (!triggerDate || triggerDate.getTime() <= Date.now()) {
        return null;
      }

      const reminderMins = parseReminderMinutes(item.reminderTime);
      const reminderLabel = item.reminderTime || `${reminderMins} Menit Sebelum`;
      const startLabel = item.startTime || item.time;
      const alertTitle = `Pengingat Jadwal: ${item.title}`;
      const alertBody = `"${item.title}" akan dimulai dalam ${reminderMins} menit (${startLabel}).`;
      const triggerTimeStr = `${formatPad(triggerDate.getHours())}:${formatPad(triggerDate.getMinutes())} WIB`;

      const notificationId = await scheduleLocalNotification({
        title: alertTitle,
        body: alertBody,
        triggerDate,
        category: "schedule",
        channelId: NOTIFICATION_CHANNELS.SCHEDULE,
        data: {
          category: "schedule",
          route: "/schedule",
          scheduleId: item.id,
          profileId: item.profileId || selectedProfileId,
          reminderTime: reminderLabel,
          dateKey: item.dateKey,
          startTime: startLabel,
        },
        onWebTrigger: () => {
          const dedupKey = `triggered-${item.id}`;
          if (triggeredScheduleAlerts.current.has(dedupKey)) return;
          triggeredScheduleAlerts.current.add(dedupKey);

          addNotification({
            title: alertTitle,
            body: alertBody,
            message: alertBody,
            category: "schedule",
            profileId: item.profileId || selectedProfileId,
            meta: {
              scheduleId: item.id,
              status: "triggered",
              reminderTime: reminderLabel,
              dateKey: item.dateKey,
              startTime: startLabel,
            },
          });

          setSchedulesByProfile((prev) => {
            const pId = item.profileId || selectedProfileId;
            const updated = {
              ...prev,
              [pId]: (prev[pId] || []).map((s) =>
                s.id === item.id ? { ...s, reminderTriggered: true } : s,
              ),
            };
            saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
            return updated;
          });
        },
      });

      if (logScheduledEntry) {
        const scheduledDateText = item.dateKey || selectedDateKey;
        addNotification({
          title: "Alarm Jadwal Diaktifkan",
          body: `Pengingat "${item.title}" (${reminderLabel}) dijadwalkan pada ${scheduledDateText} pukul ${triggerTimeStr}.`,
          category: "schedule",
          profileId: item.profileId || selectedProfileId,
          meta: {
            scheduleId: item.id,
            status: "scheduled",
            triggerAt: triggerDate.toISOString(),
            reminderTime: reminderLabel,
            notificationId,
            dateKey: scheduledDateText,
            startTime: startLabel,
          },
        });
      }

      if (notificationId) {
        setSchedulesByProfile((prev) => {
          const pId = item.profileId || selectedProfileId;
          const updated = {
            ...prev,
            [pId]: (prev[pId] || []).map((s) =>
              s.id === item.id ? { ...s, notificationId } : s,
            ),
          };
          saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
          return updated;
        });
      }

      return notificationId;
    },
    [selectedDateKey, selectedProfileId, addNotification, getAccountKey],
  );

  // Schedule Actions
  const addSchedule = useCallback(
    (item: Omit<ScheduleItem, "id" | "completed"> & { id?: string }) => {
      const localSchedId =
        item.id || `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const newItem: ScheduleItem = {
        ...item,
        id: localSchedId,
        completed: false,
        dateKey: item.dateKey || selectedDateKey,
        profileId: selectedProfileId,
        reminderTriggered: false,
        notificationId: null,
      };

      setSchedulesByProfile((prev) => {
        const list = [...(prev[selectedProfileId] || []), newItem];
        const updated = {
          ...prev,
          [selectedProfileId]: list.sort(sortSchedulesChronologically),
        };
        saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
        return updated;
      });

      // Modul 4 Step 5: Write Data (INSERT) Aktivitas ke Supabase dengan user_id
      if (user?.id) {
        insertSupabaseActivity(
          {
            title: newItem.title,
            category: newItem.category,
            date: newItem.dateKey || selectedDateKey,
            time: newItem.time,
            reminderEnabled: Boolean(newItem.alarmEnabled),
          },
          user.id
        )
          .then((inserted) => {
            if (inserted?.id && inserted.id !== localSchedId) {
              setSchedulesByProfile((prev) => {
                const updatedMap = {
                  ...prev,
                  [selectedProfileId]: (prev[selectedProfileId] || []).map(
                    (s) =>
                      s.id === localSchedId ? { ...s, id: inserted.id } : s,
                  ),
                };
                saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updatedMap);
                return updatedMap;
              });
            }
          })
          .catch((sbErr) => {
            console.warn("[AppContext] Supabase INSERT activity notice:", sbErr);
          });
      }

      // Jadwalkan notifikasi perangkat jika Alarm Aktivitas aktif & waktu trigger di masa depan
      if (newItem.alarmEnabled) {
        scheduleAlarmForItem(newItem, true).catch(() => {});
      }
    },
    [selectedDateKey, selectedProfileId, scheduleAlarmForItem, getAccountKey, user?.id],
  );

  const updateSchedule = useCallback(
    (id: string, updatedFields: Partial<ScheduleItem>) => {
      const existing = (schedulesByProfile[selectedProfileId] || []).find(
        (item) => item.id === id,
      );
      if (!existing) return;

      const merged: ScheduleItem = {
        ...existing,
        ...updatedFields,
      };

      const alarmConfigChanged =
        "alarmEnabled" in updatedFields ||
        "reminderTime" in updatedFields ||
        "startTime" in updatedFields ||
        "time" in updatedFields ||
        "dateKey" in updatedFields ||
        "title" in updatedFields ||
        "completed" in updatedFields;

      if (alarmConfigChanged) {
        // Batalkan notifikasi lama sebelum menjadwalkan ulang atau mematikan
        if (existing.notificationId) {
          cancelScheduledNotification(existing.notificationId).catch(() => {});
          merged.notificationId = null;
        }
        triggeredScheduleAlerts.current.delete(`triggered-${id}`);
        merged.reminderTriggered = false;
      }

      setSchedulesByProfile((prev) => {
        const list = (prev[selectedProfileId] || []).map((item) =>
          item.id === id ? merged : item,
        );
        const updated = {
          ...prev,
          [selectedProfileId]: list.sort(sortSchedulesChronologically),
        };
        saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
        return updated;
      });

      if (alarmConfigChanged && merged.alarmEnabled && !merged.completed) {
        scheduleAlarmForItem(merged, true).catch(() => {});
      }
    },
    [schedulesByProfile, selectedProfileId, scheduleAlarmForItem, getAccountKey],
  );

  const deleteSchedule = useCallback(
    (id: string) => {
      const existing = (schedulesByProfile[selectedProfileId] || []).find(
        (item) => item.id === id,
      );
      if (existing?.notificationId) {
        cancelScheduledNotification(existing.notificationId).catch(() => {});
      }
      triggeredScheduleAlerts.current.delete(`triggered-${id}`);
      triggeredScheduleAlerts.current.delete(id);

      setSchedulesByProfile((prev) => {
        const updated = {
          ...prev,
          [selectedProfileId]: (prev[selectedProfileId] || []).filter(
            (item) => item.id !== id,
          ),
        };
        saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
        return updated;
      });

      // Modul 4 Step 5: Delete Data (DELETE) Aktivitas dari Supabase
      if (user?.id) {
        deleteSupabaseActivity(id, user.id).catch((sbErr) => {
          console.warn("[AppContext] Supabase DELETE activity notice:", sbErr);
        });
      }
    },
    [schedulesByProfile, selectedProfileId, getAccountKey, user?.id],
  );

  const toggleCompleteSchedule = useCallback(
    (id: string) => {
      const existing = (schedulesByProfile[selectedProfileId] || []).find(
        (item) => item.id === id,
      );
      let isCompletedNext = false;
      let nextItem: ScheduleItem | null = null;

      setSchedulesByProfile((prev) => {
        const updated = {
          ...prev,
          [selectedProfileId]: (prev[selectedProfileId] || []).map((item) => {
            if (item.id === id) {
              isCompletedNext = !item.completed;
              nextItem = {
                ...item,
                completed: isCompletedNext,
                ...(isCompletedNext ? { notificationId: null } : {}),
              };
              return nextItem;
            }
            return item;
          }),
        };
        saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
        return updated;
      });

      if (isCompletedNext && existing?.notificationId) {
        cancelScheduledNotification(existing.notificationId).catch(() => {});
      } else if (!isCompletedNext && nextItem && (nextItem as ScheduleItem).alarmEnabled) {
        scheduleAlarmForItem(nextItem, false).catch(() => {});
      }

      // Modul 4 Step 5: Update Data (UPDATE) Status Aktivitas di Supabase
      if (user?.id) {
        updateSupabaseActivityStatus(id, isCompletedNext, user.id).catch((sbErr) => {
          console.warn("[AppContext] Supabase UPDATE activity notice:", sbErr);
        });
      }
    },
    [schedulesByProfile, selectedProfileId, scheduleAlarmForItem, getAccountKey, user?.id],
  );

  // Foreground Scheduler Fallback (memastikan pengingat tetap terpicu walau tanpa OS notification permission)
  useEffect(() => {
    if (!user || !selectedProfileId) return;
    const checkScheduleReminders = () => {
      const now = new Date();
      const currentYearNum = now.getFullYear();
      const currentMonthNum = now.getMonth() + 1;
      const currentDayNum = now.getDate();
      const todayKey = `${currentYearNum}-${formatPad(currentMonthNum)}-${formatPad(currentDayNum)}`;
      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      const userSchedules = schedulesByProfile[selectedProfileId] || [];

      userSchedules.forEach((item) => {
        if (!item.alarmEnabled || item.completed || item.reminderTriggered) return;

        const isToday = !item.dateKey || item.dateKey === todayKey;
        if (!isToday) return;

        const reminderMins = parseReminderMinutes(item.reminderTime);
        const startMins = getScheduleStartMinutes(item);
        if (startMins === 9999) return;

        const triggerMins = startMins - reminderMins;
        const dedupKey = `triggered-${item.id}`;

        // Jika sudah masuk jendela trigger dan belum pernah dipicu (hindari duplikat dengan listener native/web timer)
        if (
          nowMinutes >= triggerMins &&
          nowMinutes <= startMins &&
          !triggeredScheduleAlerts.current.has(dedupKey)
        ) {
          triggeredScheduleAlerts.current.add(dedupKey);

          setSchedulesByProfile((prev) => {
            const updated = {
              ...prev,
              [selectedProfileId]: (prev[selectedProfileId] || []).map((s) =>
                s.id === item.id ? { ...s, reminderTriggered: true } : s,
              ),
            };
            saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), updated);
            return updated;
          });

          const alertTitle = `Pengingat Jadwal: ${item.title}`;
          const alertMsg = `"${item.title}" akan dimulai dalam ${reminderMins} menit (${item.startTime || item.time}).`;

          addNotification({
            title: alertTitle,
            body: alertMsg,
            message: alertMsg,
            category: "schedule",
            meta: {
              scheduleId: item.id,
              status: "triggered",
              reminderTime: item.reminderTime || `${reminderMins} Menit Sebelum`,
              dateKey: item.dateKey,
              startTime: item.startTime || item.time,
            },
          });

          // Kirim banner/notifikasi perangkat hanya jika belum dijadwalkan via OS native notificationId
          if (!item.notificationId || Platform.OS === "web") {
            showImmediateNotification({
              title: alertTitle,
              body: alertMsg,
              category: "schedule",
              channelId: NOTIFICATION_CHANNELS.SCHEDULE,
              data: {
                category: "schedule",
                route: "/schedule",
                scheduleId: item.id,
                dateKey: item.dateKey,
                startTime: item.startTime || item.time,
                tag: `vorfine-sched-fallback-${item.id}`,
              },
            }).catch(() => {});
          }
        }
      });
    };

    const intervalId = setInterval(checkScheduleReminders, 5000);
    return () => clearInterval(intervalId);
  }, [user, schedulesByProfile, selectedProfileId, addNotification, getAccountKey]);

  // Filtered schedules for calendar screen and home screen (memoized)
  const filteredSchedules = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return activeSchedules
      .filter((item) => {
        const matchesDate = item.dateKey === selectedDateKey;
        const matchesQuery =
          normalizedQuery.length === 0 ||
          item.title.toLowerCase().includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery) ||
          item.time.toLowerCase().includes(normalizedQuery);

        return matchesDate && matchesQuery;
      })
      .sort(sortSchedulesByTime);
  }, [activeSchedules, selectedDateKey, searchQuery]);

  // 9. Profile Actions with Complete State Isolation and Reset
  const selectProfile = useCallback(
    (id: string) => {
      try {
        setSelectedProfileId(id);
        const updated = profiles.map((p) => ({ ...p, isCurrent: p.id === id }));
        setProfiles(updated);
        saveData(getAccountKey(STORAGE_KEYS.SELECTED_PROFILE), id);
        saveData(getAccountKey(STORAGE_KEYS.PROFILES), updated);
      } catch (err) {
        console.error("selectProfile error:", err);
      }
    },
    [profiles, getAccountKey],
  );

  const addProfile = useCallback(
    (name: string) => {
      try {
        const newId = Date.now().toString();
        const newProfile: Profile = {
          id: newId,
          name,
          isCurrent: true,
        };

        // Initialize clean isolated state for the new profile
        const newFinance = {
          ...financeByProfile,
          [newId]: createDefaultFinanceData(
            INDONESIAN_MONTHS[new Date().getMonth()],
          ),
        };
        const newTx = {
          ...transactionsByProfile,
          [newId]: [],
        };
        const newSched = {
          ...schedulesByProfile,
          [newId]: [],
        };
        const newNotif = {
          ...notificationsByProfile,
          [newId]: [],
        };

        setFinanceByProfile(newFinance);
        setTransactionsByProfile(newTx);
        setSchedulesByProfile(newSched);
        setNotificationsByProfile(newNotif);

        const updatedProfiles = [
          ...profiles.map((p) => ({ ...p, isCurrent: false })),
          newProfile,
        ];

        setProfiles(updatedProfiles);
        setSelectedProfileId(newId);

        saveData(getAccountKey(STORAGE_KEYS.PROFILES), updatedProfiles);
        saveData(getAccountKey(STORAGE_KEYS.SELECTED_PROFILE), newId);
        saveData(getAccountKey(STORAGE_KEYS.FINANCE), newFinance);
        saveData(getAccountKey(STORAGE_KEYS.TRANSACTIONS), newTx);
        saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), newSched);
        saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), newNotif);
      } catch (err) {
        console.error("addProfile error:", err);
      }
    },
    [
      financeByProfile,
      transactionsByProfile,
      schedulesByProfile,
      notificationsByProfile,
      profiles,
      getAccountKey,
    ],
  );

  const deleteProfile = useCallback(
    (id: string) => {
      try {
        if (!id) {
          console.warn("deleteProfile: ID profil tidak ditemukan");
          return;
        }

        const remaining = profiles.filter((p) => p.id !== id);
        const newActiveId =
          selectedProfileId === id
            ? remaining.length > 0
              ? remaining[0].id
              : ""
            : selectedProfileId;
        const updatedProfiles = remaining.map((p) => ({
          ...p,
          isCurrent: p.id === newActiveId,
        }));

        setProfiles(updatedProfiles);
        setSelectedProfileId(newActiveId);

        saveData(getAccountKey(STORAGE_KEYS.PROFILES), updatedProfiles);
        saveData(getAccountKey(STORAGE_KEYS.SELECTED_PROFILE), newActiveId);

        // Clean up associated data
        setFinanceByProfile((prev) => {
          const copy = { ...prev };
          delete copy[id];
          saveData(getAccountKey(STORAGE_KEYS.FINANCE), copy);
          return copy;
        });
        setTransactionsByProfile((prev) => {
          const copy = { ...prev };
          delete copy[id];
          saveData(getAccountKey(STORAGE_KEYS.TRANSACTIONS), copy);
          return copy;
        });
        setSchedulesByProfile((prev) => {
          const copy = { ...prev };
          delete copy[id];
          saveData(getAccountKey(STORAGE_KEYS.SCHEDULES), copy);
          return copy;
        });
        setNotificationsByProfile((prev) => {
          const copy = { ...prev };
          delete copy[id];
          saveData(getAccountKey(STORAGE_KEYS.NOTIFICATIONS), copy);
          return copy;
        });
        setBudgetAlertLevelsByProfile((prev) => {
          const copy = { ...prev };
          delete copy[id];
          budgetAlertLevelsRef.current = copy;
          saveData(getAccountKey(STORAGE_KEYS.BUDGET_ALERT_LEVELS), copy);
          return copy;
        });
      } catch (err) {
        console.error("deleteProfile error:", err);
      }
    },
    [profiles, selectedProfileId, getAccountKey],
  );

  const updateFinanceData = useCallback(
    (data: Partial<FinanceData>) => {
      setFinanceByProfile((prev) => {
        const cur = prev[selectedProfileId] || createDefaultFinanceData();
        const updated = { ...cur, ...data };

        // Check if updating budget limits adjusts or crosses any 10% threshold (deferred outside state updater)
        const recomputed = computeFinanceSummaryFromTransactions(
          transactionsByProfile[selectedProfileId] || [],
          updated,
          new Date(),
        );
        const snapDaily = recomputed.dailyExpense;
        const snapMonthly = recomputed.monthlyExpense;
        const snapYearly = recomputed.yearlyExpense || 0;
        const snapDailyLimit = recomputed.dailyBudget;
        const snapMonthlyLimit = recomputed.monthlyBudget;
        const snapYearlyLimit = recomputed.yearlyBudget || 0;
        const snapProfileId = selectedProfileId;
        const tId = setTimeout(() => {
          pendingTimeoutsRef.current.delete(tId);
          checkBudgetThresholds(
            snapDaily,
            snapMonthly,
            snapYearly,
            snapDailyLimit,
            snapMonthlyLimit,
            snapYearlyLimit,
            snapProfileId,
          );
        }, 0);
        pendingTimeoutsRef.current.add(tId);

        const newMap = {
          ...prev,
          [selectedProfileId]: recomputed,
        };
        saveData(getAccountKey(STORAGE_KEYS.FINANCE), newMap);

        if (
          user?.id &&
          (data.dailyBudget !== undefined ||
            data.monthlyBudget !== undefined ||
            data.yearlyBudget !== undefined)
        ) {
          upsertSupabaseBudget(
            {
              dailyBudget: recomputed.dailyBudget,
              monthlyBudget: recomputed.monthlyBudget,
              yearlyBudget: recomputed.yearlyBudget || 0,
            },
            user.id,
          ).catch(() => {});
        }

        return newMap;
      });
    },
    [
      selectedProfileId,
      transactionsByProfile,
      checkBudgetThresholds,
      getAccountKey,
      user?.id,
    ],
  );

  const contextValue = useMemo<AppContextType>(
    () => ({
      currentTime,
      currentTimeStr,
      currentLiveDateStr,
      currentLiveTimeWithSeconds,
      schedules: activeSchedules,
      addSchedule,
      updateSchedule,
      deleteSchedule,
      toggleCompleteSchedule,
      currentYear,
      currentMonth,
      selectedDay,
      selectedDateKey,
      formattedSelectedDate,
      setSelectedDay,
      selectDateByKey,
      prevMonth,
      nextMonth,
      monthName,
      searchQuery,
      setSearchQuery,
      filteredSchedules,
      profiles,
      selectedProfileId,
      selectProfile,
      addProfile,
      deleteProfile,
      currentProfile,
      resetStore,
      financeData: activeFinanceData,
      updateFinanceData,
      transactions: activeTransactions,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      capturedReceiptUri,
      setCapturedReceiptUri,
      notifications: activeNotifications,
      addNotification,
      toggleReadNotification,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearNotifications,
      hasUnreadNotification,
      unreadNotificationCount,
      activeTab,
      setActiveTab,
    }),
    [
      currentTime,
      currentTimeStr,
      currentLiveDateStr,
      currentLiveTimeWithSeconds,
      activeSchedules,
      addSchedule,
      updateSchedule,
      deleteSchedule,
      toggleCompleteSchedule,
      currentYear,
      currentMonth,
      selectedDay,
      selectedDateKey,
      formattedSelectedDate,
      setSelectedDay,
      selectDateByKey,
      prevMonth,
      nextMonth,
      monthName,
      searchQuery,
      filteredSchedules,
      profiles,
      selectedProfileId,
      selectProfile,
      addProfile,
      deleteProfile,
      currentProfile,
      resetStore,
      activeFinanceData,
      updateFinanceData,
      activeTransactions,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      capturedReceiptUri,
      activeNotifications,
      addNotification,
      toggleReadNotification,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearNotifications,
      hasUnreadNotification,
      unreadNotificationCount,
      activeTab,
    ],
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
};

export default AppContext;
