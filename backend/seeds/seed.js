import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'url';
import { env } from '../src/config/env.js';
import { pool, withTransaction } from '../src/db/pool.js';
import { runMigrations } from '../migrations/run.js';
import { createNewMatchCycle } from '../src/services/matchInitService.js';

const EXTRA_MATCHES = [
  {
    slug: 'ipl-mi-csk',
    teamA: 'Mumbai Indians',
    teamB: 'Chennai Super Kings',
    format: 'T20',
    status: 'completed',
    category: 'IPL',
    seriesName: 'IPL 2026 • Match 14',
    venue: 'Wankhede Stadium, Mumbai',
    resultSummary: 'Mumbai Indians won by 12 runs',
    innings1: {
      battingTeam: 'Mumbai Indians',
      bowlingTeam: 'Chennai Super Kings',
      totalRuns: 194,
      wickets: 5,
      legalBalls: 120,
      striker: 'Suryakumar Yadav',
      nonStriker: 'Hardik Pandya',
      bowler: 'Matheesha Pathirana',
    },
    innings2: {
      battingTeam: 'Chennai Super Kings',
      bowlingTeam: 'Mumbai Indians',
      totalRuns: 182,
      wickets: 7,
      legalBalls: 120,
      striker: 'Ruturaj Gaikwad',
      nonStriker: 'MS Dhoni',
      bowler: 'Jasprit Bumrah',
    },
  },
  {
    slug: 'intl-eng-sa',
    teamA: 'England',
    teamB: 'South Africa',
    format: 'T20',
    status: 'completed',
    category: 'International',
    seriesName: 'England Tour of South Africa • 3rd T20I',
    venue: 'Newlands, Cape Town',
    resultSummary: 'South Africa won by 5 wickets',
    innings1: {
      battingTeam: 'England',
      bowlingTeam: 'South Africa',
      totalRuns: 178,
      wickets: 6,
      legalBalls: 120,
      striker: 'Jos Buttler',
      nonStriker: 'Liam Livingstone',
      bowler: 'Kagiso Rabada',
    },
    innings2: {
      battingTeam: 'South Africa',
      bowlingTeam: 'England',
      totalRuns: 181,
      wickets: 5,
      legalBalls: 116,
      striker: 'Aiden Markram',
      nonStriker: 'Heinrich Klaasen',
      bowler: 'Jofra Archer',
    },
  },
  {
    slug: 'ipl-rcb-kkr',
    teamA: 'Royal Challengers Bengaluru',
    teamB: 'Kolkata Knight Riders',
    format: 'T20',
    status: 'scheduled',
    category: 'IPL',
    seriesName: 'IPL 2026 • Match 18',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    scheduledOffsetHours: 4,
    resultSummary: 'Upcoming • Today, 7:30 PM IST',
  },
  {
    slug: 'intl-nz-pak',
    teamA: 'New Zealand',
    teamB: 'Pakistan',
    format: 'T20',
    status: 'scheduled',
    category: 'International',
    seriesName: 'Pakistan Tour of New Zealand • 5th T20I',
    venue: 'Eden Park, Auckland',
    scheduledOffsetHours: 26,
    resultSummary: 'Upcoming • Tomorrow, 7:30 PM IST',
  },
];

