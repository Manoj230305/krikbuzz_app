import { Router } from 'express';
import { getAdminOverview } from '../controllers/matchController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRole('admin'));
router.get('/status', getAdminOverview);

export default router;
