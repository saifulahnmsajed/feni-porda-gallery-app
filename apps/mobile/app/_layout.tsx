import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MobileAppProvider } from '../src/context/MobileAppContext';

export default function RootLayout() {
  return (
    <MobileAppProvider>
      <StatusBar style="light" backgroundColor="#0f766e" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0f766e' },
          headerTintColor: '#ffffff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="product/[slug]" options={{ title: 'পণ্যের বিস্তারিত' }} />
        <Stack.Screen name="checkout/index" options={{ title: 'চেকআউট (Checkout)' }} />
      </Stack>
    </MobileAppProvider>
  );
}
