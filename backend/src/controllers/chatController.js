import { query } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { moderateChatMessage } from '../ai/moderation.js';
import { eventBus } from '../services/eventBus.js';
import { resolveMatch } from '../utils/matchResolver.js';

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10000;

// In-memory rolling 10s rate-limit buckets keyed by `${userId}:${matchId}`
const rateBuckets = new Map();

export function resetChatRateLimits() {
  rateBuckets.clear();
}

function checkAndRecordRateLimit(userId, matchId) {
  const key = `${userId}:${matchId}`;
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );

  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(key, timestamps);
    return false;
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}

export async function getChatHistory(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));

    const { rows } = await query(
      `SELECT cm.id, cm.user_id, u.name AS user_name, cm.text, cm.created_at
       FROM chat_messages cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.match_id = $1 AND cm.moderation_status = 'approved'
       ORDER BY cm.created_at DESC
       LIMIT $2`,
      [match.id, limit]
    );

    const messages = rows.reverse().map((r) => ({
      id: r.id,
      matchId: match.slug,
      userId: r.user_id,
      userName: r.user_name,
      text: r.text,
      createdAt: r.created_at,
    }));

    return res.status(200).json({ matchId: match.slug, messages });
  } catch (err) {
    return next(err);
  }
}

export async function postChatMessage(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const rawText = req.body?.text;

    if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
      throw new AppError('Message text is required', 400, 'VALIDATION_ERROR');
    }

    const text = rawText.trim();
    if (text.length > 500) {
      throw new AppError('Message cannot exceed 500 characters', 400, 'VALIDATION_ERROR');
    }

    if (!checkAndRecordRateLimit(req.user.id, match.id)) {
      throw new AppError(
        'Rate limit exceeded: maximum 5 messages every 10 seconds',
        429,
        'RATE_LIMITED'
      );
    }

    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      return res.status(422).json({
        error: 'Message rejected by chat moderation',
        code: 'MODERATION_REJECTED',
        reason: moderation.reason,
      });
    }

    const { rows } = await query(
      `INSERT INTO chat_messages (match_id, user_id, text, moderation_status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id, created_at`,
      [match.id, req.user.id, text]
    );

    const message = {
      id: rows[0].id,
      matchId: match.slug,
      userId: req.user.id,
      userName: req.user.name,
      text,
      createdAt: rows[0].created_at,
    };

    await eventBus.publish(match.slug, {
      type: 'chat',
      matchId: match.slug,
      message,
    });

    return res.status(201).json({ message });
  } catch (err) {
    return next(err);
  }
}
