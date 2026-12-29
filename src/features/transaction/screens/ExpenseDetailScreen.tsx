import { showSnackbar } from "@/components/AppSnackbar";
import {
  BorderRadius,
  Colors,
  MaxContentWidth,
  Spacing,
} from "@/constants/theme";
import { useApp } from "@/context/AppContext";
import { PeriodFilterMode, TransactionItem } from "@/types";
import {
  filterTransactionsByPeriod,
  MONTH_SHORT_ID,
  parseAmountToNumber,
} from "@/utils/dateUtils";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  ListRenderItem,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { DetailHeader } from "../components/DetailHeader";
import { DetailSummaryCard } from "../components/DetailSummaryCard";
import {
  CategoryBreakdownCard,
  CategoryPickerField,
  EXPENSE_CATEGORIES,
  exportTransactionsCsv,
  formatThousandsInput,
} from "../components/CategoryPickerField";
import {
  DatePickerField,
  DeleteTransactionModal,
} from "../components/DatePickerField";
import { PeriodFilter } from "../components/PeriodFilter";
import {
  ReceiptPhotoField,
  ReceiptPreviewModal,
} from "../components/ReceiptPhotoField";
import { TransactionItemCard } from "../components/TransactionItemCard";

const PAGE_SIZE = 15;

