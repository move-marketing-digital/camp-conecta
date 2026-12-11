import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  mergeParticipants,
  normalizeInstagramHandle,
  parseWhatsAppChat,
} from './src/utils/whatsappParser.ts';
import type { ParsedChatResult, Participant } from './src/types/participant.ts';
import { registerCommunity } from './src/server/community.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CHAT_FILE_PATH = path.resolve(__dirname, '.private/whatsapp-chat.txt');
const CUSTOM_DATA_DIR = path.resolve(__dirname, 'data');
const CUSTOM_DATA_PATH = path.resolve(CUSTOM_DATA_DIR, 'custom-participants.json');
const EXAMPLE_DIRECTORY_PATH = path.resolve(CUSTOM_DATA_DIR, 'example-directory.json');

type AvatarCacheEntry =
  | { kind: 'ok'; contentType: string; data: Buffer; expiresAt: number }
  | { kind: 'miss'; expiresAt: number };

const avatarCache = new Map<string, AvatarCacheEntry>();
const avatarInflight = new Map<string, Promise<AvatarCacheEntry>>();
const AVATAR_OK_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const AVATAR_MISS_TTL_MS = 1000 * 30; // 30 seconds for transient misses

// Polite concurrency semaphore (4) so Instagram/LinkedIn stay fast without burst rate-limiting
let activeAvatarFetches = 0;
const MAX_CONCURRENT_AVATAR_FETCHES = 4;
const fetchWaiters: Array<() => void> = [];

async function withAvatarSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeAvatarFetches >= MAX_CONCURRENT_AVATAR_FETCHES) {
    await new Promise<void>((resolve) => fetchWaiters.push(resolve));
  }
  activeAvatarFetches += 1;
  try {
    return await fn();
  } finally {
    activeAvatarFetches -= 1;
    const next = fetchWaiters.shift();
    if (next) next();
  }
}

function buildAvatarCacheKey(igHandles: string[], liHandle: string | null): string {
  return `ig:${igHandles.join(',')}|li:${liHandle ?? ''}`;
}

function extractOgImage(html: string): string | null {
  const match =
    html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
    html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
  if (!match?.[1]) return null;
  const decoded = match[1].replace(/&amp;/g, '&').trim();
  if (!decoded.startsWith('http')) return null;
  if (/static\.cdninstagram\.com\/rsrc\.php|static\.licdn\.com\/aero-v1/i.test(decoded)) {
    return null;
  }
  return decoded;
}

async function fetchImageBuffer(imageUrl: string): Promise<{ contentType: string; data: Buffer } | null> {
  try {
    const res = await fetch(imageUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CampConecta/1.0)' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const arrayBuffer = await res.arrayBuffer();
    const data = Buffer.from(arrayBuffer);
    if (data.byteLength < 200) return null;
    return { contentType, data };
  } catch {
    return null;
  }
}

async function fetchInstagramAvatar(handle: string): Promise<{ contentType: string; data: Buffer } | null> {
  const userAgents = [
    'Twitterbot/1.0',
    'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
  ];
  for (const ua of userAgents) {
    try {
      const pageRes = await fetch(`https://www.instagram.com/${encodeURIComponent(handle)}/`, {
        headers: { 'User-Agent': ua, Accept: 'text/html' },
        signal: AbortSignal.timeout(6000),
      });
      if (!pageRes.ok) continue;
      const html = await pageRes.text();
      const ogUrl = extractOgImage(html);
      if (ogUrl) {
        const img = await fetchImageBuffer(ogUrl);
        if (img) return img;
      }
    } catch {
      // Try next UA
    }
  }
  return null;
}

