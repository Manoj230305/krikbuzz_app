import { generateGeminiText, isGeminiConfigured } from './geminiClient.js';

const LOCAL_ABUSE_PATTERNS = [
  /\b(fuck\w*|shit\w*|bitch\w*|asshole\w*|bastard\w*|dick\w*|cunt\w*|slut\w*|whore\w*|retard\w*|idiot\w*|moron\w*)\b/i,
  /\b(kill yourself|kys|hate speech|racial slur)\b/i,
];

function runLocalSafetyCheck(text) {
  for (const pattern of LOCAL_ABUSE_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Message contains abusive or inappropriate language',
        source: 'local_policy',
      };
    }
  }
  return { allowed: true, reason: 'Approved', source: 'local_policy' };
}

export async function moderateChatMessage(text) {
  const localCheck = runLocalSafetyCheck(text);
  if (!localCheck.allowed) {
    return localCheck;
  }

  if (!isGeminiConfigured()) {
    return localCheck;
  }

  try {
    const raw = await generateGeminiText({
      systemInstruction: `You are a live sports chat moderator for a cricket match room.
Allow passionate cricket discussion, cheers, predictions, and competitive sports banter.
Reject hate speech, slurs, profanity, harassment, threats, spam links, or personal abuse.
Respond ONLY with valid JSON: {"allowed": boolean, "reason": "short explanation"}`,
      prompt: `Evaluate this fan chat message:\n"""\n${text}\n"""`,
      timeoutMs: 6000,
      temperature: 0,
      responseMimeType: 'application/json',
    });

    const parsed = JSON.parse(raw);
    return {
      allowed: Boolean(parsed.allowed),
      reason: parsed.reason || (parsed.allowed ? 'Approved' : 'Moderation policy violation'),
      source: 'gemini',
    };
  } catch (err) {
    console.warn('[Moderation] Gemini moderation fallback:', err.message);
    return localCheck;
  }
}
