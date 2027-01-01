import React from 'react';
import { Stack } from 'expo-router';

export default function ProfileStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="edit" />
      <Stack.Screen name="history" />
      <Stack.Screen name="security" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="updates" />
      <Stack.Screen name="appearance" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="performance" />
      <Stack.Screen name="about" />
      <Stack.Screen name="support" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="change-password" />
    </Stack>
  );
}
