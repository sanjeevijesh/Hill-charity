import type { PoolConfig } from 'pg';
export function databaseConnection(connectionString:string,ca?:string):PoolConfig {
  const url=new URL(connectionString);
  if(!['postgres:','postgresql:'].includes(url.protocol))throw new Error('Use a PostgreSQL connection URL.');
  if(['localhost','127.0.0.1','[::1]'].includes(url.hostname))return {connectionString};
  // A connection-string sslmode can override pg's ssl object. Remove those flags
  // and require certificate verification for every non-loopback runtime connection.
  for(const key of [...url.searchParams.keys()])if(key.toLowerCase().startsWith('ssl')||key==='uselibpqcompat')url.searchParams.delete(key);
  return {connectionString:url.toString(),ssl:{rejectUnauthorized:true,...(ca?{ca:ca.replace(/\\n/g,'\n')}:{})}};
}
