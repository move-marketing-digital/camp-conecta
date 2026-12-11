import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { CookieOptions, Express, Request, Response } from 'express';
import { authProviders, type AuthProvider } from '../types/community.ts';
import { LAUNCH_ROLES, PARTICIPANT_CATEGORIES, PARTICIPANT_CATEGORY_MAX_LENGTH, type Participant, type ProfileForm } from '../types/participant.ts';
import { extractSocialFromText, normalizeInstagramHandle, normalizeInstagramUrl, normalizeLinkedinUrl } from '../utils/whatsappParser.ts';
import { normalizeSegmentName } from '../utils/participantSearch.ts';
import { profileFormValues } from '../utils/profileForm.ts';
import { configureInstagram } from './instagram.ts';

type Account = { id: string; name: string; email: string | null; provider: AuthProvider | 'instagram' };
type Claim = { id: string; participant_id: string; account_id: string; status: 'pending' | 'approved' | 'rejected'; proof: string; reason: string | null; created_at: string; reviewed_by: string | null; reviewed_at: string | null };
const day = 86_400_000;
const hash = (value: string) => createHash('sha256').update(value).digest('base64url');
const secret = () => randomBytes(32).toString('base64url');
const value = (input: unknown, length: number) => typeof input === 'string' ? input.trim().slice(0, length) : '';
const normalizedName = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function accountReturn(result: string, participantId: string | null) {
  const query = new URLSearchParams({ conta: result });
  if (participantId) query.set('perfil', participantId);
  return `/?${query}`;
}

function readCookie(req: Request, name: string) {
  return req.headers.cookie?.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';
}

function readLinks(instagram: unknown, linkedin: unknown) {
  const input = value(instagram, 500);
  const direct = normalizeInstagramHandle(input);
  const instagramHandles = [...new Set([...extractSocialFromText(input).instagramHandles, ...(direct ? [direct] : [])])].slice(0, 5);
  const linkedinInput = value(linkedin, 500);
  return { instagramHandles, instagramInput: input, linkedin: normalizeLinkedinUrl(linkedinInput), linkedinInput };
}

function readLaunchRole(input: unknown) {
  return input === null ? null : LAUNCH_ROLES.find((role) => role === input);
}

type ProfileFields = Pick<Participant,
  'name' | 'category' | 'launchRole' | 'city' | 'roleOrBusiness' | 'bio' |
  'instagramHandles' | 'instagramUrls' | 'linkedinUrl' | 'linkedinHandle'
>;

function readProfileFields(body: Partial<Record<keyof ProfileForm, unknown>>): { fields: ProfileFields } | { error: string } {
  const name = value(body.name, 120);
  const city = value(body.city, 120);
  const category = typeof body.category === 'string' ? body.category.trim().replace(/\s+/g, ' ') : '';
  const launchRole = readLaunchRole(body.launchRole);
  if (name.length < 2) return { error: 'Informe seu nome completo.' };
  if (!city) return { error: 'Informe sua cidade.' };
  if (category.length > PARTICIPANT_CATEGORY_MAX_LENGTH || !/[\p{L}\p{N}]/u.test(category) || /\p{Cc}/u.test(category)) {
    return { error: 'Escolha ou cadastre um segmento válido.' };
  }
  if (!launchRole) return { error: 'Escolha Especialista ou Estrategista.' };
  const { instagramHandles, instagramInput, linkedin, linkedinInput } = readLinks(body.instagramInput, body.linkedinInput);
  if (linkedinInput && !linkedin) return { error: 'Informe um link válido do LinkedIn.' };
  if (instagramInput && !instagramHandles.length) return { error: 'Informe um @ ou link válido do Instagram.' };
  return { fields: {
    name, city, category, launchRole,
    roleOrBusiness: value(body.roleOrBusiness, 180) || null,
    bio: value(body.bio, 1600) || null,
    instagramHandles,
    instagramUrls: instagramHandles.map(normalizeInstagramUrl),
    linkedinUrl: linkedin?.url ?? null,
    linkedinHandle: linkedin?.handle ?? null,
  } };
}

