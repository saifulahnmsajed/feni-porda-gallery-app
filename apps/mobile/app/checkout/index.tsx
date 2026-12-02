import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatBDT, type OnlineOrder, type OnlinePaymentMethod } from '@feni/shared';
import { mobileApi } from '../../src/lib/api';
import { useMobileApp } from '../../src/context/MobileAppContext';

export default function MobileCheckoutScreen() {
  const { user, settings, cart, subtotal, clearCart } = useMobileApp();
  const router = useRouter();

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [areaId, setAreaId] = useState(settings.deliveryAreas[0]?.id || 'feni-town');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState<OnlinePaymentMethod>('cod');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<OnlineOrder | null>(null);
  const reqIdRef = useRef(`mchk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  const area = settings.deliveryAreas.find((a) => a.id === areaId);
  const fee = area?.fee ?? 0;
  const total = subtotal + fee;

  async function handleConfirm() {
    setError('');
    setSubmitting(true);
    try {
      const res = await mobileApi.createOrder({
        clientRequestId: reqIdRef.current,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAreaId: areaId,
        deliveryAddress: address.trim(),
        deliveryNotes: notes.trim() || null,
        paymentMethod: method,
        senderNumber: method === 'cod' ? null : senderNumber.trim(),
        transactionId: method === 'cod' ? null : trxId.trim(),
        items: cart.map((i) => ({ variantId: i.variantId, qty: i.qty })),
      });
      setConfirmed(res.order);
      clearCart();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <View style={styles.confirmed}>
        <Text style={{ fontSize: 20, fontWeight: '800', color: '#047857' }}>অর্ডার সফল হয়েছে!</Text>
        <Text style={{ fontSize: 15, fontWeight: '700' }}>Order Ref: {confirmed.orderRef}</Text>
        <Text style={{ fontSize: 13, color: '#475569', textAlign: 'center' }}>
          মোট বিল: {formatBDT(confirmed.totalAmount)} • দোকান থেকে গ্রহণের পর স্টক নিশ্চিত হবে।
        </Text>
        <Pressable onPress={() => router.replace('/(tabs)/orders')} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>অর্ডার দেখুন</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={styles.card}>
        <Text style={styles.title}>ডেলিভারি তথ্য</Text>
        <TextInput value={customerName} onChangeText={setCustomerName} placeholder="ক্রেতার নাম *" style={styles.input} />
        <TextInput
          value={customerPhone}
          onChangeText={setCustomerPhone}
          placeholder="মোবাইল নম্বর (01XXXXXXXXX) *"
          keyboardType="phone-pad"
          style={styles.input}
        />
        <Text style={{ fontSize: 12, fontWeight: '700', marginTop: 4 }}>ডেলিভারি এলাকা:</Text>
        {settings.deliveryAreas
          .filter((a) => a.enabled)
          .map((a) => (
            <Pressable
              key={a.id}
              onPress={() => setAreaId(a.id)}
              style={[styles.choice, areaId === a.id && styles.choiceActive]}
            >
              <Text style={{ fontSize: 13, fontWeight: '600' }}>
                {a.nameBn} — {a.fee === 0 ? 'ফ্রি' : formatBDT(a.fee)}
              </Text>
            </Pressable>
          ))}
        <TextInput value={address} onChangeText={setAddress} placeholder="বিস্তারিত ঠিকানা *" style={styles.input} />
        <TextInput value={notes} onChangeText={setNotes} placeholder="ডেলিভারি নোট (ঐচ্ছিক)" style={styles.input} />
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>পেমেন্ট পদ্ধতি</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {settings.enabledPaymentMethods.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMethod(m)}
              style={[styles.methodChip, method === m && styles.choiceActive]}
            >
              <Text style={{ fontWeight: '700', textTransform: 'uppercase', fontSize: 12 }}>{m}</Text>
            </Pressable>
          ))}
        </View>
        {(method === 'bkash' || method === 'nagad') && (
          <View style={{ gap: 8, marginTop: 6 }}>
            <Text style={{ fontSize: 12, color: '#0f766e', fontWeight: '700' }}>
              {settings.paymentNumber} ({settings.paymentAccountType}) নম্বরে {formatBDT(total)} পাঠিয়ে নিচে তথ্য দিন:
            </Text>
            <TextInput
              value={senderNumber}
              onChangeText={setSenderNumber}
              placeholder="প্রেরকের নম্বর (01XXXXXXXXX)"
              style={styles.input}
            />
            <TextInput
              value={trxId}
              onChangeText={setTrxId}
              placeholder="Transaction ID"
              style={styles.input}
            />
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>মোট হিসাব</Text>
        <Text>সাবটোটাল: {formatBDT(subtotal)}</Text>
        <Text>ডেলিভারি ফি: {formatBDT(fee)}</Text>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#0f766e' }}>সর্বমোট: {formatBDT(total)}</Text>
      </View>

      {!!error && <Text style={{ color: '#dc2626', fontSize: 13 }}>{error}</Text>}

      <Pressable disabled={submitting} onPress={handleConfirm} style={styles.primaryBtn}>
        <Text style={styles.primaryBtnText}>
          {submitting ? 'অর্ডার জমা হচ্ছে...' : 'অর্ডার কনফার্ম করুন'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  input: { backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  choice: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10 },
  choiceActive: { borderColor: '#0f766e', backgroundColor: '#f0fdfa' },
  methodChip: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 10, alignItems: 'center' },
  primaryBtn: { backgroundColor: '#0f766e', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  confirmed: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' },
});
