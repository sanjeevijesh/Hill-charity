import hashlib,zipfile,subprocess,pathlib,sys
P=pathlib.Path
out=P('release');out.mkdir(exist_ok=True)
tracked=subprocess.check_output(['git','ls-files','-z']).decode().split('\0')
roots={'app','components','lib','data','public'}
files={x for x in tracked if x and x.split('/')[0] in roots}
files.update(['package.json','package-lock.json','next-env.d.ts','tsconfig.json','proxy.ts','next.config.ts','scripts/migrate-db.mjs','scripts/provision-admin.mjs','scripts/admin.mjs','PRODUCTION-SETUP.md'])
for x in files:
 p=P(x)
 assert p.is_file() and not p.is_symlink() and not any(v.startswith('.') or v == 'node_modules' or (v == 'uploads' and p.parts[0] != 'app') for v in p.parts),x
 assert p.suffix.lower() in {'.ts','.tsx','.css','.json','.sql','.txt','.avif','.gif','.ico','.jpg','.png','.svg','.ttf','.webp','.woff2','.mjs','.sh','.md'},x
 if p.suffix.lower() in {'.ts','.tsx','.json','.sql','.mjs','.sh','.md','.txt','.css'}:
  t=p.read_text(encoding='utf-8-sig').lower()
  assert all(y not in t for y in [str(P.cwd()).lower(),str(P.home()).lower(),'-----begin private key-----']),x
z=out/'HillCharity-deployment.zip'
with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as f:
 for x in sorted(files): f.write(x,x)
with zipfile.ZipFile(z) as f: assert set(f.namelist())==files and f.testzip() is None
sha=hashlib.sha256(z.read_bytes()).hexdigest()
(out/(z.name+'.sha256')).write_text(sha+'  '+z.name+'\n')
print(len(files),'verified files;',z.stat().st_size,'bytes;',sha)

