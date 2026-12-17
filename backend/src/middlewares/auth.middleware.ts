import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, IUser } from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';

export interface AuthRequest extends Request {
  user?: IUser;
}

interface JwtPayload {
  userId: string;
}

export const AUTH_COOKIE_NAME = 'productivity_os_token';

export async function protect(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined;
    const token = req.cookies?.[AUTH_COOKIE_NAME] || bearerToken;
    if (!token) {
      return next(new AppError('Authentication required', 401));
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await User.findById(decoded.userId).select('-passwordHash');
    if (!user) {
      return next(new AppError('User account not found', 401));
    }

    req.user = user;
    next();
  } catch {
    next(new AppError('Invalid or expired session', 401));
  }
}
