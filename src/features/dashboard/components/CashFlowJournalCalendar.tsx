import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { TransactionItem } from "@/types";
import {
  MONTH_NAMES_ID,
  parseAmountToNumber,
  parseTransactionDate,
} from "@/utils/dateUtils";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

interface CashFlowJournalCalendarProps {
  year: number;
  month: number; // 0-11
  transactions: TransactionItem[];
}

interface DaySummary {
  income: number;
  expense: number;
  net: number;
  items: TransactionItem[];
}

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const formatCompactNet = (net: number): string => {
  const sign = net > 0 ? "+" : net < 0 ? "-" : "";
  const abs = Math.abs(net);
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${sign}${val}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}${abs}`;
};

const formatRupiah = (val: number): string => {
  return "Rp " + val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + ",00";
};

/**
 * Kalender Jurnal Keuangan Harian (ala Trading Journal Daily P&L Grid).
 * Menampilkan kotak per hari dalam satu bulan dengan warna hijau (surplus)
 * dan merah (defisit), serta rincian transaksi saat tanggal dipilih.
 */
export const CashFlowJournalCalendar: React.FC<CashFlowJournalCalendarProps> = ({
  year,
  month,
  transactions,
}) => {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  // Reset pilihan tanggal ketika bulan/tahun berubah
  useEffect(() => {
    setSelectedDay(null);
  }, [year, month]);

  const dailyMap = useMemo(() => {
    const map: Record<number, DaySummary> = {};
    transactions.forEach((t) => {
      const d = parseTransactionDate(t);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        if (!map[day]) {
          map[day] = { income: 0, expense: 0, net: 0, items: [] };
        }
        const amt =
          typeof t.numericAmount === "number"
            ? t.numericAmount
            : parseAmountToNumber(t.amount);
        if (t.type === "income") {
          map[day].income += amt;
          map[day].net += amt;
        } else {
          map[day].expense += amt;
          map[day].net -= amt;
        }
        map[day].items.push(t);
      }
    });
    return map;
  }, [transactions, year, month]);

  const weeks = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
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
  }, [year, month]);

  const selectedDayData = selectedDay ? dailyMap[selectedDay] : null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Jurnal Harian</Text>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#16A34A" }]} />
            <Text style={styles.legendText}>Surplus</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "#DC2626" }]} />
            <Text style={styles.legendText}>Defisit</Text>
          </View>
        </View>
      </View>

      {/* Weekday Headers */}
      <View style={styles.weekRow}>
        {WEEKDAYS.map((dayName) => (
          <View key={dayName} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{dayName}</Text>
          </View>
        ))}
      </View>

      {/* Calendar Grid */}
      <View style={styles.gridWrapper}>
        {weeks.map((row, rowIdx) => (
          <View key={`row-${rowIdx}`} style={styles.weekRow}>
            {row.map((dayNum, colIdx) => {
              if (dayNum === null) {
                return (
                  <View
                    key={`empty-${rowIdx}-${colIdx}`}
                    style={styles.emptyCell}
                  />
                );
              }

              const info = dailyMap[dayNum];
              const hasTx = !!info && info.items.length > 0;
              const isSurplus = hasTx && info.net > 0;
              const isDefisit = hasTx && info.net < 0;
              const isSelected = selectedDay === dayNum;

              return (
                <Pressable
                  key={`day-${dayNum}`}
                  style={[
                    styles.dayCell,
                    isSurplus && styles.dayCellSurplus,
                    isDefisit && styles.dayCellDefisit,
                    hasTx && !isSurplus && !isDefisit && styles.dayCellEven,
                    isSelected && styles.dayCellSelected,
                  ]}
                  onPress={() =>
                    setSelectedDay((prev) => (prev === dayNum ? null : dayNum))
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Tanggal ${dayNum} ${MONTH_NAMES_ID[month]}`}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      isSurplus && { color: "#14532D" },
                      isDefisit && { color: "#7F1D1D" },
                    ]}
                  >
                    {dayNum}
                  </Text>
                  {hasTx ? (
                    <Text
                      style={[
                        styles.dayNetText,
                        isSurplus && { color: "#15803D" },
                        isDefisit && { color: "#B91C1C" },
                      ]}
                      numberOfLines={1}
                    >
                      {formatCompactNet(info.net)}
                    </Text>
                  ) : (
                    <Text style={styles.dayEmptyDash}>-</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Selected Day Detail Box */}
      {selectedDay !== null && (
        <View style={styles.detailBox}>
          <View style={styles.detailHeader}>
            <Text style={styles.detailTitle}>
              {selectedDay} {MONTH_NAMES_ID[month]} {year}
            </Text>
            <Pressable onPress={() => setSelectedDay(null)} hitSlop={8}>
              <Ionicons name="close-circle-outline" size={18} color="#64748B" />
            </Pressable>
          </View>

          {selectedDayData && selectedDayData.items.length > 0 ? (
            <>
              <View style={styles.detailSummaryRow}>
                <Text style={[styles.detailSummaryText, { color: "#1E8449" }]}>
                  Masuk: {formatRupiah(selectedDayData.income)}
                </Text>
                <Text style={[styles.detailSummaryText, { color: "#C0392B" }]}>
                  Keluar: {formatRupiah(selectedDayData.expense)}
                </Text>
              </View>
              {selectedDayData.items.map((item, idx) => (
                <View key={`${item.id}-${idx}`} style={styles.detailItemRow}>
                  <Text style={styles.detailItemTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.detailItemAmount,
                      {
                        color:
                          item.type === "income" ? "#1E8449" : "#C0392B",
                      },
                    ]}
                  >
                    {item.type === "income" ? "+" : "-"} {item.amount}
                  </Text>
                </View>
              ))}
            </>
          ) : (
            <Text style={styles.detailEmptyText}>
              Tidak ada transaksi pada tanggal ini.
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },
  weekRow: {
    flexDirection: "row",
    gap: 4,
    marginBottom: 4,
  },
  weekdayCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 2,
  },
  weekdayText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#64748B",
  },
  gridWrapper: {
    marginTop: 2,
  },
  emptyCell: {
    flex: 1,
    height: 44,
  },
  dayCell: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  dayCellSurplus: {
    backgroundColor: "#DCFCE7",
    borderColor: "#86EFAC",
  },
  dayCellDefisit: {
    backgroundColor: "#FEE2E2",
    borderColor: "#FCA5A5",
  },
  dayCellEven: {
    backgroundColor: "#E0F2F1",
    borderColor: "#99F6E4",
  },
  dayCellSelected: {
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  dayNumber: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },
  dayNetText: {
    fontSize: 9,
    fontWeight: "700",
    marginTop: 2,
  },
  dayEmptyDash: {
    fontSize: 9,
    color: "#CBD5E1",
    marginTop: 1,
  },
  detailBox: {
    marginTop: Spacing.sm,
    backgroundColor: "#F8FAFB",
    borderRadius: BorderRadius.md,
    padding: Spacing.sm + 2,
    borderWidth: 1,
    borderColor: "#DCE7E8",
  },
  detailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  detailTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    color: Colors.primary,
  },
  detailSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  detailSummaryText: {
    fontSize: 11,
    fontWeight: "700",
  },
  detailItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 3,
    gap: 8,
  },
  detailItemTitle: {
    flex: 1,
    fontSize: 11.5,
    color: Colors.textPrimary,
    fontWeight: "500",
  },
  detailItemAmount: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  detailEmptyText: {
    fontSize: 11.5,
    color: "#64748B",
    fontStyle: "italic",
  },
});
