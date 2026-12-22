import { query } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveMatch(idOrSlug, dbClient = null) {
  const exec = dbClient ? dbClient.query.bind(dbClient) : query;
  const isUuid = UUID_REGEX.test(idOrSlug);

  const { rows } = isUuid
    ? await exec('SELECT * FROM matches WHERE id = $1 OR slug = $2 LIMIT 1', [idOrSlug, idOrSlug])
    : await exec('SELECT * FROM matches WHERE slug = $1 LIMIT 1', [idOrSlug]);

  if (rows.length === 0) {
    throw new AppError(`Match '${idOrSlug}' not found`, 404, 'MATCH_NOT_FOUND');
  }
  return rows[0];
}
