import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatBDT } from '@feni/shared';
import { useMobileApp } from '../../src/context/MobileAppContext';

export default function CartScreen() {
  const { cart, subtotal, updateQty, removeFromCart } = useMobileApp();
  const router = useRouter();

  if (cart.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#334155' }}>আপনার কার্ট খালি</Text>
        <Pressable onPress={() => router.push('/(tabs)/categories')} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>পণ্য দেখুন</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        {cart.map((item) => (
          <View key={item.variantId} style={styles.card}>
            <Text style={styles.title}>{item.nameBn}</Text>
            <Text style={styles.sub}>{item.size} • {item.qualityGrade} • {item.sku}</Text>
            <View style={styles.row}>
              <Text style={styles.price}>{formatBDT(item.unitPrice * item.qty)}</Text>
              <View style={styles.qtyRow}>
                <Pressable onPress={() => updateQty(item.variantId, item.qty - 1)} style={styles.qtyBtn}>
                  <Text style={styles.qtyBtnText}>-</Text>
                </Pressable>
                <Text style={{ fontWeight: '700', minWidth: 24, textAlign: 'center' }}>{item.qty}</Text>
                <Pressable onPress={() => updateQty(item.variantId, item.qty + 1)} style={styles.qtyBtn}>
                  <Text style={styles.qtyBtnText}>+</Text>
                </Pressable>
                <Pressable onPress={() => removeFromCart(item.variantId)} style={{ marginLeft: 10 }}>
                  <Text style={{ color: '#dc2626', fontSize: 12, fontWeight: '600' }}>মুছুন</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.row}>
          <Text style={{ fontSize: 14, color: '#475569' }}>সাবটোটাল (Subtotal):</Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f766e' }}>{formatBDT(subtotal)}</Text>
        </View>
        <Pressable onPress={() => router.push('/checkout')} style={[styles.primaryBtn, { marginTop: 10 }]}>
          <Text style={styles.primaryBtnText}>চেকআউটে যান (Checkout)</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 14 },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  price: { fontSize: 15, fontWeight: '800', color: '#0f766e' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qtyBtn: { backgroundColor: '#e2e8f0', borderRadius: 8, width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontWeight: '700', fontSize: 16 },
  footer: { backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#e2e8f0', padding: 16 },
  primaryBtn: { backgroundColor: '#0f766e', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
