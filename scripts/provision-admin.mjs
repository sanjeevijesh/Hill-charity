// Generates an individual admin account locally. Never prints passwords or MFA seeds.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {randomBytes,scryptSync} from 'node:crypto';
import {parseEnv} from 'node:util';
const args=process.argv.slice(2);const at=args.indexOf('--username');const username=at>=0?args[at+1]:'';
if(!/^[a-zA-Z0-9._-]{2,80}$/.test(username||''))throw new Error('Use --username followed by an individual administrator name (2-80 letters, numbers, dots, underscores or hyphens).');
const passAt=args.indexOf('--password');const customPassword=passAt>=0?args[passAt+1]:'';
const fromInput=args.includes('--password-stdin');
if(fromInput && passAt>=0)throw new Error('Choose one password input method.');
const supplied=fromInput ? readFileSync(0,'utf8').replace(/\r?\n$/,'') : customPassword;
if((fromInput || passAt>=0) && (!supplied || supplied.length<15 || supplied.length>256 || /[\r\n]/.test(supplied)))throw new Error('Use a password of 15 to 256 characters on one line.');
const file='.env.local';let contents=existsSync(file)?readFileSync(file,'utf8'):'';const values=parseEnv(contents);
let accounts=values.ADMIN_ACCOUNTS_JSON?JSON.parse(values.ADMIN_ACCOUNTS_JSON):values.ADMIN_USERNAME&&values.ADMIN_PASSWORD_HASH?[{username:values.ADMIN_USERNAME,passwordHash:values.ADMIN_PASSWORD_HASH,...(values.ADMIN_TOTP_SECRET?{totpSecret:values.ADMIN_TOTP_SECRET}:{})}]:[];
if(!Array.isArray(accounts)||accounts.length>20)throw new Error('Review existing administrator configuration first.');
if(accounts.some(a=>a.username===username)&&!args.includes('--replace'))throw new Error('This account exists. Use --replace only to deliberately rotate its password and MFA secret; existing sessions for that account will be revoked.');
const password=supplied||randomBytes(24).toString('base64url'),salt=randomBytes(16).toString('hex');
const passwordHash=`scrypt:${salt}:${scryptSync(password,salt,64).toString('hex')}`;
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,value=0,totpSecret='';
for(const byte of randomBytes(20)){value=(value<<8)|byte;bits+=8;while(bits>=5){bits-=5;totpSecret+=alphabet[(value>>>bits)&31];}}
accounts=accounts.filter(a=>a.username!==username);accounts.push({username,passwordHash,totpSecret});if(accounts.length>20)throw new Error('At most 20 administrator accounts are supported.');
const uri=`otpauth://totp/${encodeURIComponent('Hill Charity:'+username)}?secret=${totpSecret}&issuer=Hill%20Charity&algorithm=SHA1&digits=6&period=30`;
mkdirSync('.local',{recursive:true});const enrollment=`.local/admin-enrollment-${username}-${Date.now()}.txt`;
writeFileSync(enrollment,`Private administrator enrollment\nUsername: ${username}\n${supplied?'':'Password: '+password+'\n'}Authenticator secret: ${totpSecret}\nOffline authenticator setup URI: ${uri}\n\nEnter the secret into your authenticator app. Protect this file as a credential. Do not upload it, paste it into chat or use an online QR generator.\n`,{mode:0o600,flag:'wx'});
for(const [key,val] of Object.entries({ADMIN_ACCOUNTS_JSON:JSON.stringify(accounts).replaceAll('#',String.fromCharCode(92)+'u0023'),...((values.SESSION_SECRET?.length||0)<32?{SESSION_SECRET:randomBytes(48).toString('hex')}:{})})){const pattern=new RegExp(`^${key}=.*$`,'m');contents=pattern.test(contents)?contents.replace(pattern,()=>`${key}=${val}`):contents.trimEnd()+`\n${key}=${val}\n`;}
writeFileSync(file,contents.trimStart(),{mode:0o600});console.log('Administrator configured. Retrieve the new enrollment file privately from .local.');console.log('Restart the app after enrolling your authenticator. Store production values in your deployment secret manager.');
