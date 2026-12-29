import { BottomNavBar } from "@/components/BottomNavBar";
import { Header } from "@/components/Header";
import { BorderRadius, Colors, Spacing } from "@/constants/theme";
import { DEFAULT_APP_INFO, DEFAULT_CHANGELOGS } from "@/data/appInfoData";
import {
  AppAdvantage,
  AppInfoData,
  ChangelogRelease,
  TabType,
} from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

export type InternalTabType = "about" | "changelog";

export interface InfoScreenProps {
  appInfo?: AppInfoData;
  changelogs?: ChangelogRelease[];
  currentProfileName?: string;
  onPressProfile?: () => void;
  onPressNotification?: () => void;
  hasUnreadNotification?: boolean;
  unreadCount?: number;
  activeNavTab?: TabType;
  onSelectNavTab?: (tab: TabType) => void;
  showHeader?: boolean;
  showBottomNav?: boolean;
  onClose?: () => void;
}

export const InfoScreen: React.FC<InfoScreenProps> = ({
  appInfo = DEFAULT_APP_INFO,
  changelogs = DEFAULT_CHANGELOGS,
  currentProfileName = "Pengguna VORFÍNE",
  onPressProfile,
  onPressNotification,
  hasUnreadNotification = true,
  unreadCount,
  activeNavTab = "menu",
  onSelectNavTab,
  showHeader = true,
  showBottomNav = true,
  onClose,
}) => {
  const [internalTab, setInternalTab] = useState<InternalTabType>("about");
  const [selectedVersion, setSelectedVersion] = useState<string>(
    changelogs[0]?.version || appInfo.version,
  );

  const currentChangelog =
    changelogs.find((c) => c.version === selectedVersion) || changelogs[0];

  const renderTagBadge = (tag: string) => {
    const normalizedTag = tag.trim().toLowerCase();
    let badgeBg = "#E8ECEF";
    let badgeTextColor = "#475569";
    let badgeBorderColor = "#CBD5E1";

    if (normalizedTag.includes("fix") || normalizedTag.includes("bug")) {
      badgeBg = "#FEE2E2";
      badgeTextColor = "#DC2626";
      badgeBorderColor = "#FCA5A5";
    } else if (
      normalizedTag.includes("new") ||
      normalizedTag.includes("fitur")
    ) {
      badgeBg = "#DCFCE7";
      badgeTextColor = "#16A34A";
      badgeBorderColor = "#86EFAC";
    } else if (
      normalizedTag.includes("imp") ||
      normalizedTag.includes("tingkat")
    ) {
      badgeBg = "#E0F2FE";
      badgeTextColor = "#0284C7";
      badgeBorderColor = "#7DD3FC";
    }

    return (
      <View
        style={[
          styles.tagBadge,
          { backgroundColor: badgeBg, borderColor: badgeBorderColor },
        ]}
      >
        <Text style={[styles.tagBadgeText, { color: badgeTextColor }]}>
          {tag}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        {...({ barStyle: "light-content", backgroundColor: "#538389" } as any)}
      />

      {showHeader && (
        <Header
          currentProfileName={currentProfileName}
          onPressProfile={onPressProfile || (() => {})}
          onPressNotification={onPressNotification || (() => {})}
          hasUnreadNotification={hasUnreadNotification}
          unreadCount={unreadCount}
        />
      )}

      {onClose && (
        <View style={styles.modalBar}>
          <Pressable
            style={({ pressed }) => [
              styles.closeModalBtn,
              pressed && styles.pressedState,
            ]}
            onPress={onClose}
          >
            <Ionicons name="close" size={20} color="#2C3E50" />
            <Text style={styles.closeModalText}>Tutup</Text>
          </Pressable>
        </View>
      )}

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Section dengan Logo Terbaru & Version 1.0.0 */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroIconFrame}>
              <Image
                source={require("../../../../assets/images/icon.png")}
                style={styles.heroIconImage}
                contentFit="cover"
                accessibilityLabel="Logo aplikasi VORFÍNE"
              />
            </View>

            <View style={styles.heroInfoWrapper}>
              <Text style={styles.appNameText}>{appInfo.appName}</Text>
              <View style={styles.versionMetaRow}>
                <View style={styles.versionBadge}>
                  <Text style={styles.versionBadgePillText}>
                    Version {appInfo.version}
                  </Text>
                </View>
                {appInfo.releaseDate ? (
                  <Text style={styles.releaseDateText}>
                    • {appInfo.releaseDate}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.heroDivider} />

          <View style={styles.heroBottomSection}>
            <Text style={styles.heroAboutTitle}>Ringkasan Aplikasi</Text>
            <Text style={styles.heroSubtitleText}>{appInfo.heroSubtitle}</Text>
          </View>
        </View>

        {/* Segmented Tab Control */}
        <View style={styles.tabNavContainer}>
          <View style={styles.segmentedRow}>
            <Pressable
              style={({ pressed }) => [
                styles.segmentButton,
                internalTab === "about" && styles.segmentButtonActive,
                pressed && styles.pressedState,
              ]}
              onPress={() => setInternalTab("about")}
              accessibilityRole="tab"
              accessibilityState={{ selected: internalTab === "about" }}
            >
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={internalTab === "about" ? Colors.white : "#538389"}
                style={styles.tabIcon}
              />
              <Text
                style={[
                  styles.segmentButtonText,
                  internalTab === "about" && styles.segmentButtonTextActive,
                ]}
              >
                Tentang Aplikasi
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.segmentButton,
                internalTab === "changelog" && styles.segmentButtonActive,
                pressed && styles.pressedState,
              ]}
              onPress={() => setInternalTab("changelog")}
              accessibilityRole="tab"
              accessibilityState={{ selected: internalTab === "changelog" }}
            >
              <Ionicons
                name="git-branch-outline"
                size={16}
                color={internalTab === "changelog" ? Colors.white : "#538389"}
                style={styles.tabIcon}
              />
              <Text
                style={[
                  styles.segmentButtonText,
                  internalTab === "changelog" && styles.segmentButtonTextActive,
                ]}
              >
                Riwayat Update
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Tab 1: Tentang Aplikasi */}
        {internalTab === "about" && (
          <View style={styles.tabContentContainer}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons
                name="sparkles"
                size={17}
                color="#538389"
                style={styles.sectionIcon}
              />
              <Text style={styles.sectionTitle}>TENTANG {appInfo.appName}</Text>
            </View>

            <View style={styles.descCard}>
              <Text style={styles.descText}>{appInfo.aboutDescription}</Text>
            </View>

            <View style={styles.advantagesContainer}>
              <View style={styles.featuresHeaderRow}>
                <Ionicons name="star-outline" size={18} color="#538389" />
                <Text style={styles.featuresHeaderText}>
                  Keunggulan Utama {appInfo.appName}
                </Text>
              </View>
              <View style={styles.advantagesList}>
                {appInfo.advantages.map((adv: AppAdvantage) => (
                  <View key={adv.id} style={styles.advantageRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color="#538389"
                      style={styles.advCheckIcon}
                    />
                    <View style={styles.advTextWrapper}>
                      <Text style={styles.advTitleText}>{adv.title}</Text>
                      <Text style={styles.advDescText}>{adv.description}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.featuresCard}>
              <View style={styles.featuresHeaderRow}>
                <Ionicons name="layers-outline" size={18} color="#538389" />
                <Text style={styles.featuresHeaderText}>
                  Fitur Utama Aplikasi
                </Text>
              </View>

              <View style={styles.featuresGrid}>
                {appInfo.features.map((feat) => (
                  <View key={feat.id} style={styles.featureItemRow}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color="#16A34A"
                      style={styles.featureCheckIcon}
                    />
                    <Text style={styles.featureItemTitle}>{feat.title}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Tab 2: Riwayat Update (Changelog) */}
        {internalTab === "changelog" && currentChangelog && (
          <View style={styles.tabContentContainer}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons
                name="git-branch-outline"
                size={17}
                color="#538389"
                style={styles.sectionIcon}
              />
              <Text style={styles.sectionTitle}>RIWAYAT UPDATE</Text>
            </View>

            {changelogs.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.versionPillsContainer}
              >
                {changelogs.map((rel) => {
                  const isActive = rel.version === currentChangelog.version;
                  return (
                    <Pressable
                      key={rel.version}
                      style={[
                        styles.versionPill,
                        isActive && styles.versionPillActive,
                      ]}
                      onPress={() => setSelectedVersion(rel.version)}
                    >
                      <Text
                        style={[
                          styles.versionPillText,
                          isActive && styles.versionPillTextActive,
                        ]}
                      >
                        v{rel.version}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.versionReleaseCard}>
              <View style={styles.versionBadgeRow}>
                <View>
                  <Text style={styles.versionBadgeTitle}>
                    Versi {currentChangelog.version}
                  </Text>
                  <Text style={styles.versionReleaseDateText}>
                    Dirilis {currentChangelog.date}
                  </Text>
                </View>
                {currentChangelog.isLatest && (
                  <View style={styles.latestTag}>
                    <Text style={styles.latestTagText}>Terbaru</Text>
                  </View>
                )}
              </View>

              <View style={styles.cardDivider} />

              {currentChangelog.sections.map((section, idx) => (
                <View
                  key={section.id}
                  style={idx > 0 ? styles.sectionMarginTop : undefined}
                >
                  <View style={styles.changelogCategoryRow}>
                    <Text style={styles.categoryEmoji}>{section.icon}</Text>
                    <Text style={styles.categoryTitle}>{section.title}</Text>
                  </View>

                  <View style={styles.changelogItemsList}>
                    {section.items.map((item) => (
                      <View key={item.id} style={styles.changelogItemRow}>
                        {renderTagBadge(item.tag)}
                        <Text style={styles.itemDescriptionText}>
                          {item.description}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.changelogFooter}>
              <Ionicons
                name="checkmark-done-circle-outline"
                size={16}
                color="#7F8C8D"
              />
              <Text style={styles.changelogFooterText}>
                Kamu menggunakan versi terbaru ({appInfo.appName} v
                {appInfo.version})
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {showBottomNav && (
        <BottomNavBar
          activeTab={activeNavTab}
          onSelectTab={onSelectNavTab || (() => {})}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7F8",
  },
  modalBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  closeModalBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.md,
    backgroundColor: "#EDF2F7",
  },
  closeModalText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#2C3E50",
    marginLeft: 4,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl + 10,
  },

  // Hero Section
  heroCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroIconFrame: {
    width: 64,
    height: 64,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: Colors.primary,
    borderWidth: 1,
    borderColor: "rgba(15, 23, 42, 0.08)",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  heroIconImage: {
    width: "100%",
    height: "100%",
  },
  heroInfoWrapper: {
    flex: 1,
    justifyContent: "center",
    gap: 6,
  },
  appNameText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: 0.6,
  },
  versionMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  versionBadge: {
    backgroundColor: "#E0F2F1",
    borderColor: "#99F6E4",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: BorderRadius.round,
  },
  versionBadgePillText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },
  releaseDateText: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#64748B",
  },
  heroDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: Spacing.md,
  },
  heroBottomSection: {
    marginTop: 2,
  },
  heroAboutTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  heroSubtitleText: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 19,
  },

  // Tab Navigation Internal
  tabNavContainer: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: 6,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentedRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: BorderRadius.md,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: BorderRadius.sm,
  },
  segmentButtonActive: {
    backgroundColor: "#538389",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  tabIcon: {
    marginRight: 6,
  },
  segmentButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#538389",
  },
  segmentButtonTextActive: {
    color: Colors.white,
    fontWeight: "700",
  },

  // Content Container
  tabContentContainer: {
    marginBottom: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm + 4,
    paddingHorizontal: 2,
  },
  sectionIcon: {
    marginRight: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: 0.5,
  },

  // Tab 1 Content: Tentang Aplikasi
  descCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: "#538389",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: Spacing.md,
  },
  descText: {
    fontSize: 13.5,
    color: "#334155",
    lineHeight: 20,
    fontWeight: "500",
  },
  advantagesContainer: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: Spacing.md,
  },
  advantagesList: {
    gap: 12,
  },
  advantageRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  advCheckIcon: {
    marginRight: 10,
    marginTop: 1,
  },
  advTextWrapper: {
    flex: 1,
  },
  advTitleText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },
  advDescText: {
    fontSize: 12.5,
    color: "#64748B",
    lineHeight: 18,
  },

  // Fitur Utama Card
  featuresCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  featuresHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 8,
  },
  featuresHeaderText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginLeft: 7,
  },
  featuresGrid: {
    gap: 10,
  },
  featureItemRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  featureCheckIcon: {
    marginRight: 9,
  },
  featureItemTitle: {
    fontSize: 13,
    color: "#334155",
    fontWeight: "500",
    flex: 1,
    lineHeight: 18,
  },

  // Tab 2 Content: Changelog
  versionPillsContainer: {
    flexDirection: "row",
    marginBottom: Spacing.sm + 2,
    gap: 8,
  },
  versionPill: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: BorderRadius.round,
    backgroundColor: "#E2E8F0",
  },
  versionPillActive: {
    backgroundColor: "#538389",
  },
  versionPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  versionPillTextActive: {
    color: Colors.white,
    fontWeight: "700",
  },
  versionReleaseCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: Spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  versionBadgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  versionBadgeTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: 0.2,
  },
  versionReleaseDateText: {
    fontSize: 12.5,
    color: "#64748B",
    marginTop: 2,
  },
  latestTag: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: BorderRadius.round,
    borderWidth: 1,
    borderColor: "#86EFAC",
  },
  latestTagText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#16A34A",
  },
  cardDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginVertical: Spacing.md,
  },
  sectionMarginTop: {
    marginTop: Spacing.md + 4,
  },
  changelogCategoryRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  categoryEmoji: {
    fontSize: 16,
    marginRight: 6,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  changelogItemsList: {
    gap: 10,
  },
  changelogItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  tagBadge: {
    minWidth: 38,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  tagBadgeText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  itemDescriptionText: {
    flex: 1,
    fontSize: 13,
    color: "#334155",
    lineHeight: 19,
    fontWeight: "500",
  },
  changelogFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.sm,
    gap: 6,
  },
  changelogFooterText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  pressedState: {
    opacity: 0.7,
  },
});

export default InfoScreen;
