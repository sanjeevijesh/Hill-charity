import { readFile } from 'node:fs/promises';
import path from 'node:path';
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-f0-9-]{36}\.(webp|pdf)$/.test(name)) return new Response('Not found', { status: 404 });
  try {
    const bytes = await readFile(path.join(process.cwd(), '.local/uploads', name));
    return new Response(bytes, { headers: { 'Content-Type': name.endsWith('.pdf') ? 'application/pdf' : 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', ...(name.endsWith('.pdf') ? { 'Content-Disposition': 'attachment' } : {}) } });
  } catch { return new Response('Not found', { status: 404 }); }
}