async function fetchLinkedinAvatar(liPath: string): Promise<{ contentType: string; data: Buffer } | null> {
  const cleanMatch = liPath.match(/^(in|company)\/([a-zA-Z0-9\-_%]+)$/i);
  if (!cleanMatch) return null;
  const type = cleanMatch[1].toLowerCase();
  const slug = cleanMatch[2];

  try {
    const pageRes = await fetch(`https://www.linkedin.com/${type}/${encodeURIComponent(slug)}/`, {
      headers: { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' },
      signal: AbortSignal.timeout(6500),
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const ogUrl = extractOgImage(html);
      if (ogUrl) {
        const img = await fetchImageBuffer(ogUrl);
        if (img) return img;
      }
    }
  } catch {
    // Fallback below
  }

  if (type === 'in') {
    try {
      const img = await fetchImageBuffer(`https://unavatar.io/linkedin/${encodeURIComponent(slug)}?fallback=false`);
      if (img) return img;
    } catch {
      // Ignore
    }
  }
  return null;
}

async function resolveAvatar(igHandles: string[], liHandle: string | null): Promise<AvatarCacheEntry> {
  const cacheKey = buildAvatarCacheKey(igHandles, liHandle);
  const cached = avatarCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const existingInflight = avatarInflight.get(cacheKey);
  if (existingInflight) return existingInflight;

  const task = withAvatarSlot(async (): Promise<AvatarCacheEntry> => {
    for (const handle of igHandles) {
      const img = await fetchInstagramAvatar(handle);
      if (img) {
        const entry: AvatarCacheEntry = {
          kind: 'ok',
          contentType: img.contentType,
          data: img.data,
          expiresAt: Date.now() + AVATAR_OK_TTL_MS,
        };
        avatarCache.set(cacheKey, entry);
        return entry;
      }
    }

    if (liHandle) {
      const img = await fetchLinkedinAvatar(liHandle);
      if (img) {
        const entry: AvatarCacheEntry = {
          kind: 'ok',
          contentType: img.contentType,
          data: img.data,
          expiresAt: Date.now() + AVATAR_OK_TTL_MS,
        };
        avatarCache.set(cacheKey, entry);
        return entry;
      }
    }

    const miss: AvatarCacheEntry = {
      kind: 'miss',
      expiresAt: Date.now() + AVATAR_MISS_TTL_MS,
    };
    avatarCache.set(cacheKey, miss);
    return miss;
  }).finally(() => {
    avatarInflight.delete(cacheKey);
  });

  avatarInflight.set(cacheKey, task);
  return task;
}

function sanitizeAvatarQuery(igRaw: string, liRaw: string): { igHandles: string[]; liHandle: string | null } {
  const igHandles = igRaw
    .split(',')
    .map((h) => normalizeInstagramHandle(h))
    .filter((h): h is string => Boolean(h))
    .slice(0, 3);
  const liCleanMatch = liRaw.trim().match(/^(?:(in|company)\/)?([a-zA-Z0-9\-_%]+)$/i);
  const liHandle = liCleanMatch ? `${(liCleanMatch[1] ?? 'in').toLowerCase()}/${liCleanMatch[2]}` : null;
  return { igHandles, liHandle };
}

function loadBaseResult() {
  const directoryPath = process.env.CAMP_DIRECTORY_PATH;
  if (directoryPath) {
    const published: ParsedChatResult = JSON.parse(fs.readFileSync(directoryPath, 'utf-8'));
    if (typeof published?.eventTitle !== 'string' || !Array.isArray(published.participants) || typeof published.stats?.totalMessages !== 'number') {
      throw new Error('Formato inválido para CAMP_DIRECTORY_PATH. Gere o arquivo com npm run export:directory.');
    }
    return published;
  }
  if (!fs.existsSync(CHAT_FILE_PATH)) {
    return JSON.parse(fs.readFileSync(EXAMPLE_DIRECTORY_PATH, 'utf-8')) as ParsedChatResult;
  }
  const raw = fs.readFileSync(CHAT_FILE_PATH, 'utf-8');
  return parseWhatsAppChat(raw);
}

function loadCustomParticipants(): Participant[] {
  try {
    if (!fs.existsSync(CUSTOM_DATA_PATH)) return [];
    const raw = fs.readFileSync(CUSTOM_DATA_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildDirectoryPayload(merged: Participant[], base: ParsedChatResult, categories: string[]) {
  const participantsWithLinks = merged.filter((p) => p.hasSocialLinks).length;
  const participantsIntroOnly = merged.filter((p) => !p.hasSocialLinks).length;
  const totalInstagramLinks = merged.reduce((acc, p) => acc + p.instagramHandles.length, 0);
  const totalLinkedinLinks = merged.filter((p) => Boolean(p.linkedinUrl)).length;

  return {
    eventTitle: base.eventTitle,
    participants: merged,
    categories,
    stats: {
      totalMessages: base.stats.totalMessages,
      participantsWithLinks,
      participantsIntroOnly,
      totalInstagramLinks,
      totalLinkedinLinks,
    },
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const published = process.env.CAMP_DIRECTORY_PATH ? loadBaseResult() : null;

  app.use(express.json({ limit: '2mb' }));

  const { directory, segmentCatalog } = registerCommunity(
    app,
    process.env.CAMP_DATA_PATH || path.resolve(__dirname, '.private/community.sqlite'),
    () => mergeParticipants((published ?? loadBaseResult()).participants, loadCustomParticipants()),
  );

  app.get('/api/participants', (_req, res) => {
    try {
      const participants = directory();
      const categories = [...segmentCatalog(participants).values()];
      res.json(buildDirectoryPayload(participants, published ?? loadBaseResult(), categories));
    } catch (error) {
      console.error('Failed to load participants:', error);
      res.status(500).json({ error: 'Erro ao carregar participantes do evento.' });
    }
  });

  // Batch resolver so the browser never triggers 404 console errors for unavailable photos
  app.post('/api/avatars/resolve', async (req, res) => {
    try {
      const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 20) : [];
      const resolved: Record<string, string | null> = {};

      await Promise.all(
        items.map(async (item: { key?: unknown; ig?: unknown; li?: unknown }) => {
          const key = typeof item?.key === 'string' ? item.key : '';
          if (!key) return;
          const igStr = Array.isArray(item.ig) ? item.ig.join(',') : typeof item.ig === 'string' ? item.ig : '';
          const liStr = typeof item.li === 'string' ? item.li : '';
          const { igHandles, liHandle } = sanitizeAvatarQuery(igStr, liStr);
          if (igHandles.length === 0 && !liHandle) {
            resolved[key] = null;
            return;
          }
          const result = await resolveAvatar(igHandles, liHandle);
          if (result.kind === 'ok') {
            const params = new URLSearchParams();
            if (igHandles.length > 0) params.set('ig', igHandles.join(','));
            if (liHandle) params.set('li', liHandle);
            resolved[key] = `/api/avatar?${params.toString()}`;
          } else {
            resolved[key] = null;
          }
        })
      );

      res.json({ resolved });
    } catch {
      res.status(200).json({ resolved: {} });
    }
  });

  app.get('/api/avatar', async (req, res) => {
    try {
      const igParam = typeof req.query.ig === 'string' ? req.query.ig : '';
      const liParam = typeof req.query.li === 'string' ? req.query.li : '';
      const { igHandles, liHandle } = sanitizeAvatarQuery(igParam, liParam);

      if (igHandles.length === 0 && !liHandle) {
        return res.status(404).end();
      }

      const result = await resolveAvatar(igHandles, liHandle);
      if (result.kind === 'ok') {
        res.setHeader('Content-Type', result.contentType);
        res.setHeader('Cache-Control', 'public, max-age=21600');
        return res.status(200).send(result.data);
      }

      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(404).end();
    } catch {
      return res.status(404).end();
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  app.listen(PORT, host, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
