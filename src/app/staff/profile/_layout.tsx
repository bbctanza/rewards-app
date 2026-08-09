import { Stack } from "expo-router";

export default function StaffProfileStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="edit" />
      <Stack.Screen name="security" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="appearance" />
      <Stack.Screen name="grant-history" />
      <Stack.Screen name="performance" />
      <Stack.Screen name="about" />
    </Stack>
  );
}
