import { createHmac, timingSafeEqual } from 'node:crypto';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function validTotpSecret(secret:string) { return /^[A-Z2-7]{32,128}$/.test(secret); }
function decode(secret:string) {
  let bits=0,value=0;const bytes:number[]=[];
  for(const char of secret){const n=alphabet.indexOf(char);if(n<0)throw new Error('Invalid authenticator secret.');value=(value<<5)|n;bits+=5;if(bits>=8){bits-=8;bytes.push((value>>>bits)&255);}}
  return Buffer.from(bytes);
}
export function totpCode(secret:string,step:number) {
  if(!validTotpSecret(secret)||!Number.isSafeInteger(step)||step<0)throw new Error('Invalid authenticator configuration.');
  const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));
  const digest=createHmac('sha1',decode(secret)).update(counter).digest();const offset=digest[digest.length-1]&15;
  return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
export function verifyTotp(secret:string,code:string,now=Date.now()):number|null {
  if(!validTotpSecret(secret)||!/^\d{6}$/.test(code)||!Number.isFinite(now)||now<0)return null;
  const current=Math.floor(now/30000);
  for(const step of [current,current-1,current+1])if(step>=0&&timingSafeEqual(Buffer.from(totpCode(secret,step)),Buffer.from(code)))return step;
  return null;
}
