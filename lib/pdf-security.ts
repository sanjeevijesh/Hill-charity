// Structural checks for public documents; not a replacement for antivirus scanning.
export async function validatePublicPdf(input:Uint8Array) {
  if(input.byteLength>8*1024*1024||Buffer.from(input.subarray(0,5)).toString()!=='%PDF-')throw new Error('Choose a valid PDF under 8 MB.');
  const {PDFDocument,PDFDict,PDFArray,PDFStream,PDFName,PDFString,PDFHexString}=await import('pdf-lib');
  let doc,pages:number;try{doc=await PDFDocument.load(input,{ignoreEncryption:false,throwOnInvalidObject:true,updateMetadata:false});pages=doc.getPageCount();}catch{throw new Error('Choose a valid, unencrypted PDF.');}
  if(doc.isEncrypted||pages<1||pages>2000)throw new Error('Choose an unencrypted PDF with no more than 2,000 pages.');
  const blockedKeys=new Set(['JS','JavaScript','OpenAction','AA','EmbeddedFiles','EF','XFA','RichMediaContent','AcroForm']);
  const blockedActions=new Set(['JavaScript','Launch','SubmitForm','ImportData','GoToR','GoToE','Rendition','Movie','Sound']);
  const seen=new Set<unknown>();let objects=0;
  const inspect=(object:unknown,depth=0)=>{
    if(!object||seen.has(object))return;seen.add(object);
    if(++objects>100000||depth>100)throw new Error('Choose a simpler PDF document.');
    if(object instanceof PDFStream){inspect(object.dict,depth+1);return;}
    if(object instanceof PDFDict){
      for(const [key,value]of object.entries()){
        const name=key.decodeText();
        if(blockedKeys.has(name)||(name==='S'&&value instanceof PDFName&&blockedActions.has(value.decodeText())))throw new Error('Choose a static PDF without scripts, attachments or interactive actions.');
        if(name==='URI'&&(value instanceof PDFString||value instanceof PDFHexString)&&/^(javascript|vbscript|data|file):/i.test(value.decodeText().replace(/\s/g,'')))throw new Error('Choose a PDF without unsafe links.');
        inspect(value,depth+1);
      }
    }else if(object instanceof PDFArray){for(let i=0;i<object.size();i++)inspect(object.get(i),depth+1);}
  };
  for(const [,object]of doc.context.enumerateIndirectObjects())inspect(object);
}
