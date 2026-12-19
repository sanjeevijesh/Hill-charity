// The reports-only admin has no content, upload, history or inbox access.
export function unavailable() {
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
