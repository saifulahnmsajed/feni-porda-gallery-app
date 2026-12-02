import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { buildProductWhatsAppUrl, formatBDT, type Product, type ProductVariant } from '@feni/shared';
import { mobileApi, MOBILE_API_URL } from '../../src/lib/api';
import { useMobileApp } from '../../src/context/MobileAppContext';

export default function ProductDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart } = useMobileApp();

  const [product, setProduct] = useState<Product | null>(null);
  const [selected, setSelected] = useState<ProductVariant | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    mobileApi
      .getProductBySlug(slug)
      .then((res) => {
        setProduct(res.product);
        setSelected(res.product.variants[0] ?? null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <ActivityIndicator size="large" color="#0f766e" style={{ marginTop: 40 }} />;
  if (!product || !selected) {
    return <Text style={{ padding: 20, textAlign: 'center' }}>পণ্য পাওয়া যায়নি</Text>;
  }

  const price = selected.offerPrice ?? selected.sellingPrice;

  function handleAdd(buyNow: boolean) {
    if (!product || !selected || selected.stockQty < 1) return;
    addToCart({
      variantId: selected.id,
      productId: product.id,
      productSlug: product.slug,
      nameBn: product.nameBn,
      nameEn: product.nameEn,
      sku: selected.sku,
      size: selected.size,
      qualityGrade: selected.qualityGrade,
      unitPrice: price,
      qty,
    });
    if (buyNow) {
      router.push('/checkout');
    } else {
      Alert.alert('সফল', 'পণ্যটি কার্টে যোগ করা হয়েছে!');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={styles.card}>
        <Text style={styles.title}>{product.nameBn}</Text>
        <Text style={styles.sub}>{product.nameEn}</Text>
        <Text style={styles.price}>{formatBDT(price)} / পিস</Text>
        <Text style={styles.meta}>
          SKU: {selected.sku} • {selected.stockQty > 0 ? `স্টক: ${selected.stockQty} পিস` : 'স্টক শেষ'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>সাইজ ও গ্রেড নির্বাচন করুন</Text>
        <View style={{ gap: 8, marginTop: 6 }}>
          {product.variants.map((v) => {
            const active = v.id === selected.id;
            return (
              <Pressable
                key={v.id}
                onPress={() => {
                  setSelected(v);
                  setQty(1);
                }}
                style={[styles.varBtn, active && styles.varBtnActive]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700', color: '#0f172a' }}>{v.size}</Text>
                  <Text style={{ fontWeight: '700', color: '#0f766e' }}>
                    {formatBDT(v.offerPrice ?? v.sellingPrice)}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: '#64748b' }}>
                  {v.qualityGrade} • স্টক: {v.stockQty} পিস
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.qtyRow}>
        <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} style={styles.qtyBtn}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>-</Text>
        </Pressable>
        <Text style={{ fontSize: 16, fontWeight: '700' }}>{qty} পিস</Text>
        <Pressable
          onPress={() => setQty((q) => Math.min(Math.max(1, selected.stockQty), q + 1))}
          style={styles.qtyBtn}
        >
          <Text style={{ fontSize: 18, fontWeight: '700' }}>+</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable
          disabled={selected.stockQty < 1}
          onPress={() => handleAdd(false)}
          style={[styles.outlineBtn, { flex: 1 }]}
        >
          <Text style={{ color: '#0f766e', fontWeight: '700' }}>কার্টে যোগ করুন</Text>
        </Pressable>
        <Pressable
          disabled={selected.stockQty < 1}
          onPress={() => handleAdd(true)}
          style={[styles.primaryBtn, { flex: 1 }]}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>এখনই কিনুন</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() =>
          Linking.openURL(
            buildProductWhatsAppUrl({
              productNameBn: product.nameBn,
              productNameEn: product.nameEn,
              sku: selected.sku,
              size: selected.size,
              price,
              productUrl: `${MOBILE_API_URL}/products/${product.slug}`,
            }),
          )
        }
        style={[styles.primaryBtn, { backgroundColor: '#059669' }]}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>WhatsApp-এ জিজ্ঞাসা করুন</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.label}>বিবরণ</Text>
        <Text style={{ fontSize: 13, color: '#475569', lineHeight: 20 }}>{product.descriptionBn}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 4 },
  title: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 13, color: '#64748b' },
  price: { fontSize: 22, fontWeight: '800', color: '#0f766e', marginTop: 6 },
  meta: { fontSize: 12, color: '#475569', marginTop: 2 },
  label: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  varBtn: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10 },
  varBtnActive: { borderColor: '#0f766e', backgroundColor: '#f0fdfa' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  qtyBtn: { backgroundColor: '#e2e8f0', width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outlineBtn: { borderWidth: 2, borderColor: '#0f766e', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  primaryBtn: { backgroundColor: '#0f766e', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
});
