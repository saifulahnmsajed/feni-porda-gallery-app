import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserProfile, UserRole } from '@feni/shared';
import { getDb } from '../db/connection.js';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-only-feni-porda-secret-change-in-prod';
}

export function signAuthToken(user: UserProfile): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      name: user.name,
      phone: user.phone,
    },
    getJwtSecret(),
    { expiresIn: '7d' },
  );
}

function loadUserById(userId: string): UserProfile | null {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, name, phone, email, role, is_active, created_at FROM users WHERE id = ?',
    )
    .get(userId) as
    | {
        id: string;
        name: string;
        phone: string;
        email: string | null;
        role: UserRole;
        is_active: number;
        created_at: string;
      }
    | undefined;
  if (!row || !row.is_active) return null;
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

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, getJwtSecret()) as { sub: string };
    const user = loadUserById(payload.sub);
    if (user) {
      req.user = user;
    }
  } catch {
    // ignore invalid token on optional auth routes
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'অনুমোদিত লগইন প্রয়োজন (Authentication required)' });
    return;
  }
  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, getJwtSecret()) as { sub: string };
    const user = loadUserById(payload.sub);
    if (!user) {
      res.status(401).json({ error: 'অ্যাকাউন্ট সক্রিয় নয় বা পাওয়া যায়নি' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ হয়েছে, আবার লগইন করুন' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: 'এই কাজটি করার অনুমতি আপনার নেই (Insufficient permissions)',
        requiredRoles: roles,
        currentRole: req.user.role,
      });
      return;
    }
    next();
  };
}

export function isStaffRole(role?: UserRole): boolean {
  return role === 'owner' || role === 'salesperson' || role === 'inventory_staff';
}
