import React from 'react';
import { Stack } from 'expo-router';

export default function StudentRewardsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="catalog" />
      <Stack.Screen name="history" />
      <Stack.Screen name="achievements" />
    </Stack>
  );
}
