import { generateGeminiText, isGeminiConfigured } from './geminiClient.js';

const SYSTEM_INSTRUCTION = `You are a concise, energetic T20 cricket television commentator.
Rules:
1. Write exactly ONE short, vivid commentary sentence (max 22 words).
2. Use ONLY the verified delivery JSON provided.
3. NEVER invent match totals, strike rates, player milestones, fielding details not present, or previous ball outcomes.
4. Keep the tone exciting and natural.`;

export async function generateDeliveryCommentary(deliveryFact) {
  if (!isGeminiConfigured()) {
    const err = new Error('GEMINI_API_KEY is not configured');
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const payload = {
    innings: deliveryFact.innings,
    over: deliveryFact.over,
    ball: deliveryFact.ball,
    batter: deliveryFact.batter,
    bowler: deliveryFact.bowler,
    batRuns: deliveryFact.batRuns,
    extras: deliveryFact.extras,
    totalRuns: deliveryFact.runs ?? deliveryFact.totalRuns,
    extraType: deliveryFact.extraType,
    wicket: Boolean(deliveryFact.wicket),
    wicketType: deliveryFact.wicketType || null,
  };

  const prompt = `Generate one short commentary line strictly for this delivery:\n${JSON.stringify(payload)}`;
  const text = await generateGeminiText({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    timeoutMs: 8000,
    temperature: 0.6,
  });

  return text.replace(/^["']|["']$/g, '').trim();
}
