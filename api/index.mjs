// Vercel Function: the whole Express API plus uploaded images. vercel.json rewrites /api/* and /uploads/* here,
// and Express still sees the original path. The handler builds the app on first use (backend/src/serverless.ts).
// NODE_ENV is fixed before the backend loads: its logger and config read it at import time.
process.env.NODE_ENV ??= 'production';

const { default: handler } = await import('../backend/dist/serverless.js');

export default handler;
