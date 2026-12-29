import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { TransactionItem, TransactionType } from "@/types";
import { parseAmountToNumber } from "@/utils/dateUtils";
import React, { useMemo } from "react";
import { Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";

export const INCOME_CATEGORIES = [
  "Gaji",
  "Bonus",
  "Freelance",
  "Investasi",
  "Lainnya",
];

export const EXPENSE_CATEGORIES = [
  "Makan & Minum",
  "Transport",
  "Belanja",
  "Tagihan",
  "Hiburan",
  "Lainnya",
];

export const formatThousandsInput = (raw: string): string => {
  const digits = raw.replace(/[^0-9]/g, "").replace(/^0+/, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

export const exportTransactionsCsv = async (
  items: TransactionItem[],
  filenamePrefix: string,
): Promise<boolean> => {
  if (!items.length) return false;

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = ["Tanggal", "Tipe", "Kategori", "Deskripsi", "Nominal", "Catatan"].join(",");
  const rows = items.map((item) => {
    const amountNum = item.numericAmount ?? parseAmountToNumber(item.amount);
    const typeLabel = item.type === "income" ? "Pemasukan" : "Pengeluaran";
    const cat = item.category || typeLabel;
    return [
      escapeCsv(item.date || ""),
      escapeCsv(typeLabel),
      escapeCsv(cat),
      escapeCsv(item.title || ""),
      String(amountNum),
      escapeCsv(item.note || ""),
    ].join(",");
  });

  const csvContent = [header, ...rows].join("\n");

  if (Platform.OS === "web" && typeof document !== "undefined") {
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  }

  await Share.share({
    title: `Rekap ${filenamePrefix} VORFÍNE`,
    message: csvContent,
  });
  return true;
};

interface CategoryPickerFieldProps {
  type: TransactionType;
  value: string;
  onChange: (category: string) => void;
}

export const CategoryPickerField: React.FC<CategoryPickerFieldProps> = ({
  type,
  value,
  onChange,
}) => {
  const options = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Kategori</Text>
      <View style={styles.chipsRow}>
        {options.map((cat) => {
          const isSelected = value === cat;
          return (
            <Pressable
              key={cat}
              style={[
                styles.chip,
                isSelected &&
                  (type === "income"
                    ? styles.chipSelectedIncome
                    : styles.chipSelectedExpense),
              ]}
              onPress={() => onChange(cat)}
            >
              <Text
                style={[styles.chipText, isSelected && styles.chipTextSelected]}
              >
                {cat}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

interface CategoryBreakdownCardProps {
  transactions: TransactionItem[];
  type: TransactionType;
}

const formatRupiah = (val: number): string => {
  return "Rp " + val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + ",00";
};

export const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = ({
  transactions,
  type,
}) => {
  const breakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    let grandTotal = 0;

    transactions.forEach((t) => {
      const cat =
        t.category || (type === "income" ? "Pemasukan" : "Lainnya");
      const amt = t.numericAmount ?? parseAmountToNumber(t.amount);
      totals[cat] = (totals[cat] || 0) + amt;
      grandTotal += amt;
    });

    const entries = Object.entries(totals)
      .map(([category, amount]) => ({
        category,
        amount,
        percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);

    return entries;
  }, [transactions, type]);

  if (!breakdown.length) return null;

  const barColor = type === "income" ? "#1E8449" : "#C0392B";

  return (
    <View style={styles.breakdownCard}>
      <Text style={styles.breakdownTitle}>
        Ringkasan per Kategori ({type === "income" ? "Pemasukan" : "Pengeluaran"})
      </Text>
      {breakdown.map((entry) => (
        <View key={entry.category} style={styles.breakdownRow}>
          <View style={styles.breakdownHeader}>
            <Text style={styles.breakdownCat}>{entry.category}</Text>
            <Text style={styles.breakdownAmt}>
              {formatRupiah(entry.amount)} ({entry.percent}%)
            </Text>
          </View>
          <View style={styles.barBg}>
            <View
              style={[
                styles.barFill,
                { width: `${entry.percent}%`, backgroundColor: barColor },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: BorderRadius.round,
    backgroundColor: "#F2F4F7",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  chipSelectedIncome: {
    backgroundColor: "#1E8449",
    borderColor: "#1E8449",
  },
  chipSelectedExpense: {
    backgroundColor: "#C0392B",
    borderColor: "#C0392B",
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#475569",
  },
  chipTextSelected: {
    color: Colors.white,
  },
  breakdownCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  breakdownTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  breakdownRow: {
    marginBottom: 8,
  },
  breakdownHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  breakdownCat: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  breakdownAmt: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#64748B",
  },
  barBg: {
    height: 6,
    backgroundColor: "#F1F5F9",
    borderRadius: 3,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
  },
});
