import writeWorkbook, { type Row } from 'write-excel-file/node';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import 'regenerator-runtime/runtime.js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { reportColumns, reportDate, spreadsheetText, type ReportData, type ReportRow } from './report-model.ts';

const columns=Object.entries(reportColumns) as [keyof typeof reportColumns,string][];
export function exportValues(row:ReportRow):(string|number)[] {
  return columns.map(([key])=>key==='date'?reportDate(row.date):['amount','packageAmount','net'].includes(key)?row[key]===null?(key==='packageAmount'?'':'Unknown'):Number(row[key])/100:String(row[key]));
}
export function summaryValues(data:ReportData):(string|number)[][] {
  return [['Hill Charity','Donation collection report'],['Period',`${data.range.from} to ${data.range.to} (IST)`],['Payment mode',data.filters.mode],
    ['Filters',`Name: ${data.filters.name || 'All'}; Phone: ${data.filters.phone || 'All'}; Status: ${data.filters.status}; Type: ${data.filters.type}; Method: ${data.filters.method}`],
    ['Generated at',reportDate(data.generatedAt)],['Total donations',data.summary.total],['Total collected (INR)',data.summary.collected/100],
    ['Normal donations',data.summary.normal],['Package donations',data.summary.package],['Average confirmed donation (INR)',Number((data.summary.average/100).toFixed(2))],
    ['Refunds requiring review',data.summary.unresolvedRefunds],['Basis','Manual transfers use the verification date. Gateway donations use the order date. Refunds reduce collections for the original reporting period.']];
}
export function csvReport(data:ReportData) {
  const escape=(value:string|number)=>'"'+(typeof value==='string'?spreadsheetText(value):String(value)).replace(/"/g,'""')+'"';
  return '\uFEFF'+[...summaryValues(data),[],columns.map(([,label])=>label),...data.rows.map(exportValues)].map(row=>row.map(escape).join(',')).join('\r\n');
}
export async function xlsxReport(data:ReportData) {
  const header = (value: string | number) => ({
    value, fontWeight: 'bold' as const, color: '#FFFFFF', backgroundColor: '#205E9B'
  });
  const summary = summaryValues(data).map((row, i): Row =>
    i === 0 ? row.map(header) : row.map(value => ({value, wrap: true})));
  const sheets = (['normal', 'package'] as const).map(type => {
    const rows: Row[] = [columns.map(([, label]) => header(label))];
    for (const record of data.rows.filter(row => row.type === type)) {
      rows.push(exportValues(record).map(value =>
        typeof value === 'number' ? {type: Number, value, format: '#,##0.00'} :
          {type: String, value, wrap: true}));
    }
    return {
      sheet: type === 'normal' ? 'Normal donations' : 'Package donations',
      data: rows, orientation: 'landscape' as const, stickyRowsCount: 1,
      columns: columns.map(([key]) => ({width: key === 'email' ? 32 : key === 'transaction' ? 30 : 22}))
    };
  });
  // Preserve Excel's built-in filter over each complete donation table.
  return writeWorkbook([
    {sheet: 'Summary', data: summary, columns: [{width: 34}, {width: 100}]},
    ...sheets
  ], {features: [{files: {transform: {'xl/worksheets/sheet{id}.xml': {
    transform(xml, _options, {sheetIndex}) {
      if (sheetIndex === 0) return xml;
      const lastColumn = String.fromCharCode(64 + columns.length);
      const end = lastColumn + sheets[sheetIndex - 1].data.length;
      return xml.replace('</sheetData>', '</sheetData><autoFilter ref="A1:' + end + '"/>');
    }
  }}}}]}).toBuffer();
}
export async function pdfReport(data:ReportData) {
  const doc=await PDFDocument.create();doc.registerFontkit(fontkit);
  const fonts=await Promise.all(['font-2.ttf','NotoSerifTamil-Regular.ttf'].map(async file=>doc.embedFont(await readFile(path.join(process.cwd(),'public/fonts',file)),{subset:true})));
  const sets=fonts.map(font=>new Set(font.getCharacterSet()));
  const runs=(text:string)=>{
    const result:{text:string;font:PDFFont}[]=[];
    for(const char of text.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g,' ')){
      const index=sets.findIndex(set=>set.has(char.codePointAt(0)!));
      if(index<0)throw new Error('PDF cannot render a character in this report. Use Excel or CSV to preserve the original text.');
      const last=result.at(-1);if(last?.font===fonts[index])last.text+=char;else result.push({text:char,font:fonts[index]});
    }return result;
  };
  const widthsCache=new Map<string,number>();
  const width=(text:string,size:number)=>{const key=size+':'+text;const cached=widthsCache.get(key);if(cached!==undefined)return cached;const value=runs(text).reduce((n,r)=>n+r.font.widthOfTextAtSize(r.text,size),0);widthsCache.set(key,value);return value;};
  const wrap=(text:string,size:number,max:number)=>{
    const lines:string[]=[];let current='';
    for(const word of text.split(/\s+/)){
      const candidate=current ? current+' '+word : word;
      if(width(candidate,size)<=max){current=candidate;continue;}
      if(current){lines.push(current);current='';}
      for(const char of word){if(width(current+char,size)>max&&current){lines.push(current);current='';}current+=char;}
    }
    lines.push(current);return lines;
  };
  const ink=rgb(.08,.18,.28),muted=rgb(.3,.35,.4),blue=rgb(.12,.36,.6);
  let page=doc.addPage([1190,842]),y=798;
  const draw=(text:string,x:number,at:number,size=8,color=ink)=>{for(const run of runs(text)){page.drawText(run.text,{x,y:at,font:run.font,size,color});x+=run.font.widthOfTextAtSize(run.text,size);}};
  draw('Hill Charity | Donation collection report',36,y,22);y-=30;
  for(const [label,value] of summaryValues(data).slice(1)){for(const line of wrap(`${label}: ${value}`,9,1118)){draw(line,36,y,9,muted);y-=14;}}
  y-=18;
  const widths=[90,80,120,100,70,80,65,120,60,80,60,65,48,80];
  const header=()=>{let x=36;page.drawRectangle({x,y:y-18,width:1118,height:33,color:blue});columns.forEach(([,label],i)=>{wrap(label,7,widths[i]-8).forEach((line,j)=>draw(line,x+4,y+3-j*10,7,rgb(1,1,1)));x+=widths[i];});y-=32;};
  header();
  for(const row of data.rows){
    const cells=exportValues(row).map(value=>typeof value==='number'?value.toFixed(2):value).map((value,i)=>wrap(String(value),8,widths[i]-12));
    const height=Math.max(30,Math.max(...cells.map(cell=>cell.length))*11+14);
    if(y-height<42){page=doc.addPage([1190,842]);y=798;draw('Hill Charity | Donations continued',36,y,14);y-=26;header();}
    if(row.type==='package')page.drawRectangle({x:36,y:y-height+8,width:1118,height,color:rgb(.94,.96,.98)});
    let x=36;cells.forEach((lines,i)=>{lines.forEach((line,j)=>draw(line,x+4,y-8-j*11,8));x+=widths[i];});
    y-=height;page.drawLine({start:{x:36,y:y+8},end:{x:1154,y:y+8},thickness:.5,color:rgb(.85,.88,.9)});
  }
  for(const [i,p] of doc.getPages().entries()){page=p;draw(`${data.filters.mode.toUpperCase()} | INR | Asia/Kolkata | Page ${i+1} of ${doc.getPageCount()}`,36,22,8,muted);}
  doc.setTitle('Hill Charity donation collection report');return Buffer.from(await doc.save());
}
