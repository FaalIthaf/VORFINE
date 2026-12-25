import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { TransactionItem } from "@/types";
import {
  MONTH_NAMES_ID,
  MONTH_SHORT_ID,
  parseTransactionDate,
} from "@/utils/dateUtils";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

interface DatePickerFieldProps {
  label?: string;
  value: string;
  onChange: (formattedDate: string) => void;
}

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const formatDateStr = (d: number, m: number, y: number) =>
  `${d} ${MONTH_SHORT_ID[m]} ${y}`;

/**
 * Komponen pemilih tanggal transaksi berbentuk Kalender interaktif (lintas platform Android/iOS/Web).
 */
export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label = "Tanggal Transaksi",
  value,
  onChange,
}) => {
  const initialDate = useMemo(
    () => (value ? parseTransactionDate({ date: value }) : new Date()),
    [value],
  );

  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDay, setSelectedDay] = useState(initialDate.getDate());
  const [selectedMonth, setSelectedMonth] = useState(initialDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(initialDate.getFullYear());

  const openPicker = () => {
    const parsed = value ? parseTransactionDate({ date: value }) : new Date();
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    setSelectedDay(parsed.getDate());
    setSelectedMonth(parsed.getMonth());
    setSelectedYear(parsed.getFullYear());
    setIsOpen(true);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const weeks = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [viewYear, viewMonth]);

  const today = new Date();

  const selectDateAndClose = (dayNum: number) => {
    setSelectedDay(dayNum);
    setSelectedMonth(viewMonth);
    setSelectedYear(viewYear);
    onChange(formatDateStr(dayNum, viewMonth, viewYear));
    setIsOpen(false);
  };

  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>

      <Pressable style={styles.selectorBtn} onPress={openPicker}>
        <View style={styles.selectorLeft}>
          <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
          <Text style={styles.selectorValue}>
            {value || formatDateStr(selectedDay, selectedMonth, selectedYear)}
          </Text>
        </View>
        <Text style={styles.changeHint}>Pilih Kalender</Text>
      </Pressable>

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setIsOpen(false)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pilih Tanggal Transaksi</Text>
              <Pressable onPress={() => setIsOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color="#526569" />
              </Pressable>
            </View>

            {/* Navigasi Bulan & Tahun */}
            <View style={styles.monthNavRow}>
              <Pressable
                style={styles.monthNavBtn}
                onPress={handlePrevMonth}
                hitSlop={8}
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={Colors.primary}
                />
              </Pressable>
              <Text style={styles.monthNavTitle}>
                {MONTH_NAMES_ID[viewMonth]} {viewYear}
              </Text>
              <Pressable
                style={styles.monthNavBtn}
                onPress={handleNextMonth}
                hitSlop={8}
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={Colors.primary}
                />
              </Pressable>
            </View>

            {/* Nama Hari (Min - Sab) */}
            <View style={styles.weekRow}>
              {WEEKDAYS.map((w) => (
                <View key={w} style={styles.weekdayCell}>
                  <Text style={styles.weekdayText}>{w}</Text>
                </View>
              ))}
            </View>

            {/* Grid Tanggal */}
            <View style={styles.calendarGrid}>
              {weeks.map((row, rowIdx) => (
                <View key={`row-${rowIdx}`} style={styles.weekRow}>
                  {row.map((dayNum, colIdx) => {
                    if (dayNum === null) {
                      return (
                        <View
                          key={`empty-${rowIdx}-${colIdx}`}
                          style={styles.dayCellEmpty}
                        />
                      );
                    }

                    const isSelected =
                      dayNum === selectedDay &&
                      viewMonth === selectedMonth &&
                      viewYear === selectedYear;
                    const isToday =
                      dayNum === today.getDate() &&
                      viewMonth === today.getMonth() &&
                      viewYear === today.getFullYear();

                    return (
                      <Pressable
                        key={`day-${dayNum}`}
                        style={[
                          styles.dayCell,
                          isToday && !isSelected && styles.dayCellToday,
                          isSelected && styles.dayCellSelected,
                        ]}
                        onPress={() => selectDateAndClose(dayNum)}
                      >
                        <Text
                          style={[
                            styles.dayCellText,
                            isToday && !isSelected && styles.dayCellTodayText,
                            isSelected && styles.dayCellSelectedText,
                          ]}
                        >
                          {dayNum}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

interface DeleteTransactionModalProps {
  item: TransactionItem | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Modal konfirmasi hapus transaksi (kompatibel Android, iOS, dan Web).
 */
export const DeleteTransactionModal: React.FC<DeleteTransactionModalProps> = ({
  item,
  onCancel,
  onConfirm,
}) => {
  if (!item) return null;

  return (
    <Modal
      visible={!!item}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.modalBackdrop} onPress={onCancel}>
        <Pressable
          style={styles.modalCard}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.deleteIconCircle}>
            <Ionicons name="trash-outline" size={28} color="#C0392B" />
          </View>
          <Text style={styles.deleteTitle}>Hapus Transaksi?</Text>
          <Text style={styles.deleteDesc}>
            Transaksi "{item.title}" ({item.amount}) akan dihapus dan saldo
            otomatis disesuaikan kembali.
          </Text>
          <View style={styles.deleteActions}>
            <Pressable style={styles.cancelDeleteBtn} onPress={onCancel}>
              <Text style={styles.cancelDeleteText}>Batal</Text>
            </Pressable>
            <Pressable style={styles.confirmDeleteBtn} onPress={onConfirm}>
              <Text style={styles.confirmDeleteText}>Hapus</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fieldGroup: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 5,
  },
  selectorBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  selectorLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  selectorValue: {
    fontSize: 13.5,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  changeHint: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm + 2,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  monthNavRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F4F8F8",
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    marginBottom: Spacing.sm + 2,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.white,
    justifyContent: "center",
    alignItems: "center",
  },
  monthNavTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: Colors.primary,
  },
  weekRow: {
    flexDirection: "row",
    gap: 4,
    marginBottom: 4,
  },
  weekdayCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 4,
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },
  calendarGrid: {
    marginTop: 2,
  },
  dayCellEmpty: {
    flex: 1,
    height: 38,
  },
  dayCell: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: "#E0F2F1",
  },
  dayCellSelected: {
    backgroundColor: Colors.primary,
  },
  dayCellText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  dayCellTodayText: {
    color: Colors.primary,
    fontWeight: "700",
  },
  dayCellSelectedText: {
    color: Colors.white,
    fontWeight: "700",
  },
  deleteIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: Spacing.md,
  },
  deleteTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.textPrimary,
    textAlign: "center",
    marginBottom: 6,
  },
  deleteDesc: {
    fontSize: 13,
    color: "#526569",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: Spacing.lg,
  },
  deleteActions: {
    flexDirection: "row",
    gap: 10,
  },
  cancelDeleteBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: BorderRadius.md,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
  },
  cancelDeleteText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#475569",
  },
  confirmDeleteBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: BorderRadius.md,
    backgroundColor: "#C0392B",
    alignItems: "center",
  },
  confirmDeleteText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: Colors.white,
  },
});
