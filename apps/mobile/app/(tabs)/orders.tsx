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
import {
  buildOrderWhatsAppUrl,
  formatBDT,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OnlineOrder,
} from '@feni/shared';
import { mobileApi } from '../../src/lib/api';
import { useMobileApp } from '../../src/context/MobileAppContext';

export default function OrdersScreen() {
  const { user, addToCart } = useMobileApp();
  const router = useRouter();

  const [myOrders, setMyOrders] = useState<OnlineOrder[]>([]);
  const [loading, setLoading] = useState(false);

  // Guest tracking
  const [orderRef, setOrderRef] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState('');
  const [tracked, setTracked] = useState<OnlineOrder | null>(null);
  const [error, setError] = useState('');

  async function loadMyOrders() {
    if (!user) return;
    setLoading(true);
    try {
      const res = await mobileApi.getMyOrders();
      setMyOrders(res.orders);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyOrders();
  }, [user]);

  async function handleRequestOtp() {
    setError('');
    try {
      const res = await mobileApi.requestTrackingOtp(orderRef.trim(), phone.trim());
      setOtpSent(true);
      if (res.demoOtp) setDemoOtp(res.demoOtp);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleVerifyTrack() {
    setError('');
    try {
      const res = await mobileApi.trackOrder({ orderRef: orderRef.trim(), phone: phone.trim(), otp: otp.trim() });
      setTracked(res.order);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleReorder(order: OnlineOrder) {
    try {
      const res = await mobileApi.getProducts();
      const map = new Map<string, any>();
      for (const p of res.products) {
        for (const v of p.variants) {
          map.set(v.id, { p, v });
        }
      }
      for (const item of order.items) {
        const hit = map.get(item.variantId);
        if (hit && hit.v.stockQty > 0) {
          addToCart({
            variantId: hit.v.id,
            productId: hit.p.id,
            productSlug: hit.p.slug,
            nameBn: hit.p.nameBn,
            nameEn: hit.p.nameEn,
            sku: hit.v.sku,
            size: hit.v.size,
            qualityGrade: hit.v.qualityGrade,
            unitPrice: hit.v.offerPrice ?? hit.v.sellingPrice,
            qty: Math.min(item.qty, hit.v.stockQty),
          });
        }
      }
      router.push('/(tabs)/cart');
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, gap: 16 }}>
      {/* Track Order Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>অর্ডার ট্র্যাক করুন (Order Tracking)</Text>
        <TextInput
          value={orderRef}
          onChangeText={setOrderRef}
          placeholder="Order Ref (যেমন: FPG-2611-1001)"
          style={styles.input}
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="মোবাইল নম্বর (01XXXXXXXXX)"
          keyboardType="phone-pad"
          style={styles.input}
        />
        {otpSent && (
          <>
            <TextInput
              value={otp}
              onChangeText={setOtp}
              placeholder="OTP কোড লিখুন"
              keyboardType="number-pad"
              style={styles.input}
            />
            {!!demoOtp && <Text style={{ fontSize: 12, color: '#0f766e', fontWeight: '700' }}>ডেমো OTP: {demoOtp}</Text>}
          </>
        )}
        {!!error && <Text style={{ color: '#dc2626', fontSize: 12 }}>{error}</Text>}
        <Pressable onPress={otpSent ? handleVerifyTrack : handleRequestOtp} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>{otpSent ? 'OTP যাচাই করুন' : 'OTP পাঠান'}</Text>
        </Pressable>
      </View>

      {tracked && <OrderCard order={tracked} onReorder={() => handleReorder(tracked)} />}

      {/* Signed-in Order History */}
      {user && (
        <View style={{ gap: 10 }}>
          <Text style={styles.sectionTitle}>আমার অর্ডারসমূহ (My Orders)</Text>
          {loading ? (
            <ActivityIndicator color="#0f766e" />
          ) : (
            myOrders.map((o) => <OrderCard key={o.id} order={o} onReorder={() => handleReorder(o)} />)
          )}
        </View>
      )}
    </ScrollView>
  );
}

function OrderCard({ order, onReorder }: { order: OnlineOrder; onReorder: () => void }) {
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '800', color: '#0f766e' }}>{order.orderRef}</Text>
        <Text style={{ fontWeight: '800' }}>{formatBDT(order.totalAmount)}</Text>
      </View>
      <Text style={{ fontSize: 12, color: '#334155', marginTop: 4 }}>
        অবস্থা: {ORDER_STATUS_LABELS[order.status].bn} ({ORDER_STATUS_LABELS[order.status].en})
      </Text>
      <Text style={{ fontSize: 12, color: '#64748b' }}>
        পেমেন্ট: {PAYMENT_STATUS_LABELS[order.paymentStatus].bn} ({order.paymentMethod.toUpperCase()})
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Pressable onPress={onReorder} style={styles.smallBtn}>
          <Text style={styles.smallBtnText}>আবার অর্ডার (Reorder)</Text>
        </Pressable>
        <Pressable
          onPress={() => Linking.openURL(buildOrderWhatsAppUrl(order.orderRef, order.customerName))}
          style={[styles.smallBtn, { backgroundColor: '#059669', borderColor: '#059669' }]}
        >
          <Text style={[styles.smallBtnText, { color: '#fff' }]}>WhatsApp সাপোর্ট</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  input: { backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  primaryBtn: { backgroundColor: '#0f766e', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  smallBtn: { borderWidth: 1, borderColor: '#0f766e', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  smallBtnText: { color: '#0f766e', fontWeight: '700', fontSize: 12 },
});
