import { useApp } from "@/context/AppContext";
import { InfoScreen } from "@/features/dashboard";
import { useRouter } from "expo-router";

export default function InfoRoute() {
  const router = useRouter();
  const { currentProfile, hasUnreadNotification, unreadNotificationCount } =
    useApp();

  return (
    <InfoScreen
      currentProfileName={currentProfile.name}
      hasUnreadNotification={hasUnreadNotification}
      unreadCount={unreadNotificationCount}
      activeNavTab="menu"
      onSelectNavTab={(tab) => {
        if (tab === "home") {
          router.replace("/" as any);
        } else if (tab === "schedule") {
          router.push("/schedule" as any);
        } else if (tab === "finance") {
          router.push("/finance" as any);
        }
      }}
      onPressNotification={() => router.push("/notifications" as any)}
    />
  );
}
