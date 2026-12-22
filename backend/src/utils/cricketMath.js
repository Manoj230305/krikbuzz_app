export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function calculateRunRate(totalRuns, legalBalls) {
  if (!legalBalls || legalBalls <= 0) {
    return 0;
  }
  return Number(((totalRuns / legalBalls) * 6).toFixed(2));
}

export function calculateRequiredRunRate(targetRuns, currentRuns, legalBalls, maxBalls = 120) {
  if (targetRuns == null) return null;
  const runsRemaining = Math.max(0, targetRuns - currentRuns);
  if (runsRemaining === 0) return 0;
  const ballsRemaining = maxBalls - legalBalls;
  if (ballsRemaining <= 0) return null;
  return Number(((runsRemaining / ballsRemaining) * 6).toFixed(2));
}

export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePredictionBucket(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predictedBucket === actualBucket) {
    return 10;
  }
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);
  if (predictedIdx !== -1 && Math.abs(predictedIdx - actualIdx) === 1) {
    return 3;
  }
  return 0;
}
