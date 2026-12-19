import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import {validatePublicPdf} from './pdf-security.ts';

export async function storeUpload(file: File) {
  if (!file.size || file.size > 8 * 1024 * 1024) throw new Error('Choose a file under 8 MB.');
  const input = Buffer.from(await file.arrayBuffer());
  let buffer: Buffer; let ext: string; let contentType: string;
  if (file.type === 'application/pdf') {
    await validatePublicPdf(input);
    buffer = input; ext = 'pdf'; contentType = 'application/pdf';
  } else {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG, WebP, or PDF.');
    const image = sharp(input, { limitInputPixels: 40_000_000 });
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format || '')) throw new Error('Choose a valid photograph.');
    buffer = await image.rotate().resize({ width: 2800, withoutEnlargement: true }).webp({ quality: 92, smartSubsample: true }).toBuffer();
    ext = 'webp'; contentType = 'image/webp';
  }
  const name = `${randomUUID()}.${ext}`;
  const config = ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_PUBLIC_URL'].map(k => process.env[k]);
  if (config.some(Boolean) && !config.every(Boolean)) throw new Error('Storage configuration is incomplete.');
  if (config.every(Boolean)) {
    const endpoint=new URL(process.env.S3_ENDPOINT!);const publicUrl=new URL(process.env.S3_PUBLIC_URL!);
    if(publicUrl.protocol!=='https:'||publicUrl.username||publicUrl.password||publicUrl.search||publicUrl.hash||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||(endpoint.protocol!=='https:'&&!(endpoint.protocol==='http:'&&['localhost','127.0.0.1'].includes(endpoint.hostname))))throw new Error('Storage configuration is invalid.');
    const client = new S3Client({ endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION || 'auto', credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! }, forcePathStyle: true });
    await client.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: `uploads/${name}`, Body: buffer, ContentType: contentType, ...(ext === 'pdf' ? { ContentDisposition: 'attachment' } : {}), CacheControl: 'public,max-age=31536000,immutable' }));
    return `${process.env.S3_PUBLIC_URL!.replace(/\/$/, '')}/uploads/${name}`;
  }
  const directory = path.join(process.cwd(), '.local/uploads');
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, name), buffer, { flag: 'wx' });
  return `/media/uploads/${name}`;
}
