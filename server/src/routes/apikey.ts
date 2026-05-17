import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import prisma from '../db/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();

const apiKeySchema = z.object({
  name: z.string().min(1),
  provider: z.enum(['openai', 'anthropic']),
  key: z.string().min(1),
  expiresAt: z.string().datetime().optional(),
});

router.get('/', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const keys = await prisma.apiKey.findMany({
      where: { userId: req.userId },
      select: {
        id: true,
        name: true,
        provider: true,
        isActive: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    res.json(keys);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const { name, provider, key, expiresAt } = apiKeySchema.parse(req.body);

    const hashedKey = crypto.createHash('sha256').update(key).digest('hex');

    const apiKey = await prisma.apiKey.create({
      data: {
        name,
        provider,
        key: hashedKey,
        userId: req.userId!,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
      select: {
        id: true,
        name: true,
        provider: true,
        isActive: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    res.status(201).json(apiKey);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });

    if (!existing) {
      return res.status(404).json({ error: 'API key not found' });
    }

    await prisma.apiKey.delete({
      where: { id: req.params.id },
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;