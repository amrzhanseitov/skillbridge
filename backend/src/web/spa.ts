import express, { type Express } from 'express';
import path from 'node:path';

/**
 * Single-server mode: serves the built frontend (frontend/dist) behind the same helmet headers as the API.
 * Hashed assets are cached for a year; every other GET falls back to index.html for client-side routing.
 * Must be mounted after the API routes and their JSON 404.
 */
export function mountSpa(app: Express, distDir: string): void {
  const assetsDir = path.join(distDir, 'assets');
  const indexHtml = path.join(distDir, 'index.html');

  app.use('/assets', express.static(assetsDir, { index: false, immutable: true, maxAge: '1y' }));
  app.use('/assets', (_req, res) => {
    res.status(404).end();
  });
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get('/{*path}', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
}
