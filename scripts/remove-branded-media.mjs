import fs from 'node:fs';
import pg from 'pg';
import nextEnv from '@next/env';
import { databaseConnection } from '../lib/database-config.ts';
import { removeBrandedMedia } from '../lib/removed-media.ts';

// Apply to an existing database after pulling the removal of legacy branded photos.
nextEnv.loadEnvConfig(process.cwd());
const client = new pg.Client(databaseConnection(process.env.DATABASE_URL, process.env.DATABASE_SSL_CA));
try {
  await client.connect();
  await client.query('BEGIN');
  const {rows} = await client.query('SELECT draft,published FROM site_content WHERE id=1 FOR UPDATE');
  if (!rows.length) throw new Error('Site content is missing.');
  const draft = removeBrandedMedia(rows[0].draft);
  const published = removeBrandedMedia(rows[0].published);
  if (JSON.stringify(draft) !== JSON.stringify(rows[0].draft) || JSON.stringify(published) !== JSON.stringify(rows[0].published)) {
    await client.query('UPDATE site_content SET draft=$1,published=$2,version=version+1 WHERE id=1', [JSON.stringify(draft), JSON.stringify(published)]);
    await client.query('INSERT INTO content_history(payload,action,actor) VALUES($1,$2,$3)', [JSON.stringify(draft), 'Removed legacy branded photos', 'content-maintenance']);
  }
  await client.query('COMMIT');
  console.log('Removed branded media from draft and published content.');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally {
  await client.end();
}
