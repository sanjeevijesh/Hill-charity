import type { Pool } from 'pg';
import { dateRange, type ReportQuery, type ReportData, type ReportRow, type ReportSummary } from './report-model.ts';

// Never accept SQL expressions from request parameters; every sortable field is allowlisted.
const sortColumns={name:'name',phone:'phone',email:'email',date:'created_at',amount:'amount',status:'status',method:'method',transaction:'transaction',type:'type',packageName:'"packageName"',packageAmount:'"packageAmount"',packageType:'"packageType"',net:'net',mode:'mode'};
const source=`SELECT id,
 CASE WHEN donor->>'manual'='true' THEN reconciled_at ELSE created_at END AS created_at,
 amount,status,COALESCE(donor->>'name','') AS name,
 COALESCE(donor->>'phone','') AS phone,COALESCE(donor->>'email','') AS email,
 COALESCE(NULLIF(donor->>'paymentMethod',''),'unknown') AS method,COALESCE(donor->>'transferReference',payment_id,'') AS transaction,
 COALESCE(donor->>'paymentMode','unknown') AS mode,
 CASE WHEN donor->'package'->>'id' IS NOT NULL OR (donor->>'programme' IS NOT NULL AND donor->>'programme' NOT IN ('','General support')) THEN 'package' ELSE 'normal' END AS type,
 COALESCE(NULLIF(donor->'package'->>'name',''), NULLIF(split_part(donor->>'programme',' - ',1),''), '') AS "packageName",COALESCE(NULLIF(donor->'package'->>'type',''), CASE WHEN donor->>'programme' IS NOT NULL AND donor->>'programme' NOT IN ('','General support') THEN 'Special scheme' ELSE '' END) AS "packageType",
 CASE WHEN donor->'package'->>'amount' ~ '^[0-9]{1,9}$' THEN (donor->'package'->>'amount')::bigint WHEN donor->>'programme' IS NOT NULL AND donor->>'programme' NOT IN ('','General support') THEN amount END AS "packageAmount",
 CASE WHEN status='refunded' THEN 0 WHEN status='paid' THEN amount
 WHEN status='partially_refunded' AND (CASE WHEN donor->>'refundedAmount' ~ '^[0-9]{1,9}$' THEN (donor->>'refundedAmount')::bigint END)<=amount THEN GREATEST(0,amount-(donor->>'refundedAmount')::bigint)
 WHEN status='partially_refunded' THEN NULL ELSE 0 END AS net FROM donations
 WHERE currency='INR' AND status IN ('paid','partially_refunded','refunded')
 AND (donor->>'manual' IS DISTINCT FROM 'true' OR (
   reconciled_at IS NOT NULL AND donor ? 'verifiedBy'
   AND payment_id='manual:' || (donor->>'transferReference')
 ))`;
const totals=`count(*)::int AS total,COALESCE(sum(net),0)::float8 AS collected,
 count(*) FILTER(WHERE type='normal')::int AS normal,count(*) FILTER(WHERE type='package')::int AS package,
 count(*) FILTER(WHERE status IN ('paid','partially_refunded') AND net>0)::int AS confirmed,
 COALESCE(avg(net) FILTER(WHERE status IN ('paid','partially_refunded') AND net>0),0)::float8 AS average,
 count(*) FILTER(WHERE net IS NULL)::int AS "unresolvedRefunds"`;
