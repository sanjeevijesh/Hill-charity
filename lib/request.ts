export class RequestError extends Error {
  status:number;
  constructor(message: string, status = 400) { super(message);this.status=status; }
}
export async function readBytes(request: Request, maxBytes: number, timeoutMs = 15000) {
  const declared = request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) throw new RequestError('Request is too large.', 413);
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = []; let length = 0;
  let timer:ReturnType<typeof setTimeout>;
  const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new RequestError('Request body timed out.',408)),timeoutMs);});
  try {
    while (true) {
      const {done,value}=await Promise.race([reader.read(),timeout]); if(done)break;
      length+=value.byteLength;
      if(length>maxBytes){await reader.cancel();throw new RequestError('Request is too large.',413);}
      chunks.push(value);
    }
  } catch(error){void reader.cancel().catch(()=>{});throw error;} finally {clearTimeout(timer!);reader.releaseLock();}
  const output=new Uint8Array(length);let offset=0;
  for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.byteLength;}
  return output;
}
export async function readJson(request: Request, maxBytes = 4096): Promise<unknown> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new RequestError('Use a JSON request.',415);
  try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readBytes(request,maxBytes)));}
  catch(error){if(error instanceof RequestError)throw error;throw new RequestError('Invalid JSON request.');}
}
export async function readFormData(request: Request, maxBytes: number) {
  const contentType=request.headers.get('content-type')||'';
  if(!contentType.startsWith('multipart/form-data;'))throw new RequestError('Choose a file.');
  const bytes=await readBytes(request,maxBytes,60000);
  try{return await new Response(bytes,{headers:{'Content-Type':contentType}}).formData();}
  catch{throw new RequestError('Invalid file upload.');}
}