export const ExpenseDetailScreen: React.FC = () => {
  const router = useRouter();
  const {
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    capturedReceiptUri,
    setCapturedReceiptUri,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  // Period Filter State (Hari, Bulan, Tahun, Semua)
  const [filterMode, setFilterMode] = useState<PeriodFilterMode>("month");
  const [selectedPeriod, setSelectedPeriod] = useState<{
    label: string;
    period: string;
    options?: { year?: number; month?: number; day?: number };
  }>(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth();
    return {
      label: "Bulan Ini",
      period: `${MONTH_SHORT_ID[m]} ${y}`,
      options: { year: y, month: m },
    };
  });

  // Modal Tambah / Edit Pengeluaran
  const [isAddModalVisible, setIsAddModalVisible] = useState<boolean>(false);
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionItem | null>(null);
  const [newTitle, setNewTitle] = useState<string>("");
  const [newAmount, setNewAmount] = useState<string>("");
  const [newCategory, setNewCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [newNote, setNewNote] = useState<string>("");
  const [newDate, setNewDate] = useState<string>("");
  const [newReceiptUri, setNewReceiptUri] = useState<string | null>(null);
  const [modalFormError, setModalFormError] = useState<string>("");
  const [previewReceiptItem, setPreviewReceiptItem] =
    useState<TransactionItem | null>(null);
  const [transactionToDelete, setTransactionToDelete] =
    useState<TransactionItem | null>(null);
  const waitingForCameraRef = useRef<boolean>(false);

  useEffect(() => {
    if (capturedReceiptUri && waitingForCameraRef.current) {
      setNewReceiptUri(capturedReceiptUri);
      setCapturedReceiptUri(null);
      waitingForCameraRef.current = false;
      setIsAddModalVisible(true);
    }
  }, [capturedReceiptUri, setCapturedReceiptUri]);

  const openAddModal = () => {
    setEditingTransaction(null);
    setNewTitle("");
    setNewAmount("");
    setNewCategory(EXPENSE_CATEGORIES[0]);
    setNewNote("");
    setNewReceiptUri(null);
    setModalFormError("");
    let defaultDate = "";
    if (filterMode === "day" && selectedPeriod.options?.day) {
      const d = selectedPeriod.options.day;
      const m = selectedPeriod.options.month ?? new Date().getMonth();
      const y = selectedPeriod.options.year ?? new Date().getFullYear();
      defaultDate = `${d} ${MONTH_SHORT_ID[m]} ${y}`;
    } else {
      const now = new Date();
      defaultDate = `${now.getDate()} ${MONTH_SHORT_ID[now.getMonth()]} ${now.getFullYear()}`;
    }
    setNewDate(defaultDate);
    setIsAddModalVisible(true);
  };

  const openEditModal = useCallback((item: TransactionItem) => {
    setEditingTransaction(item);
    setNewTitle(item.title);
    const numVal = item.numericAmount ?? parseAmountToNumber(item.amount);
    setNewAmount(numVal > 0 ? formatThousandsInput(String(numVal)) : "");
    setNewCategory(item.category || EXPENSE_CATEGORIES[0]);
    setNewNote(item.note || "");
    setNewDate(item.date ? item.date.split(",")[0].trim() : "");
    setNewReceiptUri(item.receiptUri || null);
    setModalFormError("");
    setIsAddModalVisible(true);
  }, []);

  const showFeedback = (msg: string) => {
    showSnackbar({ message: msg, type: "success" });
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const onRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    setRefreshing(true);
    setVisibleCount(PAGE_SIZE);
    refreshTimerRef.current = setTimeout(() => {
      setRefreshing(false);
      showFeedback("Data pengeluaran berhasil dimuat ulang");
    }, 500);
  }, []);

  // Filter khusus transaksi pengeluaran
  const expenseTransactions = useMemo(() => {
    return transactions.filter((item) => item.type === "expense");
  }, [transactions]);

  // Filter berdasarkan periode (Hari, Bulan, Tahun, Semua)
  const periodFiltered = useMemo(() => {
    return filterTransactionsByPeriod(
      expenseTransactions,
      filterMode,
      selectedPeriod.options,
    );
  }, [expenseTransactions, filterMode, selectedPeriod.options]);

  // Filter berdasarkan kata kunci pencarian
  const filteredTransactions = useMemo(() => {
    if (!searchQuery.trim()) return periodFiltered;
    const query = searchQuery.toLowerCase();
    return periodFiltered.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        (item.note && item.note.toLowerCase().includes(query)) ||
        item.date.toLowerCase().includes(query) ||
        item.amount.toLowerCase().includes(query) ||
        item.balance.toLowerCase().includes(query),
    );
  }, [periodFiltered, searchQuery]);

  // Hitung total nominal pengeluaran dari hasil filter
  const totalAmount = useMemo(() => {
    return filteredTransactions.reduce((acc, curr) => {
      if (curr.numericAmount) return acc + curr.numericAmount;
      return acc + parseAmountToNumber(curr.amount);
    }, 0);
  }, [filteredTransactions]);

  const formatRupiah = (val: number): string => {
    return (
      "IDR  " + val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + ",00"
    );
  };

  const handleSelectMode = (mode: PeriodFilterMode) => {
    setFilterMode(mode);
  };

  const handleSelectPeriod = (
    mode: PeriodFilterMode,
    label: string,
    periodText: string,
    options?: { year?: number; month?: number; day?: number },
  ) => {
    setFilterMode(mode);
    setSelectedPeriod({ label, period: periodText, options });
  };

  // Simpan Pengeluaran Baru
  const handleSaveNewExpense = () => {
    const amountNum = parseInt(newAmount.replace(/[^0-9]/g, ""), 10);
    if (!newTitle.trim()) {
      const msg = "Silakan masukkan keterangan pengeluaran.";
      setModalFormError(msg);
      showSnackbar({ message: msg, type: "warning" });
      return;
    }
    if (isNaN(amountNum) || amountNum <= 0) {
      const msg = "Silakan masukkan nominal pengeluaran yang valid.";
      setModalFormError(msg);
      showSnackbar({ message: msg, type: "warning" });
      return;
    }

    setModalFormError("");

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, {
        title: newTitle.trim(),
        amount: amountNum,
        category: newCategory,
        note: newNote.trim() || undefined,
        date: newDate.trim() || undefined,
        receiptUri: newReceiptUri,
      });
      setEditingTransaction(null);
      setNewTitle("");
      setNewAmount("");
      setNewNote("");
      setNewDate("");
      setNewReceiptUri(null);
      setIsAddModalVisible(false);
      showFeedback("Pengeluaran berhasil diperbarui!");
      return;
    }

    addTransaction({
      title: newTitle.trim(),
      amount: amountNum,
      type: "expense",
      category: newCategory,
      note: newNote.trim() || undefined,
      date: newDate.trim() || undefined,
      receiptUri: newReceiptUri || undefined,
    });

    setNewTitle("");
    setNewAmount("");
    setNewNote("");
    setNewDate("");
    setNewReceiptUri(null);
    setIsAddModalVisible(false);

    showFeedback(
      `Pengeluaran baru berhasil disimpan pada tanggal ${newDate.trim() || "hari ini"}!`,
    );
  };

  const paginatedTransactions = useMemo(
    () => filteredTransactions.slice(0, visibleCount),
    [filteredTransactions, visibleCount],
  );
  const hasMoreItems = filteredTransactions.length > visibleCount;

  const keyExtractor = useCallback((item: TransactionItem) => item.id, []);

  const renderTransactionItem: ListRenderItem<TransactionItem> = useCallback(
    ({ item }) => (
      <View style={styles.responsiveWrapper}>
        <TransactionItemCard
          title={item.title}
          note={item.note}
          date={item.date}
          amount={item.amount}
          balance={item.balance}
          type="expense"
          category={item.category}
          receiptUri={item.receiptUri}
          onEdit={() => openEditModal(item)}
          onDelete={() => setTransactionToDelete(item)}
          onPress={() => {
            if (item.receiptUri) {
              setPreviewReceiptItem(item);
            } else {
              showFeedback(
                `Detail: ${item.title} (${item.amount}) pada ${item.date}`,
              );
            }
          }}
        />
      </View>
    ),
    [openEditModal],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.responsiveWrapper}>
        {/* Filter Periode (Hari, Bulan, Tahun, Semua) */}
        <PeriodFilter
          currentMode={filterMode}
          currentLabel={selectedPeriod.label}
          currentPeriodText={selectedPeriod.period}
          onSelectMode={handleSelectMode}
          onSelectPeriod={handleSelectPeriod}
        />

        {/* Card Utama Top (Summary Card) */}
        <DetailSummaryCard
          title="Total Pengeluaran"
          amount={formatRupiah(totalAmount)}
          transactionCount={filteredTransactions.length}
        />

        {/* Ringkasan per Kategori */}
        <CategoryBreakdownCard
          transactions={filteredTransactions}
          type="expense"
        />

        {/* Riwayat Transaksi Section Header */}
        <View style={styles.historySection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionBadge}>
              <Text style={styles.sectionBadgeText}>Riwayat Transaksi</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                style={styles.exportBtnSmall}
                onPress={async () => {
                  const ok = await exportTransactionsCsv(
                    filteredTransactions,
                    "pengeluaran",
                  );
                  if (!ok) {
                    showFeedback("Tidak ada transaksi untuk diekspor.");
                  } else if (Platform.OS === "web") {
                    showFeedback("Rekap CSV pengeluaran berhasil diunduh!");
                  }
                }}
                hitSlop={8}
              >
                <Ionicons
                  name="download-outline"
                  size={15}
                  color={Colors.primary}
                />
                <Text style={styles.exportBtnSmallText}>CSV</Text>
              </Pressable>
              <Pressable
                style={styles.addBtnSmall}
                onPress={openAddModal}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={Colors.white} />
                <Text style={styles.addBtnSmallText}>Tambah</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    ),
    [
      filterMode,
      selectedPeriod.label,
      selectedPeriod.period,
      totalAmount,
      filteredTransactions,
    ],
  );

  const listEmpty = useMemo(
    () => (
      <View style={styles.responsiveWrapper}>
        <View style={styles.emptyContainer}>
          <Ionicons
            name="card-outline"
            size={40}
            color="#A2B4B7"
            style={{ marginBottom: 8 }}
          />
          <Text style={styles.emptyTitle}>Tidak ada transaksi</Text>
          <Text style={styles.emptyText}>
            {searchQuery.trim()
              ? `Tidak ditemukan transaksi dengan kata kunci "${searchQuery}"`
              : `Tidak ada pengeluaran pada periode ${selectedPeriod.label} (${selectedPeriod.period}).`}
          </Text>
        </View>
      </View>
    ),
    [searchQuery, selectedPeriod.label, selectedPeriod.period],
  );

  const listFooter = useMemo(() => {
    if (!hasMoreItems) return undefined;
    return (
      <View style={styles.responsiveWrapper}>
        <Pressable
          style={styles.loadMoreBtn}
          onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
          accessibilityRole="button"
          accessibilityLabel="Muat lebih banyak transaksi pengeluaran"
        >
          <Text style={styles.loadMoreBtnText}>
            Muat Lebih Banyak ({filteredTransactions.length - visibleCount} lagi)
          </Text>
        </Pressable>
      </View>
    );
  }, [hasMoreItems, filteredTransactions.length, visibleCount]);

  return (
    <View style={styles.rootContainer}>
      <StatusBar {...({ barStyle: "light-content", backgroundColor: Colors.primary } as any)} />

      {/* Header Bar */}
      <DetailHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onBackPress={handleBack}
      />

      <FlatList
        data={paginatedTransactions}
        keyExtractor={keyExtractor}
        renderItem={renderTransactionItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      />

      {/* Modal Tambah Pengeluaran */}
      <Modal
        visible={isAddModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setIsAddModalVisible(false)}
        >
          <Pressable
            style={styles.modalFormCard}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalFormHeader}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Ionicons name="arrow-down-circle" size={24} color="#C0392B" />
                <Text style={styles.modalFormTitle}>
                  {editingTransaction ? "Edit Pengeluaran" : "Tambah Pengeluaran"}
                </Text>
              </View>
              <Pressable
                onPress={() => setIsAddModalVisible(false)}
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color="#7F8C8D" />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Deskripsi / Keperluan</Text>
              <TextInput
                style={styles.inputField}
                placeholder="Contoh: Makan siang, Bensin, Belanja..."
                placeholderTextColor="#98A2B3"
                value={newTitle}
                onChangeText={(val) => {
                  setNewTitle(val);
                  if (modalFormError) setModalFormError("");
                }}
              />
            </View>

            <CategoryPickerField
              type="expense"
              value={newCategory}
              onChange={setNewCategory}
            />

            <DatePickerField value={newDate} onChange={setNewDate} />

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Nominal (Rp)</Text>
              <TextInput
                style={styles.inputField}
                placeholder="Contoh: 50.000"
                placeholderTextColor="#98A2B3"
                keyboardType="numeric"
                value={newAmount}
                onChangeText={(val) => {
                  setNewAmount(formatThousandsInput(val));
                  if (modalFormError) setModalFormError("");
                }}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Catatan (Opsional)</Text>
              <TextInput
                style={styles.inputField}
                placeholder="Catatan tambahan..."
                placeholderTextColor="#98A2B3"
                value={newNote}
                onChangeText={setNewNote}
              />
            </View>

            <ReceiptPhotoField
              receiptUri={newReceiptUri}
              type="expense"
              onOpenCamera={() => {
                waitingForCameraRef.current = true;
                setIsAddModalVisible(false);
                router.push("/camera?mode=expense" as any);
              }}
              onSelectDocument={(uri) => setNewReceiptUri(uri)}
              onRemovePhoto={() => setNewReceiptUri(null)}
            />

            {modalFormError ? (
              <View style={styles.modalFormErrorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color="#DC2626"
                />
                <Text style={styles.modalFormErrorText}>{modalFormError}</Text>
              </View>
            ) : null}

            <Pressable
              style={styles.submitModalBtn}
              onPress={handleSaveNewExpense}
            >
              <Text style={styles.submitModalBtnText}>
                {editingTransaction ? "Simpan Perubahan" : "Simpan Pengeluaran"}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ReceiptPreviewModal
        item={previewReceiptItem}
        onClose={() => setPreviewReceiptItem(null)}
      />

      <DeleteTransactionModal
        item={transactionToDelete}
        onCancel={() => setTransactionToDelete(null)}
        onConfirm={() => {
          if (transactionToDelete) {
            deleteTransaction(transactionToDelete.id);
            setTransactionToDelete(null);
            showFeedback("Pengeluaran berhasil dihapus dan saldo disesuaikan!");
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl + 16,
  },
  responsiveWrapper: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
  },
  historySection: {
    marginTop: Spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  sectionBadge: {
    backgroundColor: "#35575C",
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    alignSelf: "flex-start",
  },
  sectionBadgeText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  addBtnSmall: {
    backgroundColor: "#C0392B",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
  },
  exportBtnSmall: {
    backgroundColor: "#E0F2F1",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
  },
  exportBtnSmallText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  addBtnSmallText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: "700",
  },
  itemsList: {
    width: "100%",
  },
  emptyContainer: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#D5DBDB",
    marginVertical: Spacing.md,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 12.5,
    textAlign: "center",
    maxWidth: 280,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  modalFormCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  modalFormHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  modalFormTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  inputGroup: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 5,
  },
  inputField: {
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  submitModalBtn: {
    backgroundColor: "#C0392B",
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    marginTop: Spacing.xs,
  },
  modalFormErrorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: Spacing.sm,
  },
  modalFormErrorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: "#DC2626",
  },
  submitModalBtnText: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 13.5,
  },
  loadMoreBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: BorderRadius.md,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  loadMoreBtnText: {
    color: Colors.primary,
    fontSize: 12.5,
    fontWeight: "700",
  },
});

export default ExpenseDetailScreen;
