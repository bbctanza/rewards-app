import '@/global.css';
import { useEffect } from 'react';
import { ActivityIndicator, View, StatusBar } from 'react-native';
import { Redirect, Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeContextProvider, useAppTheme } from '@/context/ThemeContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, role, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      SplashScreen.hideAsync();
    }
  }, [loading]);

  // Signed in — route by role
  if (session) {
    if (role === 'admin') {
      return <Redirect href="/admin" />;
    }
    if (role === 'staff') {
      return <Redirect href="/staff" />;
    }
    return <Redirect href="/student" />;
  }

  return null;
}

function MainAppContent() {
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
    if (!authLoading && fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [authLoading, fontsLoaded]);

  if (authLoading || !fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar
        translucent={false}
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.headerBackground}
      />
      <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
        <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: 768, backgroundColor: colors.background }}>
            <RootNavigator />
            <Slot />
          </View>
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

import { ToastProvider } from '@/context/ToastContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <ThemeContextProvider>
          <AuthProvider>
            <MainAppContent />
          </AuthProvider>
        </ThemeContextProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
