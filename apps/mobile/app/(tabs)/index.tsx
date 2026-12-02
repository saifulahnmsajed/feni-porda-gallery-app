import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  BUSINESS_INFO,
  CATEGORIES,
  buildGeneralWhatsAppUrl,
  formatBDT,
  type Product,
} from '@feni/shared';
import { mobileApi } from '../../src/lib/api';

export default function MobileHomeScreen() {
  const router = useRouter();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await mobileApi.getProducts({ featured: true });
      setFeatured(res.products);
    } catch (err: any) {
      setError(err.message || 'তথ্য লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      {/* Branding Banner */}
      <View style={styles.hero}>
        <Text style={styles.heroBadge}>{BUSINESS_INFO.addressBn}</Text>
        <Text style={styles.heroTitle}>{BUSINESS_INFO.nameBn}</Text>
        <Text style={styles.heroSub}>{BUSINESS_INFO.nameEn} • ফোন: {BUSINESS_INFO.phone}</Text>

        <View style={styles.searchRow}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="ম্যাট্রেস, ফোম, বালিশ বা SKU খুঁজুন..."
            placeholderTextColor="#64748b"
            style={styles.searchInput}
            onSubmitEditing={() =>
              router.push({ pathname: '/(tabs)/categories', params: { q: search.trim() } })
            }
          />
          <Pressable
            onPress={() =>
              router.push({ pathname: '/(tabs)/categories', params: { q: search.trim() } })
            }
            style={styles.searchBtn}
          >
            <Ionicons name="search" size={20} color="#ffffff" />
          </Pressable>
        </View>
      </View>

      {/* Categories */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ক্যাটাগরি (Categories)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.id}
              onPress={() =>
                router.push({ pathname: '/(tabs)/categories', params: { category: c.id } })
              }
              style={styles.catChip}
            >
              <Text style={styles.catChipBn}>{c.nameBn}</Text>
              <Text style={styles.catChipEn}>{c.nameEn}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Featured Products */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>জনপ্রিয় পণ্য (Featured)</Text>
          <Pressable onPress={() => router.push('/(tabs)/categories')}>
            <Text style={styles.linkText}>সব দেখুন →</Text>
          </Pressable>
        </View>

        {loading && <ActivityIndicator size="large" color="#0f766e" style={{ marginTop: 20 }} />}
        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={load} style={styles.retryBtn}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>আবার চেষ্টা করুন</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.grid}>
          {featured.map((p) => {
            const minPrice = Math.min(...p.variants.map((v) => v.offerPrice ?? v.sellingPrice));
            const totalStock = p.variants.reduce((s, v) => s + v.stockQty, 0);
            return (
              <Pressable
                key={p.id}
                onPress={() => router.push(`/product/${p.slug}`)}
                style={styles.card}
              >
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {totalStock > 0 ? `স্টক: ${totalStock} পিস` : 'স্টক শেষ'}
                  </Text>
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>{p.nameBn}</Text>
                <Text style={styles.cardSub} numberOfLines={1}>{p.nameEn}</Text>
                <Text style={styles.cardPrice}>{formatBDT(minPrice)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Help / WhatsApp Action */}
      <View style={styles.section}>
        <Pressable
          onPress={() => Linking.openURL(buildGeneralWhatsAppUrl())}
          style={styles.waBtn}
        >
          <Ionicons name="logo-whatsapp" size={20} color="#ffffff" />
          <Text style={styles.waBtnText}>সহায়তা ও WhatsApp কাস্টমার কেয়ার ({BUSINESS_INFO.phone})</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  hero: { backgroundColor: '#0f766e', padding: 18, paddingBottom: 22 },
  heroBadge: { color: '#99f6e4', fontSize: 12, fontWeight: '600' },
  heroTitle: { color: '#ffffff', fontSize: 22, fontWeight: '800', marginTop: 4 },
  heroSub: { color: '#ccfbf1', fontSize: 12, marginTop: 2 },
  searchRow: { flexDirection: 'row', marginTop: 14, gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  searchBtn: {
    backgroundColor: '#115e59',
    borderRadius: 12,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { paddingHorizontal: 16, marginTop: 18 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  linkText: { fontSize: 13, fontWeight: '700', color: '#0f766e' },
  catChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 10,
  },
  catChipBn: { fontSize: 13, fontWeight: '700', color: '#0f766e' },
  catChipEn: { fontSize: 11, color: '#64748b' },
  grid: { marginTop: 12, gap: 10 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#ecfdf5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  cardSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  cardPrice: { fontSize: 16, fontWeight: '800', color: '#0f766e', marginTop: 8 },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 14,
  },
  waBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  errorBox: { backgroundColor: '#fef2f2', padding: 14, borderRadius: 12, marginTop: 12 },
  errorText: { color: '#991b1b', fontSize: 13 },
  retryBtn: { marginTop: 8, backgroundColor: '#dc2626', padding: 8, borderRadius: 8, alignSelf: 'flex-start' },
});
