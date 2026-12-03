-- Feni Porda Gallery — Demo Seed Data (PostgreSQL)
INSERT INTO public.shop_settings (
  id, shop_name_bn, shop_name_en, address_bn, address_en,
  phone, whatsapp_number, payment_number, payment_account_type,
  enabled_payment_methods, delivery_areas, max_salesperson_discount_percent
) VALUES (
  1,
  'ফেনী পর্দা গ্যালারী',
  'Feni Porda Gallery',
  'হক প্লাজা, এসএসকে রোড, ফেনী',
  'Haque Plaza, SSK Road, Feni',
  '01617500196',
  '01617500196',
  '01918244690',
  'Merchant',
  '["cod","bkash","nagad"]'::jsonb,
  '[
    {"id":"feni-town","nameBn":"ফেনী শহর","nameEn":"Feni Town","fee":60,"enabled":true},
    {"id":"feni-upazila","nameBn":"ফেনী সদর ও উপজেলা","nameEn":"Feni Upazila","fee":120,"enabled":true},
    {"id":"chattogram-highway","nameBn":"চট্টগ্রাম / কুমিল্লা হাইওয়ে","nameEn":"Chattogram / Cumilla","fee":200,"enabled":true},
    {"id":"outside-feni","nameBn":"সারা বাংলাদেশ (কুরিয়ার)","nameEn":"All Bangladesh (Courier)","fee":250,"enabled":true},
    {"id":"shop-pickup","nameBn":"দোকান থেকে সংগ্রহ (হক প্লাজা)","nameEn":"Shop Pickup (Haque Plaza)","fee":0,"enabled":true}
  ]'::jsonb,
  15
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.money_accounts (account_type, label_bn, label_en, balance) VALUES
  ('cash', 'নগদ ক্যাশ (Cash)', 'Cash Counter', 45000),
  ('bkash', 'বিকাশ (bKash)', 'bKash 01617500196', 18500),
  ('nagad', 'নগদ (Nagad)', 'Nagad 01617500196', 9200),
  ('bank', 'ব্যাংক হিসাব (Bank)', 'Islami Bank Feni', 120000)
ON CONFLICT (account_type) DO NOTHING;
