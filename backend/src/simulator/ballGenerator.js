// Realistic T20 weighted ball outcome distribution (cumulative weights = 100)
const WEIGHTED_OUTCOMES = [
  { weight: 32, kind: 'dot', batRuns: 0, extras: 0, extraType: 'none', isLegal: true, isWicket: false },
  { weight: 30, kind: 'single', batRuns: 1, extras: 0, extraType: 'none', isLegal: true, isWicket: false },
  { weight: 9, kind: 'double', batRuns: 2, extras: 0, extraType: 'none', isLegal: true, isWicket: false },
  { weight: 2, kind: 'triple', batRuns: 3, extras: 0, extraType: 'none', isLegal: true, isWicket: false },
  { weight: 12, kind: 'four', batRuns: 4, extras: 0, extraType: 'none', isLegal: true, isWicket: false },
  { weight: 5, kind: 'six', batRuns: 6, extras: 0, extraType: 'none', isLegal: true, isWicket: false },
  { weight: 4, kind: 'wicket', batRuns: 0, extras: 0, extraType: 'none', isLegal: true, isWicket: true },
  { weight: 4, kind: 'wide', batRuns: 0, extras: 1, extraType: 'wide', isLegal: false, isWicket: false },
  { weight: 2, kind: 'noball', batRuns: 1, extras: 1, extraType: 'noball', isLegal: false, isWicket: false },
];

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];

export function generateWeightedDelivery(rng = Math.random) {
  const totalWeight = WEIGHTED_OUTCOMES.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng() * totalWeight;

  let chosen = WEIGHTED_OUTCOMES[0];
  for (const item of WEIGHTED_OUTCOMES) {
    roll -= item.weight;
    if (roll <= 0) {
      chosen = item;
      break;
    }
  }

  let batRuns = chosen.batRuns;
  if (chosen.extraType === 'noball') {
    // No-ball can occasionally go for 0, 1, or 4 off the bat
    const nbRoll = rng();
    batRuns = nbRoll < 0.45 ? 0 : nbRoll < 0.85 ? 1 : 4;
  }

  const wicketType = chosen.isWicket
    ? WICKET_TYPES[Math.floor(rng() * WICKET_TYPES.length)]
    : null;

  return {
    kind: chosen.kind,
    batRuns,
    extras: chosen.extras,
    totalRuns: batRuns + chosen.extras,
    extraType: chosen.extraType,
    isLegal: chosen.isLegal,
    isWicket: chosen.isWicket,
    wicketType,
  };
}
