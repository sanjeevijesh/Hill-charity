import { z } from 'zod';

export const reportColumns = {
  name:'Donor name', phone:'Phone', email:'Email', date:'Report date (IST)',
  amount:'Amount (INR)', status:'Payment status', method:'Payment method', transaction:'Transaction ID',
  type:'Donation type', packageName:'Package name', packageAmount:'Package amount (INR)', packageType:'Package type', net:'Collected (INR)', mode:'Payment mode'
} as const;
export type ReportColumn = keyof typeof reportColumns;
export const reportQuerySchema = z.object({
  period:z.enum(['daily','weekly','monthly','custom','all']).default('monthly'),
  from:z.string().default(''), to:z.string().default(''),
  name:z.string().trim().max(100).default(''), phone:z.string().trim().max(30).default(''),
  status:z.enum(['all','paid','partially_refunded','refunded']).default('all'),
  type:z.enum(['all','normal','package']).default('all'),
  method:z.string().max(40).regex(/^(all|unknown|[a-z_]+)$/).default('all'),
  mode:z.enum(['live','test','unknown','all']).default('live'),
  sort:z.enum(Object.keys(reportColumns) as [ReportColumn,...ReportColumn[]]).default('date'),
  direction:z.enum(['asc','desc']).default('desc'),
  page:z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize:z.coerce.number().int().min(10).max(100).default(25),
  format:z.enum(['json','csv','xlsx','pdf']).default('json')
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export type ReportRow = {id:string; name:string; phone:string; email:string; date:string; amount:number; status:string; method:string; transaction:string; type:'normal'|'package'; packageName:string; packageAmount:number|null; packageType:string; net:number|null;mode:string};
export type ReportSummary = {total:number; collected:number; normal:number; package:number; average:number; confirmed:number; unresolvedRefunds:number};
export type ReportPoint = {label:string; count:number; amount:number};
export type ReportData = {
  filters:ReportQuery; range:{from:string;to:string}; generatedAt:string; rows:ReportRow[]; summary:ReportSummary;
  dashboard:{today:number;week:number;month:number;lifetime:number;lifetimeDonations:number;activePackages:number};
  charts:{daily:ReportPoint[];weekly:ReportPoint[];monthly:ReportPoint[];types:ReportPoint[];packages:ReportPoint[]}; methods:string[];
};
export function istDate(now = new Date()) { return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now); }
export function dateRange(query:ReportQuery, now = new Date()) {
  const today=istDate(now); const date=new Date(today+'T00:00:00Z');
  let from=today, to=today;
  if(query.period==='weekly'){date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));from=date.toISOString().slice(0,10);}
  if(query.period==='monthly')from=today.slice(0,8)+'01';
  if(query.period==='all')from='1970-01-01';
  if(query.period==='custom'){
    from=query.from;to=query.to;
    for(const value of [from,to])if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Choose valid start and end dates.');
    if(from>to)throw new Error('Start date must be before the end date.');
    if(from<'1970-01-01'||to>'2100-12-31')throw new Error('Choose dates between 1970 and 2100.');
  }
  return {from,to};
}
export function spreadsheetText(value:string) { return /^[\s\u0000-\u001f]*[=+@-]/.test(value) ? "'"+value : value; }
export function money(paise:number) { return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(paise/100); }
export function reportDate(value:string) { return new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}); }

// Preserve identifiers and donor text verbatim; only enum labels are humanized.
export function reportCell(row: ReportRow, key: ReportColumn) {
  if (key === 'date') return reportDate(row.date);
  if (key === 'amount' || key === 'packageAmount' || key === 'net') {
    const value = row[key];
    return value === null ? (key === 'net' ? 'Needs reconciliation' : '\u2014') : money(value);
  }
  const value = String(row[key] || '\u2014');
  return ['status', 'type', 'method', 'mode'].includes(key) ? value.replaceAll('_', ' ') : value;
}
export function reportFilterKey(query: ReportQuery) {
  return JSON.stringify([query.period,query.from,query.to,query.name.trim(),query.phone.trim(),query.status,query.type,query.method,query.mode]);
}