function hasDuplicateSocialLink(profiles: Participant[], fields: ProfileFields, ownerId?: string) {
  const linkedin = fields.linkedinHandle?.toLowerCase();
  return profiles.some((profile) => {
    if (profile.id === ownerId) return false;
    const savedLinkedin = profile.linkedinUrl
      ? normalizeLinkedinUrl(profile.linkedinUrl)?.handle ?? profile.linkedinHandle
      : profile.linkedinHandle;
    return (linkedin && savedLinkedin?.toLowerCase() === linkedin) ||
      fields.instagramHandles.some((handle) => profile.instagramHandles.some((saved) => saved.toLowerCase() === handle.toLowerCase()));
  });
}

function buildProfile(fields: ProfileFields, previous?: Participant): Participant {
  const { category, launchRole } = fields;
  const categories = previous?.category === category
    ? previous.categories ?? [category]
    : [category, ...(previous?.categories ?? []).filter((item) => item !== previous?.category && item !== category)];
  return {
    ...fields,
    id: previous?.id ?? `manual-${randomUUID()}`,
    categories,
    launchRole: launchRole === undefined ? previous?.launchRole : launchRole,
    websiteUrl: previous?.websiteUrl,
    isFeaturedOrganizer: previous?.isFeaturedOrganizer,
    joinedAt: previous ? previous.joinedAt : new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    source: previous?.source ?? 'manual',
    hasSocialLinks: fields.instagramHandles.length > 0 || Boolean(fields.linkedinUrl),
  };
}