async function seedExtraMatches(client) {
  for (const item of EXTRA_MATCHES) {
    const { rows: existing } = await client.query(
      'SELECT id, current_cycle_id FROM matches WHERE slug = $1',
      [item.slug]
    );

    if (existing.length > 0) {
      continue;
    }

    const scheduledAt = item.scheduledOffsetHours
      ? new Date(Date.now() + item.scheduledOffsetHours * 3600 * 1000)
      : null;

    const { rows: matchRows } = await client.query(
      `INSERT INTO matches (
        slug, team_a, team_b, format, status, current_innings, last_seq,
        category, series_name, venue, scheduled_at, result_summary
      ) VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        item.slug,
        item.teamA,
        item.teamB,
        item.format,
        item.status,
        item.status === 'completed' ? 2 : 1,
        item.category,
        item.seriesName,
        item.venue,
        scheduledAt,
        item.resultSummary,
      ]
    );
    const match = matchRows[0];

    if (item.status === 'completed' && item.innings1 && item.innings2) {
      const targetRuns = item.innings1.totalRuns + 1;
      const { rows: cycleRows } = await client.query(
        `INSERT INTO match_cycles (
          match_id, cycle_number, status, current_innings, target_runs, winner, result_summary, ended_at
        ) VALUES ($1, 1, 'completed', 2, $2, $3, $4, NOW())
        RETURNING *`,
        [
          match.id,
          targetRuns,
          item.innings2.totalRuns >= targetRuns ? item.innings2.battingTeam : item.innings1.battingTeam,
          item.resultSummary,
        ]
      );
      const cycle = cycleRows[0];

      // Note: innings.legal_balls has CHECK (legal_balls BETWEEN 0 AND 120) in 001_initial_schema.
      // Clamp stored legal_balls to 120 for T20 or store 120 if ODI check constraint applies.
      const inn1Balls = Math.min(120, item.innings1.legalBalls);
      const inn2Balls = Math.min(120, item.innings2.legalBalls);

      await client.query(
        `INSERT INTO innings (
          match_id, cycle_id, innings_number, batting_team, bowling_team,
          total_runs, wickets, legal_balls, striker_name, non_striker_name,
          current_bowler_name, status
        ) VALUES
          ($1, $2, 1, $3, $4, $5, $6, $7, $8, $9, $10, 'completed'),
          ($1, $2, 2, $11, $12, $13, $14, $15, $16, $17, $18, 'completed')`,
        [
          match.id,
          cycle.id,
          item.innings1.battingTeam,
          item.innings1.bowlingTeam,
          item.innings1.totalRuns,
          item.innings1.wickets,
          inn1Balls,
          item.innings1.striker,
          item.innings1.nonStriker,
          item.innings1.bowler,
          item.innings2.battingTeam,
          item.innings2.bowlingTeam,
          item.innings2.totalRuns,
          item.innings2.wickets,
          inn2Balls,
          item.innings2.striker,
          item.innings2.nonStriker,
          item.innings2.bowler,
        ]
      );

      await client.query('UPDATE matches SET current_cycle_id = $1 WHERE id = $2', [
        cycle.id,
        match.id,
      ]);
    }
  }
}

async function seedCommunityEngagement(client, demoMatch) {
  if (!demoMatch?.id || !demoMatch?.current_cycle_id) return;

  const sampleFans = [
    {
      name: 'Arjun Mehta',
      email: 'arjun.fan@krikbuzz.demo',
      picks: [
        { over: 1, bucket: '6-10', points: 10, actualRuns: 8 },
        { over: 2, bucket: '11+', points: 10, actualRuns: 14 },
        { over: 3, bucket: '6-10', points: 10, actualRuns: 7 },
        { over: 4, bucket: '6-10', points: 10, actualRuns: 9 },
        { over: 5, bucket: '0-5', points: 3, actualRuns: 6 },
      ],
    },
    {
      name: 'Priya Sharma',
      email: 'priya.fan@krikbuzz.demo',
      picks: [
        { over: 1, bucket: '6-10', points: 10, actualRuns: 8 },
        { over: 2, bucket: '6-10', points: 3, actualRuns: 14 },
        { over: 3, bucket: '6-10', points: 10, actualRuns: 7 },
        { over: 4, bucket: '6-10', points: 10, actualRuns: 9 },
        { over: 5, bucket: '0-5', points: 3, actualRuns: 6 },
      ],
    },
    {
      name: 'Rohan Verma',
      email: 'rohan.fan@krikbuzz.demo',
      picks: [
        { over: 1, bucket: '6-10', points: 10, actualRuns: 8 },
        { over: 2, bucket: '11+', points: 10, actualRuns: 14 },
        { over: 3, bucket: '11+', points: 3, actualRuns: 7 },
        { over: 4, bucket: '11+', points: 3, actualRuns: 9 },
        { over: 5, bucket: '11+', points: 3, actualRuns: 6 },
      ],
    },
    {
      name: 'Sneha Nair',
      email: 'sneha.fan@krikbuzz.demo',
      picks: [
        { over: 1, bucket: '0-5', points: 3, actualRuns: 8 },
        { over: 2, bucket: '11+', points: 10, actualRuns: 14 },
        { over: 3, bucket: '6-10', points: 10, actualRuns: 7 },
        { over: 4, bucket: '0-5', points: 0, actualRuns: 9 },
      ],
    },
    {
      name: 'Vikram Iyer',
      email: 'vikram.fan@krikbuzz.demo',
      picks: [
        { over: 1, bucket: '6-10', points: 10, actualRuns: 8 },
        { over: 2, bucket: '6-10', points: 3, actualRuns: 14 },
        { over: 3, bucket: '0-5', points: 3, actualRuns: 7 },
        { over: 4, bucket: '0-5', points: 0, actualRuns: 9 },
      ],
    },
    {
      name: 'Ananya Rao',
      email: 'ananya.fan@krikbuzz.demo',
      picks: [
        { over: 1, bucket: '0-5', points: 3, actualRuns: 8 },
        { over: 2, bucket: '6-10', points: 3, actualRuns: 14 },
        { over: 3, bucket: '6-10', points: 10, actualRuns: 7 },
      ],
    },
  ];

  const defaultFanHash = await bcrypt.hash('FanDemo@123', 10);
  const fanIds = {};

  for (const fan of sampleFans) {
    const { rows: existing } = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [fan.email]
    );
    if (existing.length > 0) {
      fanIds[fan.email] = existing[0].id;
    } else {
      const { rows: inserted } = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'fan')
         RETURNING id`,
        [fan.name, fan.email, defaultFanHash]
      );
      fanIds[fan.email] = inserted[0].id;
    }
  }

  const { rows: predCheck } = await client.query(
    `SELECT 1
     FROM predictions p
     JOIN users u ON u.id = p.user_id
     WHERE p.match_id = $1 AND u.email LIKE '%.fan@krikbuzz.demo'
     LIMIT 1`,
    [demoMatch.id]
  );

  if (predCheck.length === 0) {
    for (const fan of sampleFans) {
      const userId = fanIds[fan.email];
      for (const pick of fan.picks) {
        await client.query(
          `INSERT INTO predictions (
            user_id, match_id, cycle_id, innings, over, bucket, points, actual_runs, status, scored_at
          ) VALUES ($1, $2, $3, 1, $4, $5, $6, $7, 'scored', NOW())
          ON CONFLICT (user_id, match_id, cycle_id, innings, over) DO NOTHING`,
          [userId, demoMatch.id, demoMatch.current_cycle_id, pick.over, pick.bucket, pick.points, pick.actualRuns]
        );
      }
    }
  }

  const { rows: chatCheck } = await client.query(
    `SELECT 1
     FROM chat_messages cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.match_id = $1 AND u.email LIKE '%.fan@krikbuzz.demo'
     LIMIT 1`,
    [demoMatch.id]
  );

  if (chatCheck.length === 0) {
    const sampleChats = [
      {
        email: 'arjun.fan@krikbuzz.demo',
        text: 'What a crisp start! Batting track looks super true under the lights.',
        minsAgo: 8,
      },
      {
        email: 'priya.fan@krikbuzz.demo',
        text: 'Australia pace attack will test the middle overs though — crucial partnership here!',
        minsAgo: 7,
      },
      {
        email: 'rohan.fan@krikbuzz.demo',
        text: 'Locked in 6-10 runs for the next over. Feeling confident!',
        minsAgo: 5,
      },
      {
        email: 'sneha.fan@krikbuzz.demo',
        text: 'Clean strike rotation so far, zero risky shots needed right now.',
        minsAgo: 4,
      },
      {
        email: 'vikram.fan@krikbuzz.demo',
        text: 'Checked Ask AI for the top scorer and run rate — instant verified stats!',
        minsAgo: 2,
      },
      {
        email: 'ananya.fan@krikbuzz.demo',
        text: '185+ looks like par score on this pitch. Bring on the boundaries!',
        minsAgo: 1,
      },
    ];

    for (const msg of sampleChats) {
      await client.query(
        `INSERT INTO chat_messages (match_id, user_id, text, moderation_status, created_at)
         VALUES ($1, $2, $3, 'approved', NOW() - ($4 * INTERVAL '1 minute'))`,
        [demoMatch.id, fanIds[msg.email], msg.text, msg.minsAgo]
      );
    }
  }
}

