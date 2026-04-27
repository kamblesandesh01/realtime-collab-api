import { Request, Response, NextFunction } from 'express';

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  provider?: 'guest' | 'google';
}

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Simple session-based auth check
  const userId = req.cookies?.userId;
  const userName = req.cookies?.userName;

  if (!userId || !userName) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  (req as any).user = { id: userId, name: userName, provider: 'guest' } as AuthUser;
  next();
};

export const optionalAuth = (req: Request, res: Response, next: NextFunction) => {
  const userId = req.cookies?.userId;
  const userName = req.cookies?.userName;

  if (userId && userName) {
    (req as any).user = { id: userId, name: userName, provider: 'guest' } as AuthUser;
  }
  next();
};
