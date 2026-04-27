import { Router } from 'express';
import { createRoom, getRoom, listVersions } from '../controllers/roomsController.js';

const router = Router();

router.post('/', createRoom);
router.get('/:roomId', getRoom);
router.get('/:roomId/versions', listVersions);

export default router;
