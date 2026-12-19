import {databaseConnection} from '../lib/database-config.ts';
import nextEnv from '@next/env';
import pg from 'pg';
nextEnv.loadEnvConfig(process.cwd());
const c=new pg.Client({...databaseConnection(process.env.DATABASE_URL,process.env.DATABASE_SSL_CA)});await c.connect();
try{
  const sessions=await c.query('DELETE FROM admin_sessions WHERE expires_at<now()');
  await c.query("DELETE FROM admin_totp_used WHERE used_at<now()-interval '5 minutes'");
  const limits=await c.query("DELETE FROM rate_limits WHERE expires_at<now()-interval '1 day'");
  console.log(`Expired sessions removed: ${sessions.rowCount}; expired rate-limit keys removed: ${limits.rowCount}.`);
}finally{await c.end();}