export function registerCommunity(app: Express, dbPath: string, baseDirectory: () => Participant[]) {
  mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT, provider TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_attempts (token_hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, provider TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS profile_owners (participant_id TEXT PRIMARY KEY, account_id TEXT UNIQUE NOT NULL REFERENCES accounts(id));
    CREATE TABLE IF NOT EXISTS instagram_identities (
      instagram_id TEXT PRIMARY KEY, account_id TEXT UNIQUE NOT NULL REFERENCES accounts(id)
    );
    CREATE TABLE IF NOT EXISTS instagram_attempts (
      browser_hash TEXT PRIMARY KEY, state_hash TEXT NOT NULL, participant_id TEXT, session_hash TEXT, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profile_updates (participant_id TEXT PRIMARY KEY, profile TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS community_segments (normalized_name TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS claims (
      id TEXT PRIMARY KEY, participant_id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id),
      status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')), proof TEXT NOT NULL,
      reason TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_by TEXT REFERENCES accounts(id), reviewed_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_pending_claim ON claims(account_id) WHERE status = 'pending';
    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id),
      participant_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  `);
  if (!db.prepare("SELECT 1 FROM pragma_table_info('oauth_attempts') WHERE name = 'participant_id'").get()) {
    db.exec('ALTER TABLE oauth_attempts ADD COLUMN participant_id TEXT');
  }

  const appUrl = new URL(process.env.APP_URL || 'http://127.0.0.1:3000');
  const instagram = configureInstagram(appUrl);
  const instagramTestOnly = process.env.META_INSTAGRAM_TEST_ONLY === 'true';
  const authUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const authKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  let providerCache: { expires: number; result: Promise<AuthProvider[]> } | undefined;

  async function fetchEnabledProviders(url: string, key: string): Promise<AuthProvider[]> {
    try {
      const response = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: key },
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      });
      if (!response.ok) return [];
      const settings = await response.json() as { external?: Partial<Record<AuthProvider, boolean>> } | null;
      return authProviders.filter((provider) => settings?.external?.[provider] === true);
    } catch {
      return [];
    }
  }

  async function getEnabledProviders() {
    if (!authUrl || !authKey) return [];
    if (!providerCache || providerCache.expires <= Date.now()) {
      providerCache = { expires: Date.now() + 15_000, result: fetchEnabledProviders(authUrl, authKey) };
    }
    return providerCache.result;
  }

  const adminIds = new Set((process.env.CAMP_ADMIN_USER_IDS || '').split(',').map((id) => id.trim()).filter(Boolean));
  const isAdmin = (account: Account) => account.provider !== 'instagram' && adminIds.has(account.id);
  const canUseInstagram = (account: Account | undefined) => !instagramTestOnly || Boolean(account && isAdmin(account));
  const cookie: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: appUrl.protocol === 'https:', path: '/' };
  const getAccount = (req: Request) => db.prepare(`SELECT a.* FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires > ?`).get(hash(readCookie(req, 'camp_session')), Date.now()) as Account | undefined;
  const getOwner = (accountId: string) => db.prepare('SELECT participant_id FROM profile_owners WHERE account_id = ?').get(accountId)?.participant_id as string | undefined;
  const getClaim = (accountId: string) => db.prepare('SELECT * FROM claims WHERE account_id = ? ORDER BY rowid DESC LIMIT 1').get(accountId) as Claim | undefined;
  const record = (kind: string, accountId: string, participantId: string | null = null) => db.prepare('INSERT INTO activity (kind, account_id, participant_id) VALUES (?, ?, ?)').run(kind, accountId, participantId);
  const saveProfile = (profile: Participant) => db.prepare(`INSERT INTO profile_updates VALUES (?, ?)
    ON CONFLICT(participant_id) DO UPDATE SET profile = excluded.profile
    WHERE profile_updates.profile != excluded.profile`).run(profile.id, JSON.stringify(profile));
  const transaction = <T,>(write: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = write(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  const directory = () => {
    const profiles = new Map(baseDirectory().map((profile) => [profile.id, profile]));
    for (const row of db.prepare('SELECT profile FROM profile_updates ORDER BY rowid').all()) {
      const profile = JSON.parse(String(row.profile)) as Participant;
      const baseLaunchRole = profiles.get(profile.id)?.launchRole;
      if (!Object.hasOwn(profile, 'launchRole') && baseLaunchRole !== undefined) {
        profile.launchRole = baseLaunchRole;
      }
      profiles.set(profile.id, profile);
    }
    const ownedIds = new Set(db.prepare('SELECT participant_id FROM profile_owners').all().map((row) => row.participant_id));
    return [...profiles.values()].map((profile) => ({ ...profile, isClaimable: !ownedIds.has(profile.id) }));
  };
  const segmentCatalog = (profiles: Participant[]) => {
    const catalog = new Map<string, string>();
    const add = (name: string) => {
      const key = normalizeSegmentName(name);
      if (key && !catalog.has(key)) catalog.set(key, name);
    };
    PARTICIPANT_CATEGORIES.forEach(add);
    for (const row of db.prepare('SELECT name FROM community_segments').all()) add(String(row.name));
    for (const profile of profiles) {
      add(profile.category);
      profile.categories?.forEach(add);
    }
    return catalog;
  };
  const withCanonicalSegment = (fields: ProfileFields, profiles: Participant[]) => ({
    ...fields,
    category: segmentCatalog(profiles).get(normalizeSegmentName(fields.category)) ?? fields.category,
  });
  const saveProfileWithSegment = (profile: Participant) => {
    db.prepare('INSERT OR IGNORE INTO community_segments (normalized_name, name) VALUES (?, ?)')
      .run(normalizeSegmentName(profile.category), profile.category);
    saveProfile(profile);
  };

  app.get('/api/auth/instagram/start', (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    const target = value(req.query.perfil, 250) || null;
    const account = getAccount(req);
    if (!instagram || !canUseInstagram(account)) return res.redirect(accountReturn('instagram-indisponivel', target));
    if (target) {
      const profile = directory().find((item) => item.id === target);
      if (!profile?.isClaimable || !profile.instagramHandles.length || (account && getOwner(account.id))) {
        return res.redirect(accountReturn('instagram-vinculo', target));
      }
    }

    const browserToken = secret();
    const state = secret();
    const sessionHash = account ? hash(readCookie(req, 'camp_session')) : null;
    db.prepare('DELETE FROM instagram_attempts WHERE expires <= ? OR browser_hash = ?').run(Date.now(), hash(readCookie(req, 'camp_instagram')));
    db.prepare('INSERT INTO instagram_attempts VALUES (?, ?, ?, ?, ?)').run(hash(browserToken), hash(state), target, sessionHash, Date.now() + 600_000);
    res.cookie('camp_instagram', browserToken, { ...cookie, maxAge: 600_000 }).redirect(instagram.authorize(state));
  });

  app.get('/api/auth/instagram/callback', async (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    const attempt = db.prepare(`DELETE FROM instagram_attempts WHERE browser_hash = ? AND state_hash = ? AND expires > ?
      RETURNING participant_id, session_hash`).get(hash(readCookie(req, 'camp_instagram')), hash(value(req.query.state, 100)), Date.now());
    const target = (attempt?.participant_id ?? null) as string | null;
    const finish = (result: string) => res.redirect(accountReturn(result, target));
    if (!attempt || !instagram || !canUseInstagram(getAccount(req))) return finish('instagram-erro');
    res.clearCookie('camp_instagram', cookie);
    const code = value(req.query.code, 2048);
    if (req.query.error || !code) return finish(req.query.error === 'access_denied' ? 'instagram-cancelado' : 'instagram-erro');
    try {
      const verification = await instagram.identify(code);
      if ('error' in verification) return finish(verification.error);
      const { identity } = verification;
      const token = secret();
      const result = transaction(() => {
        const account = getAccount(req);
        const sessionHash = account ? hash(readCookie(req, 'camp_session')) : null;
        if (attempt.session_hash !== sessionHash) return 'instagram-erro';
        const linked = db.prepare(`SELECT a.id, a.provider FROM instagram_identities i
          JOIN accounts a ON a.id = i.account_id WHERE i.instagram_id = ?`).get(identity.id) as Pick<Account, 'id' | 'provider'> | undefined;
        let accountId = linked?.id;
        if (target) {
          const profiles = directory();
          const matches = profiles.filter((profile) => profile.instagramHandles.some((handle) => handle.toLowerCase() === identity.username));
          if (!matches.some((profile) => profile.id === target)) return 'instagram-diferente';
          if (matches.length !== 1) return 'instagram-duplicado';
          if (!matches[0].isClaimable || linked || (account && getOwner(account.id))) return 'instagram-vinculo';

          accountId = account?.id ?? `instagram:${identity.id}`;
          if (!account) db.prepare('INSERT INTO accounts VALUES (?, ?, NULL, ?)').run(accountId, matches[0].name, 'instagram');
          db.prepare('INSERT INTO instagram_identities VALUES (?, ?)').run(identity.id, accountId);
          db.prepare('INSERT INTO profile_owners VALUES (?, ?)').run(target, accountId);
          db.prepare(`UPDATE claims SET status = 'approved', reason = 'Titularidade confirmada pelo Instagram.', reviewed_at = CURRENT_TIMESTAMP
            WHERE account_id = ? AND participant_id = ? AND status = 'pending'`).run(accountId, target);
          db.prepare(`UPDATE claims SET status = 'rejected', reason = 'Titularidade definida pela verificação do Instagram.', reviewed_at = CURRENT_TIMESTAMP
            WHERE (account_id = ? OR participant_id = ?) AND status = 'pending'`).run(accountId, target);
          record('claim_instagram_verified', accountId, target);
        }
        if (!accountId) return 'instagram-sem-vinculo';
        if (!account && linked && linked.provider !== 'instagram') return 'instagram-usar-login-social';
        if (account && account.id !== accountId) return 'instagram-vinculo';
        if (!account) {
          db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
          db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), accountId, Date.now() + 7 * day);
          record('login', accountId);
        }
        return target ? 'instagram-verificado' : '1';
      });
      if ((result === 'instagram-verificado' || result === '1') && !attempt.session_hash) {
        res.cookie('camp_session', token, { ...cookie, maxAge: 7 * day });
      }
      return finish(result);
    } catch {
      return finish('instagram-erro');
    }
  });

  app.use('/api', (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && /^\/(account|admin|visits|participants)(\/|$)/i.test(req.path)) {
      const origin = req.get('origin');
      if (origin !== appUrl.origin) return res.status(403).json({ error: 'Origem da solicitação inválida.' });
    }
    next();
  });

  app.get('/api/auth/:provider/start', async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store');
      const provider = authProviders.find((item) => item === req.params.provider);
      const participantId = value(req.query.perfil, 250);
      const claimTarget = participantId && directory().some((profile) => profile.id === participantId && profile.isClaimable) ? participantId : null;
      if (!authUrl || !provider || !(await getEnabledProviders()).includes(provider)) {
        return res.redirect(accountReturn('indisponivel', claimTarget));
      }
      const verifier = secret();
      const attempt = secret();
      db.prepare('DELETE FROM oauth_attempts WHERE expires <= ? OR token_hash = ?').run(Date.now(), hash(readCookie(req, 'camp_oauth')));
      db.prepare('INSERT INTO oauth_attempts (token_hash, verifier, provider, expires, participant_id) VALUES (?, ?, ?, ?, ?)').run(hash(attempt), verifier, provider, Date.now() + 600_000, claimTarget);
      res.cookie('camp_oauth', attempt, { ...cookie, maxAge: 600_000 });
      const url = new URL(`${authUrl}/auth/v1/authorize`);
      url.search = new URLSearchParams({ provider, redirect_to: new URL('/api/auth/callback', appUrl).href, code_challenge: hash(verifier), code_challenge_method: 's256' }).toString();
      res.set('Referrer-Policy', 'no-referrer').redirect(url.href);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/auth/callback', async (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }).clearCookie('camp_oauth', cookie);
    let claimTarget: string | null = null;
    const fail = () => res.redirect(accountReturn('erro', claimTarget));
    try {
      const code = value(req.query.code, 500);
      const attempt = db.prepare('DELETE FROM oauth_attempts WHERE token_hash = ? AND expires > ? RETURNING verifier, provider, participant_id').get(hash(readCookie(req, 'camp_oauth')), Date.now());
      claimTarget = typeof attempt?.participant_id === 'string' ? attempt.participant_id : null;
      if (!authUrl || !authKey || !attempt || !code) return fail();
      const tokenResponse = await fetch(`${authUrl}/auth/v1/token?grant_type=pkce`, {
        method: 'POST', headers: { apikey: authKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ auth_code: code, code_verifier: attempt.verifier }), signal: AbortSignal.timeout(8000),
      });
      if (!tokenResponse.ok) return fail();
      const { access_token: accessToken } = await tokenResponse.json();
      if (typeof accessToken !== 'string' || !accessToken) return fail();
      const userResponse = await fetch(`${authUrl}/auth/v1/user`, {
        headers: { apikey: authKey, Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000),
      });
      if (!userResponse.ok) return fail();
      const user = await userResponse.json();
      const identity = Array.isArray(user.identities) && user.identities.find((item: { provider?: string }) => item.provider === attempt.provider);
      if (!identity || typeof user.id !== 'string' || !user.id || user.is_anonymous) return fail();
      const data = identity.identity_data ?? {};
      const name = value(data.full_name || data.name, 120) || 'Participante';
      const email = data.email_verified === true ? value(data.email, 254) || null : null;
      const token = secret();
      transaction(() => {
        db.prepare(`INSERT INTO accounts VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, email = excluded.email, provider = excluded.provider`).run(user.id, name, email, String(attempt.provider));
        db.prepare('DELETE FROM sessions WHERE expires <= ? OR token_hash = ?').run(Date.now(), hash(readCookie(req, 'camp_session')));
        db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), user.id, Date.now() + 7 * day);
        record('login', user.id);
      });
      res.cookie('camp_session', token, { ...cookie, maxAge: 7 * day }).redirect(accountReturn('1', claimTarget));
    } catch {
      fail();
    }
  });

  function requireAccount(req: Request, res: Response, admin = false) {
    res.set('Cache-Control', 'no-store');
    const account = getAccount(req);
    if (!account) { res.status(401).json({ error: 'Entre com uma conta social para continuar.' }); return; }
    if (admin && !isAdmin(account)) { res.status(403).json({ error: 'Acesso restrito à administração.' }); return; }
    return account;
  }

  app.get('/api/account', async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store');
      const enabledProviders = await getEnabledProviders();
      const account = getAccount(req);
      const auth = { authEnabled: enabledProviders.length > 0, authProviders: enabledProviders, instagramEnabled: Boolean(instagram) && canUseInstagram(account) };
      if (!account) return res.json({ ...auth, account: null });
      const ownerId = getOwner(account.id);
      const claim = getClaim(account.id);
      res.json({ ...auth, account: { ...account, isAdmin: isAdmin(account) },
        profile: ownerId ? directory().find((profile) => profile.id === ownerId) ?? null : null,
        claim: claim ? { status: claim.status, reason: claim.reason, participant_id: claim.participant_id } : null,
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/account/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash(readCookie(req, 'camp_session')));
    res.clearCookie('camp_session', cookie).status(204).end();
  });

  app.get('/api/account/matches', (req, res) => {
    const account = requireAccount(req, res);
    if (!account) return;
    const query = value(req.query.q, 240);
    const { instagramHandles, linkedin } = readLinks(query, query);
    const name = normalizedName(query || account.name);
    const nameParts = name.split(' ').filter((part) => part.length > 2);
    const suggestions = directory().flatMap((profile) => {
      if (!profile.isClaimable || !profile.instagramHandles.length) return [];
      const profileName = normalizedName(profile.name);
      const sameLink = Boolean(linkedin?.handle && linkedin.handle.toLowerCase() === profile.linkedinHandle?.toLowerCase()) || instagramHandles.some((handle) => profile.instagramHandles.some((saved) => saved.toLowerCase() === handle.toLowerCase()));
      const score = sameLink ? 3 : name.length > 2 && profileName.includes(name) ? 2 : nameParts.length > 1 && nameParts.every((part) => profileName.includes(part)) ? 1 : 0;
      return score ? [{ profile, score }] : [];
    }).sort((left, right) => right.score - left.score).slice(0, 8);
    res.json({ matches: suggestions.map(({ profile }) => profile) });
  });

  app.post('/api/account/claims', (req, res) => {
    res.status(410).json({ error: 'Abra o perfil no diretório e verifique a titularidade pelo Instagram.' });
  });

  app.post('/api/account/profile', (req, res) => {
    const account = requireAccount(req, res);
    if (!account) return;
    const parsed = readProfileFields(req.body ?? {});
    if ('error' in parsed) return res.status(400).json({ error: parsed.error });
    const { fields } = parsed;
    const edited = transaction(() => {
      const ownerId = getOwner(account.id);
      if (!ownerId && getClaim(account.id)?.status === 'pending') return;
      const profiles = directory();
      const previous = ownerId ? profiles.find((profile) => profile.id === ownerId) : undefined;
      if (ownerId && !previous) return;
      if (hasDuplicateSocialLink(profiles, fields, ownerId)) return;
      const profile = buildProfile(withCanonicalSegment(fields, profiles), previous);
      if (!ownerId) db.prepare('INSERT INTO profile_owners VALUES (?, ?)').run(profile.id, account.id);
      saveProfileWithSegment(profile);
      record(ownerId ? 'profile_updated' : 'profile_created', account.id, profile.id);
      return { profile, created: !ownerId };
    });
    if (!edited) return res.status(409).json({ error: 'Há um pedido em análise ou um perfil com esse link. Procure pelo perfil existente em Meu perfil.' });
    res.status(edited.created ? 201 : 200).json({ profile: edited.profile });
  });

  app.post('/api/account/profile/launch-role', (req, res) => {
    const account = requireAccount(req, res);
    if (!account) return;
    const launchRole = readLaunchRole(req.body?.launchRole);
    if (launchRole === undefined) {
      return res.status(400).json({ error: 'Escolha um papel em lançamentos válido.' });
    }
    const edited = transaction(() => {
      const ownerId = getOwner(account.id);
      const current = ownerId ? directory().find((profile) => profile.id === ownerId) : undefined;
      if (!current) return;
      if (current.launchRole === launchRole) return current;

      const profile: Participant = { ...current, launchRole };
      saveProfile(profile);
      if ((current.launchRole ?? null) !== launchRole) record('profile_updated', account.id, profile.id);
      return profile;
    });
    if (!edited) return res.status(409).json({ error: 'Vincule um perfil à sua conta para editar seu papel em lançamentos.' });
    res.json({ profile: edited });
  });

  app.post('/api/participants', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const parsed = readProfileFields(req.body ?? {});
    if ('error' in parsed) return res.status(400).json({ error: parsed.error });
    const { fields } = parsed;
    const created = transaction(() => {
      const profiles = directory();
      if (hasDuplicateSocialLink(profiles, fields)) return;
      const profile = buildProfile(withCanonicalSegment(fields, profiles));
      saveProfileWithSegment(profile);
      return profile;
    });
    if (!created) return res.status(409).json({ error: 'Este link já está em um perfil. Procure e use o card existente no diretório.' });
    res.status(201).json({ profile: { ...created, isClaimable: true } });
  });

  app.post('/api/participants/:id/profile', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const parsed = readProfileFields(req.body?.profile ?? {});
    if ('error' in parsed) return res.status(400).json({ error: parsed.error });
    const { fields } = parsed;
    const edited = transaction<{ profile: Participant } | { status: number; error: string }>(() => {
      const profiles = directory();
      const current = profiles.find((profile) => profile.id === req.params.id);
      if (!current) return { status: 404, error: 'Perfil não encontrado no diretório.' };
      const profile = buildProfile(withCanonicalSegment(fields, profiles), current);
      const previous = JSON.stringify(profileFormValues(current));
      if (previous === JSON.stringify(profileFormValues(profile))) return { profile: current };
      if (previous !== req.body?.previous) {
        return { status: 409, error: 'Este perfil mudou enquanto você editava. Recarregue o diretório e abra o perfil novamente.' };
      }
      if (hasDuplicateSocialLink(profiles, fields, current.id)) {
        return { status: 409, error: 'Um dos links sociais já está em outro perfil do diretório.' };
      }
      saveProfileWithSegment(profile);
      return { profile: { ...profile, isClaimable: current.isClaimable } };
    });
    if ('error' in edited) return res.status(edited.status).json({ error: edited.error });
    res.json({ profile: edited.profile });
  });

  app.post('/api/participants/:id/launch-role', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const launchRole = readLaunchRole(req.body?.launchRole);
    if (launchRole === undefined) return res.status(400).json({ error: 'Escolha um papel em lançamentos válido.' });
    const edited = transaction(() => {
      const current = directory().find((profile) => profile.id === req.params.id);
      if (!current) return;
      const profile = { ...current, launchRole };
      saveProfile(profile);
      return profile;
    });
    if (!edited) return res.status(404).json({ error: 'Perfil não encontrado no diretório.' });
    res.json({ profile: edited });
  });

  app.post('/api/visits', (req, res) => {
    const id = value(req.body?.id, 80);
    if (!/^[a-f\d-]{36}$/i.test(id)) return res.status(400).end();
    db.prepare('INSERT OR IGNORE INTO visits (id) VALUES (?)').run(id);
    res.status(204).end();
  });

  app.get('/api/admin', (req, res) => {
    if (!requireAccount(req, res, true)) return;
    const profiles = new Map(directory().map((profile) => [profile.id, profile]));
    const claims = db.prepare(`SELECT c.*, a.name, a.email, a.provider, reviewer.name AS reviewer_name FROM claims c JOIN accounts a ON a.id = c.account_id LEFT JOIN accounts reviewer ON reviewer.id = c.reviewed_by ORDER BY c.status = 'pending' DESC, c.rowid DESC LIMIT 100`).all();
    res.json({ metrics: db.prepare(`SELECT (SELECT count(*) FROM visits) AS visits,
      count(*) FILTER (WHERE kind = 'login') AS logins, count(DISTINCT account_id) FILTER (WHERE kind = 'login') AS users,
      (SELECT count(*) FROM profile_updates WHERE json_extract(profile, '$.source') = 'manual') AS createdProfiles,
      (SELECT count(*) FROM claims WHERE status = 'pending') AS pending FROM activity`).get(),
      claims: claims.map((claim) => ({ ...claim, profile: profiles.get(String(claim.participant_id)) ?? null })),
      activity: db.prepare('SELECT e.kind, e.created_at, a.name FROM activity e JOIN accounts a ON a.id = e.account_id ORDER BY e.id DESC LIMIT 30').all(),
    });
  });

  app.post('/api/admin/claims/:id', (req, res) => {
    const admin = requireAccount(req, res, true);
    if (!admin) return;
    const status = req.body?.decision;
    const reason = value(req.body?.reason, 500);
    if ((status !== 'approved' && status !== 'rejected') || reason.length < 5) return res.status(400).json({ error: 'Escolha a decisão e registre como a titularidade foi verificada ou por que foi recusada.' });
    const reviewed = transaction(() => {
      const claim = db.prepare('SELECT * FROM claims WHERE id = ? AND status = ?').get(req.params.id, 'pending') as Claim | undefined;
      if (!claim || claim.account_id === admin.id) return false;
      if (status === 'approved') {
        if (!directory().some((profile) => profile.id === claim.participant_id) || getOwner(claim.account_id) || db.prepare('SELECT 1 FROM profile_owners WHERE participant_id = ?').get(claim.participant_id)) return false;
        db.prepare('INSERT INTO profile_owners VALUES (?, ?)').run(claim.participant_id, claim.account_id);
        db.prepare(`UPDATE claims SET status = 'rejected', reason = 'Perfil vinculado após outra análise.', reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE participant_id = ? AND status = 'pending' AND id != ?`).run(admin.id, claim.participant_id, claim.id);
      }
      db.prepare('UPDATE claims SET status = ?, reason = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, reason, admin.id, claim.id);
      record(status === 'approved' ? 'claim_approved' : 'claim_rejected', admin.id, claim.participant_id);
      return true;
    });
    if (!reviewed) return res.status(409).json({ error: 'Pedido indisponível. Solicitações da própria conta exigem outro administrador.' });
    res.json({ status });
  });

  return { directory, segmentCatalog };
}
