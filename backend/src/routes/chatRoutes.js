import { Router } from 'express';
import { sendMessage } from '../controllers/chatController.js';

export const chatRoutes = Router();

chatRoutes.post('/', sendMessage);
