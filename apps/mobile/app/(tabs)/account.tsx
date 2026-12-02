import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BUSINESS_INFO, buildGeneralWhatsAppUrl, type SavedAddress } from '@feni/shared';
import { mobileApi } from '../../src/lib/api';
import { useMobileApp } from '../../src/context/MobileAppContext';

export default function AccountScreen() {
  const { user, login, register, logout } = useMobileApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);

  useEffect(() => {
    if (user) {
      mobileApi.getSavedAddresses().then((r) => setAddresses(r.addresses)).catch(() => {});
    }
  }, [user]);

  async function handleSubmit() {
    setError('');
    try {
      if (mode === 'login') {
        await login(identifier.trim(), password);
      } else {
        await register({ name: name.trim(), phone: phone.trim(), password });
      }
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, gap: 16 }}>
      {!user ? (
        <View style={styles.card}>
          <Text style={styles.title}>{mode === 'login' ? 'গ্রাহক লগইন' : 'নতুন অ্যাকাউন্ট'}</Text>
          {mode === 'register' && (
            <>
              <TextInput value={name} onChangeText={setName} placeholder="পূর্ণ নাম" style={styles.input} />
              <TextInput value={phone} onChangeText={setPhone} placeholder="মোবাইল নম্বর" style={styles.input} />
            </>
          )}
          {mode === 'login' && (
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="মোবাইল নম্বর বা ইমেইল"
              style={styles.input}
            />
          )}
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="পাসওয়ার্ড"
            secureTextEntry
            style={styles.input}
          />
          {!!error && <Text style={{ color: '#dc2626', fontSize: 12 }}>{error}</Text>}
          <Pressable onPress={handleSubmit} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{mode === 'login' ? 'লগইন' : 'রেজিস্টার'}</Text>
          </Pressable>
          {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && mode === 'login' && (
            <Pressable
              onPress={() => login('customer@feniporda.com', 'DemoCust!2026')}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>ডেমো গ্রাহক লগইন (ফারহানা আক্তার)</Text>
            </Pressable>
          )}
          <Pressable onPress={() => setMode(mode === 'login' ? 'register' : 'login')}>
            <Text style={{ color: '#0f766e', textAlign: 'center', fontWeight: '600', marginTop: 4 }}>
              {mode === 'login' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আগে থেকেই অ্যাকাউন্ট আছে? লগইন করুন'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>{user.name}</Text>
          <Text style={{ color: '#475569', fontSize: 13 }}>{user.phone}</Text>
          {addresses.map((a) => (
            <View key={a.id} style={styles.addrBox}>
              <Text style={{ fontWeight: '700', color: '#0f766e' }}>{a.label}</Text>
              <Text style={{ fontSize: 12 }}>{a.addressLine}</Text>
            </View>
          ))}
          <Pressable onPress={logout} style={styles.logoutBtn}>
            <Text style={{ color: '#dc2626', fontWeight: '700' }}>লগআউট (Logout)</Text>
          </Pressable>
        </View>
      )}

      {/* Help Action */}
      <View style={styles.card}>
        <Text style={styles.title}>সহায়তা ও যোগাযোগ (Help)</Text>
        <Text style={{ fontSize: 12, color: '#475569' }}>
          {BUSINESS_INFO.nameBn} • {BUSINESS_INFO.addressBn}
        </Text>
        <Pressable
          onPress={() => Linking.openURL(buildGeneralWhatsAppUrl())}
          style={[styles.primaryBtn, { backgroundColor: '#059669' }]}
        >
          <Text style={styles.primaryBtnText}>WhatsApp কাস্টমার কেয়ার ({BUSINESS_INFO.phone})</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 16, gap: 10 },
  title: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  input: { backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  primaryBtn: { backgroundColor: '#0f766e', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: { backgroundColor: '#f0fdfa', borderWidth: 1, borderColor: '#0f766e', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  secondaryBtnText: { color: '#0f766e', fontWeight: '700', fontSize: 12 },
  addrBox: { backgroundColor: '#f8fafc', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  logoutBtn: { borderWidth: 1, borderColor: '#fecaca', backgroundColor: '#fef2f2', padding: 12, borderRadius: 10, alignItems: 'center' },
});
