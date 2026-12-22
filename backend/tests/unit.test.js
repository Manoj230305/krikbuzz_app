import { describe, expect, it } from 'vitest';
import {
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  getBucketForRuns,
  scorePredictionBucket,
} from '../src/utils/cricketMath.js';
import { generateWeightedDelivery } from '../src/simulator/ballGenerator.js';
import { classifyQuestionHeuristic } from '../src/ai/askMatch.js';

describe('Cricket calculation rules', () => {
  it('formats overs from legal balls accurately', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(75)).toBe('12.3');
    expect(formatOvers(120)).toBe('20.0');
  });

  it('calculates run rate safely including zero-ball case', () => {
    expect(calculateRunRate(0, 0)).toBe(0);
    expect(calculateRunRate(6, 0)).toBe(0);
    expect(calculateRunRate(45, 30)).toBe(9);
    expect(calculateRunRate(100, 72)).toBe(8.33);
  });

  it('calculates required run rate in 2nd innings safely', () => {
    expect(calculateRequiredRunRate(null, 50, 30)).toBeNull();
    expect(calculateRequiredRunRate(180, 180, 110)).toBe(0);
    expect(calculateRequiredRunRate(180, 120, 60)).toBe(6);
    expect(calculateRequiredRunRate(180, 150, 120)).toBeNull();
  });

  it('scores prediction buckets accurately (10 exact, 3 adjacent, 0 far)', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');

    expect(scorePredictionBucket('0-5', 4)).toBe(10);
    expect(scorePredictionBucket('0-5', 8)).toBe(3);
    expect(scorePredictionBucket('0-5', 14)).toBe(0);

    expect(scorePredictionBucket('6-10', 9)).toBe(10);
    expect(scorePredictionBucket('6-10', 3)).toBe(3);
    expect(scorePredictionBucket('6-10', 12)).toBe(3);

    expect(scorePredictionBucket('11+', 15)).toBe(10);
    expect(scorePredictionBucket('11+', 7)).toBe(3);
    expect(scorePredictionBucket('11+', 2)).toBe(0);
  });
});

describe('Weighted ball generator', () => {
  it('produces valid legal, extra, and wicket deliveries', () => {
    const counts = { legal: 0, wide: 0, noball: 0, wicket: 0 };
    for (let i = 0; i < 500; i += 1) {
      const d = generateWeightedDelivery();
      expect(d.totalRuns).toBe(d.batRuns + d.extras);
      if (d.extraType === 'wide') {
        expect(d.isLegal).toBe(false);
        expect(d.extras).toBe(1);
        counts.wide += 1;
      } else if (d.extraType === 'noball') {
        expect(d.isLegal).toBe(false);
        expect(d.extras).toBe(1);
        counts.noball += 1;
      } else {
        expect(d.isLegal).toBe(true);
        counts.legal += 1;
      }
      if (d.isWicket) {
        expect(d.wicketType).toBeTruthy();
        counts.wicket += 1;
      }
    }
    expect(counts.legal).toBeGreaterThan(350);
  });
});

describe('Ask the Match question classification', () => {
  it('maps supported cricket questions and rejects unsupported ones', () => {
    expect(classifyQuestionHeuristic('Who is the top scorer?')).toBe('top_scorer');
    expect(classifyQuestionHeuristic('How many runs has India scored?')).toBe('team_score');
    expect(classifyQuestionHeuristic('How many wickets have fallen?')).toBe('wickets_fallen');
    expect(classifyQuestionHeuristic('What is the current run rate?')).toBe('run_rate');
    expect(classifyQuestionHeuristic('Who is currently batting?')).toBe('current_batters');
    expect(classifyQuestionHeuristic('Who is bowling?')).toBe('current_bowler');
    expect(classifyQuestionHeuristic('What happened in the last over?')).toBe('last_over');
    expect(classifyQuestionHeuristic('What is the highest partnership?')).toBe('highest_partnership');
    expect(classifyQuestionHeuristic('What is the weather forecast tomorrow in London?')).toBe('unsupported');
  });
});
