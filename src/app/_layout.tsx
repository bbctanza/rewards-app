import "@/global.css";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Ionicons } from "@expo/vector-icons";
import {
  DarkTheme,
  DefaultTheme,
  Slot,
  ThemeProvider,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Dimensions,
  LogBox,
  Platform,
  StatusBar,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ConfirmProvider } from "@/context/ConfirmContext";
import { ThemeContextProvider, useAppTheme } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";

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

function BrandedSplashScreen({ colors }: { colors: any }) {
  const { width } = Dimensions.get("window");

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: colors.background,
        position: "relative",
      }}
    >
      {/* Ambient glow */}
      <View
        style={{
          position: "absolute",
          top: -120,
          right: -60,
          width: width * 1.1,
          height: width * 1.1,
          borderRadius: (width * 1.1) / 2,
          backgroundColor: "rgba(16, 185, 129, 0.08)",
        }}
      />
      <View
        style={{
          position: "absolute",
          top: "35%",
          left: -100,
          width: width * 0.9,
          height: width * 0.9,
          borderRadius: (width * 0.9) / 2,
          backgroundColor: "rgba(5, 150, 105, 0.05)",
        }}
      />

      {/* Logo and brand */}
      <View style={{ alignItems: "center", gap: 16, zIndex: 1 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            backgroundColor: "rgba(16, 185, 129, 0.12)",
            borderWidth: 1,
            borderColor: "rgba(16, 185, 129, 0.25)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Ionicons name="gift" size={32} color={colors.primary} />
        </View>
        <Text
          style={{
            fontSize: 24,
            fontWeight: "800",
            color: colors.text,
            letterSpacing: 0.5,
          }}
        >
          RewardsHub
        </Text>
        <View style={{ marginTop: 24, alignItems: "center", gap: 8 }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text
            style={{
              fontSize: 13,
              color: colors.textMuted,
              fontWeight: "500",
            }}
          >
            Loading your dashboard...
          </Text>
        </View>
      </View>
    </View>
  );
}

function NavigationController() {
  const { loading, session, role } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const isAuthRoute = segments[0] === "auth" || segments[0] === undefined;

    if (session && role) {
      // User is logged in
      if (role === "admin") {
        router.replace("/admin");
      } else if (role === "staff") {
        router.replace("/staff");
      } else {
        router.replace("/student");
      }
    } else {
      // User is not logged in - stay on public routes
      if (!isAuthRoute) {
        router.replace("/");
      }
    }
  }, [loading, session, role]);

  return null;
}

function RootLayoutContent() {
  const { isDark, colors } = useAppTheme();
  const { loading: authLoading } = useAuth();

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    const hideSplash = async () => {
      if (!authLoading && fontsLoaded) {
        await SplashScreen.hideAsync();
      }
    };
    hideSplash();
  }, [authLoading, fontsLoaded]);

  // Show branded splash screen while loading or fonts loading
  if (authLoading || !fontsLoaded) {
    return <BrandedSplashScreen colors={colors} />;
  }

  // Auth and fonts are ready
  return (
    <SafeAreaProvider>
      <StatusBar
        translucent={false}
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={colors.headerBackground}
      />
      <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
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
