import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { db, limited } from '@/lib/db';
import { reportQuerySchema, dateRange } from '@/lib/report-model';
import { donationReport } from '@/lib/reports';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function GET(request:Request) {
  if(!await isAdmin())return NextResponse.json({error:'Please sign in.'},{status:401,headers});
  const parsed=reportQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if(!parsed.success)return NextResponse.json({error:'Check the report filters.'},{status:400,headers});
  try{dateRange(parsed.data);}catch(error){return NextResponse.json({error:(error as Error).message},{status:400,headers});}
  try{
    if(parsed.data.format!=='json' && await limited('admin-report-exports',20,60))return NextResponse.json({error:'Please wait before exporting another report.'},{status:429,headers});
    const data=await donationReport(await db(),parsed.data,parsed.data.format!=='json');
    if(parsed.data.format==='json')return NextResponse.json(data,{headers});
    const {csvReport,xlsxReport,pdfReport}=await import('@/lib/report-export');
    const format=parsed.data.format;
    const bytes=format==='csv'?Buffer.from(csvReport(data),'utf8'):format==='xlsx'?await xlsxReport(data):await pdfReport(data);
    return new NextResponse(new Uint8Array(bytes),{headers:{...headers,'Content-Type':format==='csv'?'text/csv; charset=utf-8':format==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/pdf','Content-Disposition':`attachment; filename="hill-charity-${data.filters.mode}-${data.range.from}-${data.range.to}.${format}"`}});
  }catch(error){
    const message=error instanceof Error ? error.message : '';
    const expected=message.startsWith('Export is limited')||message.startsWith('PDF cannot render');
    return NextResponse.json({error:expected?message:'Unable to generate the report. Please try again.'},{status:expected?422:503,headers});
  }
}
