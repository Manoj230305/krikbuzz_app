import { answerMatchQuestion } from '../ai/askMatch.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveMatch } from '../utils/matchResolver.js';

export async function askMatch(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const question = req.body?.question;

    if (!question || typeof question !== 'string' || question.trim().length < 2) {
      throw new AppError('A valid question is required', 400, 'VALIDATION_ERROR');
    }

    const result = await answerMatchQuestion(match.id, question.trim());
    return res.status(200).json({
      answer: result.answer,
      intent: result.intent,
      grounded: result.grounded,
    });
  } catch (err) {
    return next(err);
  }
}
