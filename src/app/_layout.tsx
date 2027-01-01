import "@/global.css";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { StatusBar } from "expo-status-bar";
import { BeaconMark } from "@/components/beacon/beacon-auth-layout";
import { beacon } from "@/constants/beacon";
import {
  DarkTheme,
  DefaultTheme,
  Slot,
  ThemeProvider,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import {
  LogBox,
  Platform,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ConfirmProvider } from "@/context/ConfirmContext";
import { ThemeContextProvider, useAppTheme } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { useTheme } from "@/hooks/use-theme";

LogBox.ignoreAllLogs(true);
LogBox.ignoreLogs([
  "shadow*",
  "pointerEvents",
  "Unexpected text node",
  "useNativeDriver",
]);

if (Platform.OS === "web" && typeof window !== "undefined") {
  const origError = console.error;
  console.error = (...args: any[]) => {
    if (
      typeof args[0] === "string" &&
      (args[0].includes("Unexpected text node") ||
        args[0].includes("shadow*") ||
        args[0].includes("pointerEvents"))
    ) {
      return;
    }
    origError(...args);
  };
}

SplashScreen.preventAutoHideAsync();

function BrandedSplashScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: beacon.forest, justifyContent: "center", alignItems: "center", padding: 24 }}>
      <StatusBar style="light" />
      <BeaconMark width={116} />
      <Text style={{ color: beacon.onForest, fontSize: 48, fontWeight: "800", marginTop: 16 }}>Beacon</Text>
      <Text style={{ color: beacon.mutedOnForest, fontSize: 15, textAlign: "center" }}>Young Ambassadors of Heaven</Text>
      <View style={{ width: 36, height: 3, marginTop: 14, borderRadius: 2, backgroundColor: beacon.gold }} />
      <Text style={{ position: "absolute", bottom: insets.bottom + 32, color: beacon.mutedOnForest, fontSize: 12 }}>
        Bible Baptist Church Tanza
      </Text>
    </View>
  );
}

function NavigationController() {
  const { loading, session, role } = useAuth();
  const router = useRouter();
  const [section, authScreen] = useSegments();

  useEffect(() => {
    if (loading) return;
    const isPublic = section === "auth" || section === undefined;
    const isHandlingLink = section === "auth" && (authScreen === "callback" || authScreen === "reset-password");

    if (session && role) {
      if (isHandlingLink) return;
      const home = role === "admin" ? "/admin" : role === "staff" ? "/staff" : "/student";
      if (section !== home.slice(1)) router.replace(home);
    } else if (!isPublic) {
      router.replace("/");
    }
  }, [loading, session, role, section, authScreen, router]);

  return null;
}
function RootLayoutContent() {
  const { isDark } = useAppTheme();
  const colors = useTheme();
  const { loading: authLoading } = useAuth();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    const hideSplash = async () => {
      if (!authLoading && (fontsLoaded || fontError)) {
        await SplashScreen.hideAsync();
      }
    };
    hideSplash();
  }, [authLoading, fontsLoaded, fontError]);

  useEffect(() => {
    if (Platform.OS === "web") {
      if (typeof document !== "undefined") {
        document.documentElement.style.colorScheme = isDark ? "dark" : "light";
        document.body.style.backgroundColor = colors.background;
      }
      return;
    }
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [isDark, colors.background]);

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      background: colors.background,
      card: colors.cardBackground,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  // Show branded splash screen while loading or fonts loading
  if (authLoading || (!fontsLoaded && !fontError)) {
    return <BrandedSplashScreen />;
  }

  // Auth and fonts are ready
  return (
    <SafeAreaProvider>
      <StatusBar
        style={isDark ? "light" : "dark"}
      />
      <ThemeProvider value={navTheme}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.background,
            alignItems: "center",
          }}
        >
          <View
            style={{
              flex: 1,
              width: "100%",
              maxWidth: 768,
              backgroundColor: colors.background,
            }}
          >
            <NavigationController />
            <Slot />
          </View>
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeContextProvider>
        <AuthProvider>
          <ToastProvider>
            <ConfirmProvider>
              <RootLayoutContent />
            </ConfirmProvider>
          </ToastProvider>
        </AuthProvider>
      </ThemeContextProvider>
    </SafeAreaProvider>
  );
}
