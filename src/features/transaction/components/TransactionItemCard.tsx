import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { TransactionType } from "@/types";
import { Ionicons } from "@expo/vector-icons";

export interface TransactionItemCardProps {
  title: string;
  note?: string;
  date: string;
  amount: string;
  balance: string;
  type: TransactionType;
  category?: string;
  receiptUri?: string;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

const TransactionItemCardComponent: React.FC<TransactionItemCardProps> = ({
  title,
  note,
  date,
  amount,
  balance,
  type,
  category,
  receiptUri,
  onPress,
  onEdit,
  onDelete,
}) => {
  const isIncome = type === "income";
  const balanceDisplay = balance.startsWith("Saldo:")
    ? balance
    : `Saldo: ${balance}`;

  return (
    <View style={styles.cardContainer}>
      <Pressable
        style={({ pressed }) => [
          styles.mainTouchable,
          pressed && styles.cardPressed,
        ]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${note ? note + ", " : ""}${date}, ${amount}, ${balanceDisplay}`}
      >
        {/* Left Column: Info Transaksi */}
        <View style={styles.leftColumn}>
          <Text style={styles.titleText} numberOfLines={1}>
            {title}
          </Text>
          {note ? (
            <Text style={styles.noteText} numberOfLines={1}>
              {note}
            </Text>
          ) : null}
          <Text style={styles.dateText}>{date}</Text>
          <View style={styles.badgesRow}>
            {category ? (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{category}</Text>
              </View>
            ) : null}
            {receiptUri ? (
              <View style={styles.receiptBadge}>
                <Ionicons
                  name="document-attach-outline"
                  size={11}
                  color={Colors.primary}
                />
                <Text style={styles.receiptBadgeText}>Ada Bukti</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Nominal & Saldo */}
        <View style={styles.rightColumn}>
          <Text style={styles.amountText} numberOfLines={1}>
            {amount}
          </Text>
          <View
            style={[
              styles.balanceBadge,
              isIncome ? styles.incomeBadge : styles.expenseBadge,
            ]}
          >
            <Text
              style={[
                styles.balanceText,
                isIncome ? styles.incomeBadgeText : styles.expenseBadgeText,
              ]}
            >
              {balanceDisplay}
            </Text>
          </View>
        </View>
      </Pressable>

      {/* Sibling Action Buttons (Edit & Delete) - tidak nested di dalam button utama */}
      {onEdit || onDelete ? (
        <View style={styles.actionButtonsCol}>
          {onEdit ? (
            <Pressable
              style={({ pressed }) => [
                styles.editIconBtn,
                pressed && { opacity: 0.7 },
              ]}
              onPress={onEdit}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${title}`}
            >
              <Ionicons
                name="create-outline"
                size={17}
                color={Colors.primary}
              />
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable
              style={({ pressed }) => [
                styles.deleteIconBtn,
                pressed && { opacity: 0.7 },
              ]}
              onPress={onDelete}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Hapus ${title}`}
            >
              <Ionicons name="trash-outline" size={17} color="#C0392B" />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

export const TransactionItemCard = React.memo(TransactionItemCardComponent);

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    borderColor: "#374F53",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  mainTouchable: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardPressed: {
    opacity: 0.85,
  },
  leftColumn: {
    flex: 1,
    paddingRight: Spacing.md,
    justifyContent: "center",
  },
  titleText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1C2E33",
    letterSpacing: 0.1,
  },
  noteText: {
    fontSize: 12,
    fontWeight: "400",
    color: "#4A5B60",
    marginTop: 2,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  categoryBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#334155",
  },
  receiptBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: "#E0F2F1",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  receiptBadgeText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: Colors.primary,
  },
  actionButtonsCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: 8,
  },
  editIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F0F4F5",
    justifyContent: "center",
    alignItems: "center",
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
  },
  dateText: {
    fontSize: 11,
    fontWeight: "400",
    color: "#7C8C91",
    marginTop: 2,
  },
  rightColumn: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  amountText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1C2E33",
    marginBottom: 5,
  },
  balanceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  incomeBadge: {
    backgroundColor: Colors.incomeBg,
  },
  expenseBadge: {
    backgroundColor: Colors.expenseBg,
  },
  balanceText: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  incomeBadgeText: {
    color: Colors.incomeText,
  },
  expenseBadgeText: {
    color: Colors.expenseText,
  },
});

export default TransactionItemCard;
