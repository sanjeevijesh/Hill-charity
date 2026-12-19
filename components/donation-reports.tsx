'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDownUp, Download, LoaderCircle, RefreshCw, FileText, X } from 'lucide-react';
import { reportColumns, reportQuerySchema, dateRange, reportCell, istDate, money, reportDate, reportFilterKey, type ReportColumn, type ReportData, type ReportPoint, type ReportQuery } from '@/lib/report-model';

function Chart({title,points,kind='trend'}:{title:string;points:ReportPoint[];kind?:'trend'|'bar'}){
  const max=Math.max(1,...points.map(p=>p.amount));
  return <section className="report-chart"><h3>{title}</h3>{!points.length?<p>No donations in this period.</p>:<>
    {kind==='trend'?<svg viewBox="0 0 600 150" role="img" aria-label={`${title}, ${points.length} periods. Exact values are available below.`}><line x1="10" y1="130" x2="590" y2="130" className="chart-axis"/><polyline className="chart-line" points={points.map((p,i)=>`${10+(points.length===1?290:i*580/(points.length-1))},${130-p.amount/max*110}`).join(' ')}/>{points.length===1&&<circle cx="300" cy={130-points[0].amount/max*110} r="4" className="chart-dot"/>}<text x="10" y="148">{points[0].label}</text><text x="590" y="148" textAnchor="end">{points.at(-1)?.label}</text></svg>:
      <div className="report-bars">{points.map((point,i)=><div key={`${point.label}-${i}`}><span>{point.label}</span><meter min="0" max={max} value={point.amount} aria-label={`${point.label}: ${money(point.amount)}`}/><strong>{money(point.amount)}</strong></div>)}</div>}
    <details><summary>View values</summary><div className="chart-values"><table><thead><tr><th>Period / type</th><th>Donations</th><th>Collected</th></tr></thead><tbody>{points.map((point,i)=><tr key={`${point.label}-${i}`}><td>{point.label}</td><td>{point.count}</td><td>{money(point.amount)}</td></tr>)}</tbody></table></div></details>
  </>}</section>;
}

