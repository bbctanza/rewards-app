import React from 'react';
import { Stack } from 'expo-router';

export default function QuestsStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="more" />
      <Stack.Screen name="completed" />
    </Stack>
  );
}
