import { showSnackbar } from "@/components/AppSnackbar";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { ScheduleCategory, ScheduleItem } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableWithoutFeedback,
    View,
} from "react-native";
import { TimeWheelPicker } from "./TimeWheelPicker";

interface AddScheduleModalProps {
  visible: boolean;
  onClose: () => void;
  onSaveSchedule: (schedule: Omit<ScheduleItem, "id" | "completed">) => void;
  defaultDateKey: string;
  defaultFormattedDate: string;
}

const CATEGORIES: ScheduleCategory[] = [
  "Rutinitas",
  "Domestik",
  "Pekerjaan",
  "Lainnya",
];

const REMINDER_OPTIONS = [
  { label: "5 Menit", value: "5 Menit Sebelum" },
  { label: "10 Menit", value: "10 Menit Sebelum" },
  { label: "15 Menit", value: "15 Menit Sebelum" },
  { label: "30 Menit", value: "30 Menit Sebelum" },
  { label: "1 Jam", value: "1 Jam Sebelum" },
];

export const AddScheduleModal: React.FC<AddScheduleModalProps> = ({
  visible,
  onClose,
  onSaveSchedule,
  defaultDateKey,
  defaultFormattedDate,
}) => {
  const [scheduleName, setScheduleName] = useState("");
  const [activityDescription, setActivityDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<ScheduleCategory>("Rutinitas");

  // Date & Time settings
  const [startTimeText, setStartTimeText] = useState("08.00 WIB");
  const [endTimeText, setEndTimeText] = useState("08.00 WIB");
  const [scheduleDateText, setScheduleDateText] =
    useState(defaultFormattedDate);
  const [timePickerTarget, setTimePickerTarget] = useState<
    "start" | "end" | null
  >(null);

  const parseMinutes = (timeStr: string): number => {
    const match = timeStr.match(/(\d{1,2})[.:](\d{1,2})/);
    if (!match) return 0;
    return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  };

  React.useEffect(() => {
    if (visible) {
      setFormError("");
      setScheduleDateText(defaultFormattedDate);
      const now = new Date();
      const h = String(now.getHours()).padStart(2, "0");
      const defaultStart = `${h}.00 WIB`;
      setStartTimeText(defaultStart);
      setEndTimeText(defaultStart);
    }
  }, [visible, defaultFormattedDate]);

  // Alarm & Reminders
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState("10 Menit Sebelum");

  // Reset fields on close
  const handleClose = () => {
    setScheduleName("");
    setActivityDescription("");
    setFormError("");
    setSelectedCategory("Rutinitas");
    setTimePickerTarget(null);
    onClose();
  };

  const handleSave = () => {
    const finalTitle = scheduleName.trim() || activityDescription.trim();
    if (!finalTitle) {
      const msg = "Silakan masukkan nama atau jenis jadwal Anda.";
      setFormError(msg);
      showSnackbar({ message: msg, type: "warning" });
      return;
    }

    setFormError("");

    const timeRange = `${startTimeText} - ${endTimeText}`;

    onSaveSchedule({
      title: finalTitle,
      time: timeRange,
      category: selectedCategory,
      dateKey: defaultDateKey,
      alarmEnabled,
      reminderTime: alarmEnabled ? reminderTime : undefined,
      startTime: startTimeText,
      endTime: endTimeText,
    });

    handleClose();
  };

  return (
    <>
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.backdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.keyboardView}
          >
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalCard}>
                {/* Header */}
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleRow}>
                    <Ionicons
                      name="calendar-outline"
                      size={22}
                      color={Colors.primary}
                    />
                    <Text style={styles.sheetTitle}>Tambah Jadwal Baru</Text>
                  </View>
                  <Pressable onPress={handleClose} hitSlop={8}>
                    <Ionicons name="close" size={22} color="#7F8C8D" />
                  </Pressable>
                </View>

                {/* Field 1: Jadwal Saya */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Jadwal Saya</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Masukkan Nama / Jenis Jadwal"
                    placeholderTextColor="#98A2B3"
                    value={scheduleName}
                    onChangeText={(val) => {
                      setScheduleName(val);
                      if (formError) setFormError("");
                    }}
                  />
                </View>

                {/* Field 2: Waktu Mulai & Selesai */}
                <View style={styles.fieldGroup}>
                  <View style={styles.timeSettingsRow}>
                    <View style={styles.timeCardCol}>
                      <Text style={styles.fieldSubLabel}>Waktu Mulai</Text>
                      <Pressable
                        style={({ pressed }) => [
                          styles.pickerCard,
                          pressed && styles.pressedState,
                        ]}
                        onPress={() => setTimePickerTarget("start")}
                        accessibilityRole="button"
                        accessibilityLabel={`Pilih Waktu Mulai. Waktu saat ini: ${startTimeText}`}
                      >
                        <Ionicons
                          name="time-outline"
                          size={16}
                          color={Colors.primary}
                          style={styles.cardIcon}
                        />
                        <Text style={styles.pickerCardText} numberOfLines={1}>
                          {startTimeText}
                        </Text>
                        <Ionicons
                          name="chevron-down"
                          size={14}
                          color={Colors.textPrimary}
                        />
                      </Pressable>
                    </View>

                    <View style={styles.timeCardCol}>
                      <Text style={styles.fieldSubLabel}>Waktu Selesai</Text>
                      <Pressable
                        style={({ pressed }) => [
                          styles.pickerCard,
                          pressed && styles.pressedState,
                        ]}
                        onPress={() => setTimePickerTarget("end")}
                        accessibilityRole="button"
                        accessibilityLabel={`Pilih Waktu Selesai. Waktu saat ini: ${endTimeText}`}
                      >
                        <Ionicons
                          name="time-outline"
                          size={16}
                          color={Colors.primary}
                          style={styles.cardIcon}
                        />
                        <Text style={styles.pickerCardText} numberOfLines={1}>
                          {endTimeText}
                        </Text>
                        <Ionicons
                          name="chevron-down"
                          size={14}
                          color={Colors.textPrimary}
                        />
                      </Pressable>
                    </View>
                  </View>
                </View>

                {/* Field 3: Jenis Aktivitas & Kategori */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Jenis Aktivitas</Text>
                  <View style={styles.categoryChipsRow}>
                    {CATEGORIES.map((cat) => {
                      const isSelected = selectedCategory === cat;
                      return (
                        <Pressable
                          key={cat}
                          style={[
                            styles.categoryChip,
                            isSelected && styles.categoryChipSelected,
                          ]}
                          onPress={() => setSelectedCategory(cat)}
                        >
                          <Text
                            style={[
                              styles.categoryChipText,
                              isSelected && styles.categoryChipTextSelected,
                            ]}
                          >
                            {cat}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Field 4: Alarm & Pengingat Ringkas */}
                <View style={styles.alarmSection}>
                  <View style={styles.alarmSwitchRow}>
                    <Text style={styles.alarmLabel}>Alarm Aktivitas</Text>
                    <Switch
                      value={alarmEnabled}
                      onValueChange={setAlarmEnabled}
                      trackColor={{ false: "#D0D5DD", true: "#B2DFDB" }}
                      thumbColor={alarmEnabled ? Colors.primary : Colors.white}
                    />
                  </View>

                  {alarmEnabled && (
                    <View>
                      <Text style={styles.reminderLabel}>
                        Waktu Pengingat (Sebelum Mulai)
                      </Text>
                      <View style={styles.reminderChipsRow}>
                        {REMINDER_OPTIONS.map((opt) => {
                          const isSelected = reminderTime === opt.value;
                          return (
                            <Pressable
                              key={opt.value}
                              style={[
                                styles.reminderChip,
                                isSelected && styles.reminderChipSelected,
                              ]}
                              onPress={() => setReminderTime(opt.value)}
                            >
                              <Text
                                style={[
                                  styles.reminderChipText,
                                  isSelected && styles.reminderChipTextSelected,
                                ]}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </View>

                {formError ? (
                  <View style={styles.formErrorBanner}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={16}
                      color="#DC2626"
                    />
                    <Text style={styles.formErrorText}>{formError}</Text>
                  </View>
                ) : null}

                {/* Field 5: Action Button */}
                <Pressable
                  style={({ pressed }) => [
                    styles.submitButton,
                    pressed && styles.pressedState,
                  ]}
                  onPress={handleSave}
                  accessibilityRole="button"
                  accessibilityLabel="Simpan Jadwal Baru"
                >
                  <Text style={styles.submitButtonText}>
                    Simpan Jadwal Baru
                  </Text>
                </Pressable>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </Modal>

    {/* Time Wheel Picker (Sibling Modal agar tidak bentrok gestur touch di Android/iOS) */}
    <TimeWheelPicker
      visible={timePickerTarget !== null}
      title={
        timePickerTarget === "start"
          ? "Pilih Waktu Mulai"
          : "Pilih Waktu Selesai"
      }
      initialTime={
        timePickerTarget === "start"
          ? startTimeText
          : parseMinutes(endTimeText) < parseMinutes(startTimeText)
            ? startTimeText
            : endTimeText
      }
      minTime={timePickerTarget === "end" ? startTimeText : undefined}
      onClose={() => setTimePickerTarget(null)}
      onConfirm={(formattedTime) => {
        if (timePickerTarget === "start") {
          setStartTimeText(formattedTime);
          const startMins = parseMinutes(formattedTime);
          const endMins = parseMinutes(endTimeText);
          if (endMins < startMins) {
            setEndTimeText(formattedTime);
          }
        } else {
          setEndTimeText(formattedTime);
        }
      }}
    />
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  keyboardView: {
    width: "100%",
    alignItems: "center",
  },
  modalCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sheetTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  fieldGroup: {
    marginBottom: Spacing.sm + 2,
  },
  fieldLabel: {
    color: Colors.textPrimary,
    fontSize: 12.5,
    fontWeight: "600",
    marginBottom: 4,
  },
  fieldSubLabel: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: "#F8F9FA",
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  timeSettingsRow: {
    flexDirection: "row",
    gap: Spacing.sm + 2,
  },
  timeCardCol: {
    flex: 1,
  },
  pickerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#D0D5DD",
    borderRadius: BorderRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#F8F9FA",
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : {}),
  },
  cardIcon: {
    marginRight: 5,
  },
  pickerCardText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "500",
    color: Colors.textPrimary,
  },
  categoryChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  categoryChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: BorderRadius.round,
    backgroundColor: "#F2F4F7",
    borderWidth: 1,
    borderColor: "#EAECF0",
  },
  categoryChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#475467",
  },
  categoryChipTextSelected: {
    color: Colors.white,
  },
  alarmSection: {
    marginBottom: Spacing.md,
    paddingTop: 2,
  },
  alarmSwitchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  alarmLabel: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  reminderLabel: {
    color: "#526569",
    fontSize: 11.5,
    fontWeight: "600",
    marginBottom: 6,
  },
  reminderChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  reminderChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.md,
    backgroundColor: "#F2F4F7",
    borderWidth: 1,
    borderColor: "#EAECF0",
  },
  reminderChipSelected: {
    backgroundColor: "#E0F2F1",
    borderColor: Colors.primary,
  },
  reminderChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#475467",
  },
  reminderChipTextSelected: {
    color: Colors.primary,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  submitButtonText: {
    color: Colors.white,
    fontSize: 13.5,
    fontWeight: "700",
  },
  formErrorBanner: {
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
  formErrorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: "#DC2626",
  },
  pressedState: {
    opacity: 0.7,
  },
});
