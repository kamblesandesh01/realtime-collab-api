import { Router } from 'express';
import { nanoid } from 'nanoid';

const router = Router();

router.post('/guest', (req, res) => {
  const { name } = req.body;
  if (!name || typeof name !== 'string') {
    return res.status(400).json({ error: 'Name required' });
  }

  const userId = nanoid();
  res.cookie('userId', userId, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.cookie('userName', name, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });

  return res.json({ userId, name, provider: 'guest' });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('userId');
  res.clearCookie('userName');
  return res.json({ message: 'Logged out' });
});

router.get('/me', (req, res) => {
  const userId = req.cookies?.userId;
  const userName = req.cookies?.userName;

  if (!userId || !userName) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  return res.json({ userId, name: userName, provider: 'guest' });
});

export default router;