export function DonationReports({theme}:{theme:'warm'|'blue'}){
  const defaults = reportQuerySchema.parse({ mode: 'live', period: 'daily' });
  const [draft, setDraft] = useState<ReportQuery>(defaults);
  const [query, setQuery] = useState<ReportQuery>(defaults);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');
  const [signedOut, setSignedOut] = useState(false);
  const [showFormatModal, setShowFormatModal] = useState(false);
  const pending = loading || (data !== null && JSON.stringify(data.filters) !== JSON.stringify(query));
  const locked = pending || !!exporting;
  const [refresh, setRefresh] = useState(0);
  const exportLock = useRef(false);

  useEffect(()=>{
    const controller=new AbortController();let active=true;setLoading(true);setError('');setSignedOut(false);
    const timer=setTimeout(()=>controller.abort(),30000);
    fetch('/api/admin/reports?'+new URLSearchParams(Object.entries(query).map(([key,value])=>[key,String(value)])),{signal:controller.signal,cache:'no-store'})
      .then(async response=>{
        if(response.status===401){if(active)setSignedOut(true);throw new Error('Your session has expired. Sign in again to view reports.');}
        if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The server returned an unexpected response. Please retry.');
        const body=await response.json();if(!response.ok)throw new Error(body.error||'Unable to load report.');
        if(active){if(body.filters.page!==query.page){setQuery(q=>({...q,page:body.filters.page}));return;}setData(body);}
      })
      .catch(error=>{if(active){setError(controller.signal.aborted?'The report took too long to load. Narrow the filters or retry.':error instanceof Error?error.message:'Unable to load report.');setData(null);}})
      .finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
    return()=>{active=false;clearTimeout(timer);controller.abort();};
  },[query,refresh]);

  function applyFilters() {
    const parsed=reportQuerySchema.safeParse({...draft,name:draft.name.trim(),phone:draft.phone.trim(),page:1,sort:query.sort,direction:query.direction});
    if(!parsed.success){setError('Check the report filters.');return;}
    try {dateRange(parsed.data);}catch(error){setError((error as Error).message);return;}
    setError('');setDraft(parsed.data);setQuery(parsed.data);
  }

  function resetFilters(){
    const next=reportQuerySchema.parse({mode:'live',period:'daily'});
    setDraft(next);setQuery(next);setError('');setRefresh(n=>n+1);
  }

  function change(key:keyof ReportQuery,value:string){
    setDraft(current=>({...current,[key]:value}));
  }

  function handlePeriodChange(newPeriod:string){
    let from=draft.from;
    let to=draft.to;
    if(newPeriod==='custom'&&(!from||!to)){
      from=data?.range.from||istDate();
      to=data?.range.to||istDate();
    }
    const next={...draft,period:newPeriod as ReportQuery['period'],from,to};
    setDraft(next);
  }

  function handleCustomDateChange(key:'from'|'to',value:string){
    setDraft(current => ({ ...current, [key]: value }));
  }

  function sort(key:ReportColumn){
    setQuery(current=>({...current,sort:key,direction:current.sort===key&&current.direction==='asc'?'desc':'asc',page:1}));
  }

  async function download(format:'csv'|'xlsx'|'pdf'){
    if(exportLock.current||!data||data.summary.total>10000)return;
    exportLock.current=true;setExporting(format);setError('');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);
    try{
      const activeFilters = data.filters;
      const params = new URLSearchParams(Object.entries({
        ...activeFilters, period: 'custom', from: data.range.from, to: data.range.to, format
      }).map(([key, value]) => [key, String(value)]));
      const response=await fetch('/api/admin/reports?'+params,{cache:'no-store',signal:controller.signal});
      if(response.status===401){setSignedOut(true);throw new Error('Your session has expired. Sign in again.');}
      if(!response.ok){const body=await response.json();throw new Error(body.error||'Unable to export.');}
      const url=URL.createObjectURL(await response.blob());const anchor=document.createElement('a');anchor.href=url;anchor.download=`hill-charity-${activeFilters.mode}-${data.range.from}-${data.range.to}.${format}`;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(error){setError(controller.signal.aborted?'Export timed out. Narrow the filters and retry.':error instanceof Error?error.message:'Unable to export.');}finally{clearTimeout(timer);setExporting('');exportLock.current=false;}
  }

  const filtersChanged = reportFilterKey(draft) !== reportFilterKey(query);

  return <main className="admin-workspace reports-page" data-theme={theme}>
    <header className="reports-heading"><div><button type="button" className="admin-button" onClick={async () => {
      try {
        const response = await fetch('/api/admin/logout', { method: 'POST' });
        if (!response.ok) throw new Error();
        window.location.replace('/edit/admin');
      } catch {
        setError('Could not confirm sign-out. Please try again.');
      }
    }}>Sign out</button><h1>Donation reports</h1><Link href="/edit/admin/transfers" className="text-link">Verify a bank or UPI transfer</Link></div><button className="admin-button" disabled={locked} onClick={()=>{setQuery(q=>({...q,page:1}));setRefresh(n=>n+1);}}><RefreshCw size={16}/>Refresh</button></header>
    <form className="report-filters" onSubmit={e=>{e.preventDefault();applyFilters();}}>
      <fieldset disabled={!!exporting}>
      <legend className="sr-only">Donation report filters</legend>
      <label>Period<select aria-label="Period" value={draft.period} onChange={e=>handlePeriodChange(e.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="custom">Custom dates</option><option value="all">All dates</option></select></label>
      {draft.period==='custom'&&<><label>From<input type="date" required min="1970-01-01" max="2100-12-31" value={draft.from} onChange={e=>handleCustomDateChange('from',e.target.value)}/></label><label>To<input type="date" required min={draft.from||'1970-01-01'} max="2100-12-31" value={draft.to} onChange={e=>handleCustomDateChange('to',e.target.value)}/></label></>}
      <label>Donor name<input maxLength={100} value={draft.name} onChange={e=>change('name',e.target.value)} placeholder="Filter by name"/></label>
      <label>Phone number<input maxLength={30} value={draft.phone} onChange={e=>change('phone',e.target.value)} placeholder="Filter by phone"/></label>
      <label>Payment status<select value={draft.status} onChange={e=>change('status',e.target.value)}>{['all','paid','partially_refunded','refunded'].map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select></label>
      <label>Donation type<select value={draft.type} onChange={e=>change('type',e.target.value)}><option value="all">All donations</option><option value="normal">Normal</option><option value="package">Package</option></select></label>
      <label>Payment method<select value={draft.method} onChange={e=>change('method',e.target.value)}>{Array.from(new Set(['all','unknown','upi','card','netbanking','wallet',...(data?.methods||[])])).map(value=><option key={value} value={value}>{value}</option>)}</select></label>
      <label>Payment mode<select value={draft.mode} onChange={e=>change('mode',e.target.value)}><option value="all">All payments</option><option value="live">Live only</option><option value="test">Test only</option></select></label>
      <div className="report-filter-actions">
        <button type="submit" className="admin-button" disabled={locked}>Apply filters</button>
        <button type="button" className="admin-button primary" disabled={locked||!data||filtersChanged||data.summary.total>10000} onClick={()=>setShowFormatModal(true)}>Generate report</button>
        <button type="button" className="admin-button" disabled={locked} onClick={resetFilters}>Reset</button>
      </div>
      </fieldset>
    </form>

    {filtersChanged && <p role="status">Apply filters to update the report.</p>}
    {data && data.summary.total > 10000 && <p role="status">Narrow the filters to export up to 10,000 records.</p>}
    {error&&<div className="form-error" role="alert">{error} {signedOut?<Link href="/edit/admin">Sign in again</Link>:<button type="button" className="admin-button" disabled={locked} onClick={()=>setRefresh(n=>n+1)}>Retry report</button>}</div>}
    {loading&&!data&&<p role="status"><LoaderCircle className="spin" size={18}/> Loading report…</p>}
    {data&&<>
      {loading&&<p role="status" style={{color:'var(--muted)',fontSize:'13px',display:'flex',alignItems:'center',gap:'8px',margin:'8px 0'}}><LoaderCircle className="spin" size={15}/> Updating report…</p>}
      <div className="report-period"><strong>{data.range.from} to {data.range.to} · IST</strong><span>{data.filters.mode === 'all' ? 'ALL PAYMENTS' : data.filters.mode === 'test' ? 'TEST PAYMENTS' : 'LIVE PAYMENTS'}</span></div>
      <h2>Collection overview</h2>
      <section aria-label="Dashboard collection totals" className="report-cards">{[['Today’s collection',money(data.dashboard.today)],['This week',money(data.dashboard.week)],['This month',money(data.dashboard.month)],['Selected period collection',money(data.dashboard.lifetime)],['Confirmed in period',data.dashboard.lifetimeDonations],['Paid packages in period',data.dashboard.activePackages]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</section>
      <section aria-label="Filtered report summary" className="report-cards report-summary">{[['Total donation records',data.summary.total],['Amount collected',money(data.summary.collected)],['Normal records',data.summary.normal],['Package records',data.summary.package],['Average confirmed donation',money(data.summary.average)]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</section>
      {data.summary.unresolvedRefunds>0&&<p className="form-notice" role="status">{data.summary.unresolvedRefunds} partially refunded payments need reconciliation and are excluded from collection totals.</p>}
      <div className="report-charts"><Chart title="Daily donation trend" points={data.charts.daily}/><Chart title="Weekly donation trend" points={data.charts.weekly}/><Chart title="Monthly donation trend" points={data.charts.monthly}/><Chart title="Normal vs package donations" points={data.charts.types} kind="bar"/><Chart title="Top donation packages" points={data.charts.packages} kind="bar"/></div>
      <div className="report-table-heading"><h2>Donation records <span>({data.summary.total})</span></h2></div>
      <div className="report-table-wrap" tabIndex={0} role="region" aria-label="Donation records, scroll horizontally for all columns"><table className="report-table"><thead><tr>{Object.entries(reportColumns).map(([key,label])=>thElement(key, label, query, sort, locked))}</tr></thead><tbody>{data.rows.map(row=><tr key={row.id} className={row.type==='package'?'package-donation':''}>{(Object.keys(reportColumns) as ReportColumn[]).map(key=><td key={key}>{key==='type'?<span className={`donation-type type-${row.type}`}>{row.type}</span>:reportCell(row,key)}</td>)}</tr>)}{!data.rows.length&&<tr><td colSpan={Object.keys(reportColumns).length}>No donation records match these filters. Try a different date range or reset filters.</td></tr>}</tbody></table></div>
      <div className="report-pagination"><label>Rows per page<select aria-label="Rows per page" disabled={locked} value={query.pageSize} onChange={e=>{const pageSize=Number(e.target.value);setQuery(q=>({...q,pageSize,page:1}));setDraft(q=>({...q,pageSize}));}}>{[25,50,100].map(n=><option key={n}>{n}</option>)}</select></label><span>Page {query.page} of {Math.max(1,Math.ceil(data.summary.total/query.pageSize))}</span><button className="admin-button" disabled={locked||query.page===1} onClick={()=>setQuery(q=>({...q,page:q.page-1}))}>Previous</button><button className="admin-button" disabled={locked||query.page*query.pageSize>=data.summary.total} onClick={()=>setQuery(q=>({...q,page:q.page+1}))}>Next</button></div>
    </>}

    {showFormatModal && (
      <div className="admin-modal-backdrop" onClick={()=>setShowFormatModal(false)}>
        <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="format-modal-title" onClick={e=>e.stopPropagation()}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'16px'}}>
            <h2 id="format-modal-title" style={{margin:0,fontSize:'18px',fontWeight:650}}>Generate & Download Report</h2>
            <button type="button" className="admin-icon" aria-label="Close" onClick={()=>setShowFormatModal(false)}>
              <X size={18}/>
            </button>
          </div>
          <p style={{fontSize:'13px',color:'var(--muted)',marginBottom:'18px',lineHeight:1.5}}>
            Select the format to generate and download for the current report ({data?`${data.range.from} to ${data.range.to}`:''}):
          </p>
          <div style={{display:'grid',gap:'10px',margin:'16px 0'}}>
            <button
              type="button"
              className="report-format-btn"
              disabled={!!exporting}
              onClick={async ()=>{
                setShowFormatModal(false);
                await download('pdf');
              }}
            >
              {exporting==='pdf'?<LoaderCircle size={22} className="spin" style={{color:'var(--teal)'}}/>:<FileText size={22} style={{color:'var(--teal)'}}/>}
              <div>
                <strong>PDF Document (.pdf)</strong>
                <small>Formatted document ready for printing, viewing, or archiving</small>
              </div>
            </button>
            <button
              type="button"
              className="report-format-btn"
              disabled={!!exporting}
              onClick={async ()=>{
                setShowFormatModal(false);
                await download('xlsx');
              }}
            >
              {exporting==='xlsx'?<LoaderCircle size={22} className="spin" style={{color:'var(--teal)'}}/>:<Download size={22} style={{color:'var(--teal)'}}/>}
              <div>
                <strong>Excel Spreadsheet (.xlsx)</strong>
                <small>Full data workbook with formatted headers and numbers</small>
              </div>
            </button>
            <button
              type="button"
              className="report-format-btn"
              disabled={!!exporting}
              onClick={async ()=>{
                setShowFormatModal(false);
                await download('csv');
              }}
            >
              {exporting==='csv'?<LoaderCircle size={22} className="spin" style={{color:'var(--teal)'}}/>:<Download size={22} style={{color:'var(--teal)'}}/>}
              <div>
                <strong>CSV File (.csv)</strong>
                <small>Raw comma-separated table data for spreadsheets and external tools</small>
              </div>
            </button>
          </div>
          <div style={{marginTop:'20px',textAlign:'right'}}>
            <button type="button" className="admin-button" onClick={()=>setShowFormatModal(false)}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    )}
  </main>;
}

function thElement(key: string, label: string, query: ReportQuery, sort: (col: ReportColumn) => void, locked: boolean) {
  return (
    <th key={key} scope="col" aria-sort={query.sort===key?query.direction==='asc'?'ascending':'descending':'none'}>
      <button disabled={locked} onClick={()=>sort(key as ReportColumn)}>
        {label}
        <ArrowDownUp size={12}/>
      </button>
    </th>
  );
}
