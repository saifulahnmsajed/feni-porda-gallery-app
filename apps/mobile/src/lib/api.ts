import AsyncStorage from '@react-native-async-storage/async-storage';
import { FeniApiClient } from '@feni/shared';

export const MOBILE_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';

const TOKEN_KEY = 'feni_mobile_auth_token';

export async function getMobileToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setMobileToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export const mobileApi = new FeniApiClient({
  baseUrl: MOBILE_API_URL,
  getToken: () => getMobileToken(),
});
