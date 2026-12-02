import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { bdPhoneSchema, type UserProfile } from '@feni/shared';
import { getDb } from '../db/connection.js';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'নাম লিখুন').max(120),
  phone: bdPhoneSchema,
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(6, 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে'),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(1),
});

const demoPinSchema = z.object({
  pin: z.string().trim().min(4).max(8),
  role: z.enum(['owner', 'salesperson', 'inventory_staff']).optional(),
});

function rowToProfile(row: any): UserProfile {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

authRouter.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    return;
  }
  const { name, phone, email, password } = parsed.data;
  const db = getDb();

  const dup = db
    .prepare('SELECT id FROM users WHERE phone = ? OR (email IS NOT NULL AND email = ?)')
    .get(phone, email || null);
  if (dup) {
    res.status(409).json({ error: 'এই মোবাইল নম্বর বা ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা আছে' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const hash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO users (id, name, phone, email, password_hash, role, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'customer', 1, ?, ?)
  `).run(id, name, phone, email || null, hash, now, now);

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const user = rowToProfile(row);
  res.status(201).json({ token: signAuthToken(user), user });
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'ফোন/ইমেইল এবং পাসওয়ার্ড দিন' });
    return;
  }
  const { identifier, password } = parsed.data;
  const db = getDb();

  const row = db
    .prepare('SELECT * FROM users WHERE phone = ? OR LOWER(email) = LOWER(?)')
    .get(identifier, identifier) as any;

  if (!row || !row.is_active || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: 'ভুল মোবাইল নম্বর/ইমেইল অথবা পাসওয়ার্ড' });
    return;
  }

  const user = rowToProfile(row);
  res.json({ token: signAuthToken(user), user });
});

authRouter.post('/demo-pin', (req, res) => {
  if (process.env.DEMO_MODE === 'false') {
    res.status(403).json({ error: 'Demo PIN login is disabled in production mode' });
    return;
  }
  const parsed = demoPinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক ডেমো পিন দিন' });
    return;
  }
  const { pin, role } = parsed.data;
  const db = getDb();
  const row = (
    role
      ? db.prepare('SELECT * FROM users WHERE pin_code = ? AND role = ? AND is_active = 1').get(pin, role)
      : db.prepare('SELECT * FROM users WHERE pin_code = ? AND is_active = 1').get(pin)
  ) as any;

  if (!row) {
    res.status(401).json({ error: 'অবৈধ ডেমো পিন (Demo PIN 1234 ব্যবহার করুন)' });
    return;
  }

  const user = rowToProfile(row);
  res.json({ token: signAuthToken(user), user });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});
