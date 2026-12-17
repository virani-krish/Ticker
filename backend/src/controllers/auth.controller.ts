import { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/User.model.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { AUTH_COOKIE_NAME, AuthRequest } from '../middlewares/auth.middleware.js';
import { seedDefaultCategories } from '../services/categorySeed.service.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(100),
  timezone: z.string().trim().min(1).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().trim().min(1).optional(),
  theme: z.enum(['light', 'dark']).optional(),
  pushNotificationsEnabled: z.boolean().optional(),
});

function setAuthCookie(res: Response, userId: string): string {
  const token = jwt.sign({ userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });

  return token;
}

function isNativeClient(req: Request): boolean {
  return req.header('x-capacitor-native') === 'true';
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (env.singleUserMode) {
      const userCount = await User.countDocuments();
      if (userCount > 0) {
        return next(new AppError('Registration is disabled in single-user mode', 403));
      }
    }

    const { name, email, password, timezone } = req.body as z.infer<typeof registerSchema>;
    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      passwordHash,
      timezone: timezone || 'Asia/Kolkata',
    });

    await seedDefaultCategories(user._id);
    const token = setAuthCookie(res, user._id.toString());

    res.status(201).json({
      success: true,
      ...(isNativeClient(req) ? { token } : {}),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        timezone: user.timezone,
        theme: user.theme,
        pushNotificationsEnabled: user.pushNotificationsEnabled,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ email });
    if (!user) {
      return next(new AppError('Invalid email or password', 401));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Invalid email or password', 401));
    }

    await seedDefaultCategories(user._id);
    const token = setAuthCookie(res, user._id.toString());

    res.json({
      success: true,
      ...(isNativeClient(req) ? { token } : {}),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        timezone: user.timezone,
        theme: user.theme,
        pushNotificationsEnabled: user.pushNotificationsEnabled,
      },
    });
  } catch (err) {
    next(err);
  }
}

export function logout(_req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });
  res.json({ success: true, message: 'Logged out successfully' });
}

export async function getMe(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        timezone: user.timezone,
        theme: user.theme,
        pushNotificationsEnabled: user.pushNotificationsEnabled,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const updates = req.body as z.infer<typeof updateSettingsSchema>;
    const user = await User.findByIdAndUpdate(
      req.user!._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    res.json({
      success: true,
      user: {
        id: user!._id,
        name: user!.name,
        email: user!.email,
        timezone: user!.timezone,
        theme: user!.theme,
        pushNotificationsEnabled: user!.pushNotificationsEnabled,
      },
    });
  } catch (err) {
    next(err);
  }
}