export async function donationReport(pool:Pool, query:ReportQuery, exportAll=false):Promise<ReportData> {
  const range=dateRange(query);const values:unknown[]=[];const clauses:string[]=[];
  const add=(value:unknown)=>{values.push(value);return '$'+values.length;};
  clauses.push(`created_at >= ${add(range.from)}::date::timestamp AT TIME ZONE 'Asia/Kolkata'`);
  clauses.push(`created_at < (${add(range.to)}::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'`);
  for(const field of ['status','type','method','mode'] as const)if(query[field]!=='all')clauses.push(`${field}=${add(query[field])}`);
  if(query.name.trim())clauses.push(`strpos(lower(name),lower(${add(query.name.trim())}))>0`);
  if(query.phone.trim()) {
    const digits=query.phone.replace(/\D/g,'');
    clauses.push(digits ? `strpos(regexp_replace(phone,'[^0-9]','','g'),${add(digits)})>0` : 'FALSE');
  }
  const filtered=`WITH base AS (${source}), filtered AS (SELECT * FROM base WHERE ${clauses.join(' AND ')})`;
  const client=await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await client.query("SET LOCAL statement_timeout='20s'");
    const summary=(await client.query(`${filtered} SELECT ${totals} FROM filtered`,values)).rows[0] as ReportSummary;
    if(exportAll && summary.total>10000)throw new Error('Export is limited to 10,000 donations. Narrow the date range or filters.');
    const page=exportAll?1:Math.min(query.page,Math.max(1,Math.ceil(summary.total/query.pageSize)));
    const result=await client.query(`${filtered} SELECT * FROM filtered ORDER BY ${sortColumns[query.sort]} ${query.direction==='asc'?'ASC':'DESC'} NULLS LAST,id ASC LIMIT $${values.length+1} OFFSET $${values.length+2}`,[...values,exportAll?10000:query.pageSize,exportAll?0:(page-1)*query.pageSize]);
    const rows:ReportRow[]=result.rows.map(row=>({id:row.id,name:row.name,phone:row.phone,email:row.email,date:row.created_at.toISOString(),amount:Number(row.amount),status:row.status,method:row.method,transaction:row.transaction,type:row.type,packageName:row.packageName,packageAmount:row.packageAmount===null?null:Number(row.packageAmount),packageType:row.packageType,net:row.net===null?null:Number(row.net),mode:row.mode}));
    const series=async(unit:'day'|'week'|'month')=>(await client.query(`${filtered} SELECT to_char(date_trunc('${unit}',created_at AT TIME ZONE 'Asia/Kolkata'),'YYYY-MM-DD') AS label,count(*)::int AS count,COALESCE(sum(net),0)::float8 AS amount FROM filtered GROUP BY 1 ORDER BY 1`,values)).rows;
    const daily=await series('day'),weekly=await series('week'),monthly=await series('month');
    const types=(await client.query(`${filtered} SELECT type AS label,count(*)::int AS count,COALESCE(sum(net),0)::float8 AS amount FROM filtered GROUP BY type ORDER BY type`,values)).rows;
    const packages=(await client.query(`${filtered} SELECT "packageName" AS label,count(*)::int AS count,COALESCE(sum(net),0)::float8 AS amount FROM filtered WHERE type='package' GROUP BY "packageName" ORDER BY amount DESC,label LIMIT 10`,values)).rows;
    // Overview, table, charts and exports share the same filtered snapshot.
    const dashboard=(await client.query(`${filtered} SELECT
      COALESCE(sum(net) FILTER(WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date=(now() AT TIME ZONE 'Asia/Kolkata')::date),0)::float8 AS today,
      COALESCE(sum(net) FILTER(WHERE created_at>=date_trunc('week',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AND created_at<(date_trunc('week',now() AT TIME ZONE 'Asia/Kolkata')+interval '1 week') AT TIME ZONE 'Asia/Kolkata'),0)::float8 AS week,
      COALESCE(sum(net) FILTER(WHERE created_at>=date_trunc('month',now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AND created_at<(date_trunc('month',now() AT TIME ZONE 'Asia/Kolkata')+interval '1 month') AT TIME ZONE 'Asia/Kolkata'),0)::float8 AS month,
      COALESCE(sum(net),0)::float8 AS lifetime,
      count(*) FILTER(WHERE status IN ('paid','partially_refunded') AND net>0)::int AS "lifetimeDonations",
      count(*) FILTER(WHERE type='package' AND status IN ('paid','partially_refunded') AND net>0)::int AS "activePackages"
      FROM filtered`,values)).rows[0];
    const methods=(await client.query(`WITH base AS (${source}) SELECT DISTINCT method FROM base ORDER BY method`)).rows.map(row=>row.method);
    await client.query('COMMIT');
    return {filters:{...query,page},range,generatedAt:new Date().toISOString(),summary,rows,dashboard,charts:{daily,weekly,monthly,types,packages},methods};
  } catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
