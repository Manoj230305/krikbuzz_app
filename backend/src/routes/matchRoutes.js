import { Router } from 'express';
import {
  getMatchBalls,
  getMatchDetail,
  listMatches,
  simulateControl,
} from '../controllers/matchController.js';
import {
  createPrediction,
  getLeaderboard,
  getUserPredictions,
} from '../controllers/predictionController.js';
import { getChatHistory, postChatMessage } from '../controllers/chatController.js';
import { askMatch } from '../controllers/aiController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', listMatches);
router.get('/:id', getMatchDetail);
router.get('/:id/balls', getMatchBalls);

router.post('/:id/predictions', authenticate, createPrediction);
router.get('/:id/predictions', authenticate, getUserPredictions);
router.get('/:id/leaderboard', getLeaderboard);

router.get('/:id/chat', getChatHistory);
router.post('/:id/chat', authenticate, postChatMessage);

router.post('/:id/ask', authenticate, askMatch);

router.post('/:id/simulate', authenticate, requireRole('admin'), simulateControl);

export default router;