export async function seedDatabase() {
  await runMigrations();

  return withTransaction(async (client) => {
    const normalizedEmail = env.adminEmail.trim().toLowerCase();
    const { rows: existingAdmin } = await client.query(
      'SELECT id, email, role FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (existingAdmin.length === 0) {
      const passwordHash = await bcrypt.hash(env.adminPassword, 10);
      await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'admin')`,
        [env.adminName, normalizedEmail, passwordHash]
      );
      console.log(`[Seed] Created admin user: ${normalizedEmail}`);
    }

    let { rows: matchRows } = await client.query(
      "SELECT * FROM matches WHERE slug = 'demo'"
    );

    let match = matchRows[0];
    if (!match) {
      const inserted = await client.query(
        `INSERT INTO matches (
          slug, team_a, team_b, format, status, current_innings, last_seq,
          category, series_name, venue
        )
         VALUES ('demo', 'India', 'Australia', 'T20', 'live', 1, 0, 'International', 'Border-Gavaskar T20I Series', 'Melbourne Cricket Ground')
         RETURNING *`
      );
      match = inserted.rows[0];
      console.log('[Seed] Created demo match (India vs Australia, T20)');
    }

    if (!match.current_cycle_id) {
      const created = await createNewMatchCycle(client, match);
      match.current_cycle_id = created.cycle.id;
      console.log('[Seed] Initialized Cycle 1 Innings 1 for demo match');
    }

    await seedExtraMatches(client);
    await seedCommunityEngagement(client, match);

    return match;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDatabase()
    .then(async () => {
      console.log('[Seed] Database seed completed.');
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Failed:', err);
      await pool.end();
      process.exit(1);
    });
}
