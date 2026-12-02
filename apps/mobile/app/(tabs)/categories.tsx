import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CATEGORIES, formatBDT, type Product } from '@feni/shared';
import { mobileApi } from '../../src/lib/api';

export default function CategoriesScreen() {
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const router = useRouter();

  const [category, setCategory] = useState(params.category || 'all');
  const [q, setQ] = useState(params.q || '');
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.category) setCategory(params.category);
    if (params.q !== undefined) setQ(params.q);
  }, [params.category, params.q]);

  async function load() {
    setLoading(true);
    try {
      const res = await mobileApi.getProducts({
        category: category !== 'all' ? category : undefined,
        q: q.trim() || undefined,
        sort,
      });
      setProducts(res.products);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [category, sort]);

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={load}
          placeholder="নাম বা SKU দিয়ে খুঁজুন..."
          style={styles.input}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          <Pressable
            onPress={() => setCategory('all')}
            style={[styles.pill, category === 'all' && styles.pillActive]}
          >
            <Text style={[styles.pillText, category === 'all' && styles.pillTextActive]}>সব (All)</Text>
          </Pressable>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => setCategory(c.id)}
              style={[styles.pill, category === c.id && styles.pillActive]}
            >
              <Text style={[styles.pillText, category === c.id && styles.pillTextActive]}>{c.nameBn}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.sortRow}>
          {(['newest', 'price_asc', 'price_desc'] as const).map((s) => (
            <Pressable
              key={s}
              onPress={() => setSort(s)}
              style={[styles.sortChip, sort === s && styles.sortChipActive]}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: sort === s ? '#0f766e' : '#64748b' }}>
                {s === 'newest' ? 'নতুন' : s === 'price_asc' ? 'কম দাম' : 'বেশি দাম'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#0f766e" style={{ marginTop: 30 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {products.length === 0 ? (
            <Text style={{ textAlign: 'center', color: '#64748b', marginTop: 30 }}>কোনো পণ্য পাওয়া যায়নি</Text>
          ) : (
            products.map((p) => {
              const minPrice = Math.min(...p.variants.map((v) => v.offerPrice ?? v.sellingPrice));
              const stock = p.variants.reduce((s, v) => s + v.stockQty, 0);
              return (
                <Pressable
                  key={p.id}
                  onPress={() => router.push(`/product/${p.slug}`)}
                  style={styles.card}
                >
                  <Text style={styles.title}>{p.nameBn}</Text>
                  <Text style={styles.sub}>{p.nameEn} • {p.variants[0]?.size}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                    <Text style={styles.price}>{formatBDT(minPrice)}</Text>
                    <Text style={{ fontSize: 12, color: stock > 0 ? '#047857' : '#dc2626', fontWeight: '600' }}>
                      {stock > 0 ? `${stock} পিস স্টকে` : 'স্টক শেষ'}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  controls: { backgroundColor: '#ffffff', padding: 14, borderBottomWidth: 1, borderColor: '#e2e8f0' },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  pill: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  pillActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  pillText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  pillTextActive: { color: '#ffffff' },
  sortRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  sortChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#f1f5f9' },
  sortChipActive: { backgroundColor: '#ccfbf1' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  price: { fontSize: 15, fontWeight: '800', color: '#0f766e' },
});
