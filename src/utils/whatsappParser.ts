import type { Participant, ParticipantCategory, ParsedChatResult } from '../types/participant.ts';

const RESERVED_IG_PATHS = new Set([
  'reel',
  'reels',
  'p',
  'tv',
  'stories',
  'explore',
  'accounts',
  'direct',
  'about',
  'legal',
  'privacy',
  'terms',
  'directory',
  'ar',
  'web',
]);

const SYSTEM_MESSAGE_PATTERNS = [
  /entrou usando o link do grupo/i,
  /mudou as configura[çc][õo]es/i,
  /criou este grupo/i,
  /criptografia de ponta a ponta/i,
  /você entrou usando/i,
  /fixou uma mensagem/i,
  /aguardando mensagem/i,
  /adicionou\s+/i,
  /figurinha omitida/i,
  /v[ií]deo omitido/i,
  /imagem ocultada/i,
  /documento omitido/i,
  /cart[aã]o do contato omitido/i,
  /mensagem apagada/i,
  /conte[uú]do n[aã]o [eé] compat[ií]vel/i,
];

const FEEDBACK_CHATTER_PATTERNS = [
  /algu[eé]m indo pro bairro/i,
  /podem add o/i,
  /obrigada pela ajuda/i,
  /boa noite.*parabenizar/i,
  /cheguei e pensei/i,
  /a parte da tarde/i,
  /s[oó] salvar o pdf/i,
  /eu nao cadastrei o email/i,
  /conte[uú]do de muito valor/i,
  /confesso que estava com receio/i,
  /queria agradecer tamb[eé]m/i,
  /entregaram muito no primeiro dia/i,
  /ansioso para esse evento/i,
  /pra cimaaa/i,
  /sobre ontem, cheguei na parte da tarde/i,
  /conte[uú]do com muito lastro/i,
  /parab[eé]ns time/i,
  /tenho certeza que ser[aá] um sucesso amiga/i,
  /quem puder,\s*coloque seu @ na lista/i,
];

const CITY_PATTERNS: Array<{ pattern: RegExp; city: string }> = [
  { pattern: /(?:^|[^\p{L}])(s[aã]o jos[eé] dos campos|sjc|s\.j\.c)(?=$|[^\p{L}])/iu, city: 'São José dos Campos, SP' },
  { pattern: /(?:^|[^\p{L}])(s[aã]o paulo|sp\s*[–-]|de sp(?=$|[^\p{L}])|em sp(?=$|[^\p{L}]))/iu, city: 'São Paulo, SP' },
  { pattern: /(?:^|[^\p{L}])guarulhos(?=$|[^\p{L}])/iu, city: 'Guarulhos, SP' },
  { pattern: /(?:^|[^\p{L}])jacare[ií](?=$|[^\p{L}])/iu, city: 'Jacareí, SP' },
  { pattern: /(?:^|[^\p{L}])taubat[eé](?=$|[^\p{L}])/iu, city: 'Taubaté, SP' },
  { pattern: /(?:^|[^\p{L}])alphaville(?=$|[^\p{L}])/iu, city: 'Alphaville, SP' },
  { pattern: /(?:^|[^\p{L}])piraju(?=$|[^\p{L}])/iu, city: 'Piraju, SP' },
  { pattern: /(?:^|[^\p{L}])mogi das cruzes(?=$|[^\p{L}])/iu, city: 'Mogi das Cruzes, SP' },
  { pattern: /(?:^|[^\p{L}])aruj[aá](?=$|[^\p{L}])/iu, city: 'Arujá, SP' },
  { pattern: /(?:^|[^\p{L}])niter[oó]i(?=$|[^\p{L}])/iu, city: 'Niterói, RJ' },
  { pattern: /(?:^|[^\p{L}])rio de janeiro(?=$|[^\p{L}])/iu, city: 'Rio de Janeiro, RJ' },
  { pattern: /(?:^|[^\p{L}])campinas(?=$|[^\p{L}])/iu, city: 'Campinas, SP' },
  { pattern: /(?:^|[^\p{L}])belo horizonte(?=$|[^\p{L}])/iu, city: 'Belo Horizonte, MG' },
  { pattern: /(?:^|[^\p{L}])curitiba(?=$|[^\p{L}])/iu, city: 'Curitiba, PR' },
  { pattern: /(?:^|[^\p{L}])florian[oó]polis(?=$|[^\p{L}])/iu, city: 'Florianópolis, SC' },
  { pattern: /(?:^|[^\p{L}])uberl[aâ]ndia(?=$|[^\p{L}])/iu, city: 'Uberlândia, MG' },
];

export function stripInvisibleChars(input: string): string {
  return input
    .replace(/[\u200e\u200f\u202a-\u202e\u2060\ufeff]/g, '')
    .replace(/[\u00a0\u202f\u2007]/g, ' ');
}

export function stripWhatsAppMentions(input: string): string {
  return input
    .replace(/@\u2068[^\u2069]+\u2069/g, '')
    .replace(/[\u2066-\u2069]/g, '');
}

export function normalizeInstagramHandle(raw: string): string | null {
  if (!raw) return null;
  const cleaned = stripInvisibleChars(raw)
    .trim()
    .replace(/^@+/, '')
    .replace(/\/+$/, '')
    .replace(/\.+$/, '');
  if (!/^[a-zA-Z0-9._]{2,30}$/.test(cleaned)) {
    return null;
  }
  if (/^[0-9.]+$/.test(cleaned) || cleaned.startsWith('.')) {
    return null;
  }
  const lower = cleaned.toLowerCase();
  if (RESERVED_IG_PATHS.has(lower)) return null;
  if (/\.(com|br|net|org|app|io|cloud|mp4|pdf|jpg|png)$/i.test(lower)) return null;
  return lower;
}

export function normalizeInstagramUrl(handle: string): string {
  const clean = handle.replace(/^@+/, '').replace(/\.+$/, '').toLowerCase();
  return `https://www.instagram.com/${clean}/`;
}

export function normalizeLinkedinUrl(rawUrl: string): { url: string; handle: string } | null {
  try {
    const withProto = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(withProto);
    if (!parsed.hostname.includes('linkedin.com')) return null;
    const match = parsed.pathname.match(/^\/(in|company)\/([a-zA-Z0-9\-_%]+)/i);
    if (!match) return null;
    const type = match[1].toLowerCase();
    const slug = match[2].replace(/\/+$/, '');
    return {
      url: `https://www.linkedin.com/${type}/${slug}/`,
      handle: `${type}/${slug}`,
    };
  } catch {
    return null;
  }
}

export function extractSocialFromText(
  rawText: string,
  options: { allowSpacedAt?: boolean } = {}
): { instagramHandles: string[]; linkedinUrls: Array<{ url: string; handle: string }> } {
  const text = stripWhatsAppMentions(stripInvisibleChars(rawText));
  const handlesSet = new Set<string>();
  const linkedinMap = new Map<string, { url: string; handle: string }>();

  // 1. Instagram URLs
  const igUrlRegex =
    /https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,30})(?:\/(?:\?[^\s)]*)?|\?[^\s)]*)?(?=$|[\s),.!?:;])/gi;
  let match: RegExpExecArray | null;
  while ((match = igUrlRegex.exec(text)) !== null) {
    const h = normalizeInstagramHandle(match[1]);
    if (h) handlesSet.add(h);
  }

  // 2. @handles (ignore emails and partial non-ASCII handles like @primota.inspiração, allow 1.@handle and "@ handle" in lists)
  const atRegex = options.allowSpacedAt
    ? /(?:^|[\s(,:/]|\b\d+\.)@[ \t]?([a-zA-Z0-9._]{2,30})(?=$|[\s),!?:;/]|\.(?=$|[\s),!?:;/]))/gu
    : /(?:^|[\s(,:/]|\b\d+\.)@([a-zA-Z0-9._]{2,30})(?=$|[\s),!?:;/]|\.(?=$|[\s),!?:;/]))/gu;
  while ((match = atRegex.exec(text)) !== null) {
    const h = normalizeInstagramHandle(match[1]);
    if (h) handlesSet.add(h);
  }

  // 3. LinkedIn URLs
  const liRegex = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|company)\/[a-zA-Z0-9\-_%]+\/?/gi;
  while ((match = liRegex.exec(text)) !== null) {
    const li = normalizeLinkedinUrl(match[0]);
    if (li) {
      linkedinMap.set(li.url, li);
    }
  }

  return {
    instagramHandles: Array.from(handlesSet),
    linkedinUrls: Array.from(linkedinMap.values()),
  };
}

export function isCollaborativeListMessage(text: string): boolean {
  const clean = stripInvisibleChars(text);
  if (/lista de instagrams/i.test(clean)) return true;
  const numberedLines = clean.match(/^\s*\d+\.\s*/gm);
  return (numberedLines?.length ?? 0) >= 5;
}

export function cleanAuthorName(rawAuthor: string): string {
  let name = stripInvisibleChars(rawAuthor)
    .replace(/^~\s*/, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  const withoutHandles = name
    .replace(/\s*@[\w.]+/g, '')
    .replace(/\s*[|/]+\s*$/g, '')
    .trim();
  if (withoutHandles.length >= 3) {
    name = withoutHandles;
  }

  // Clean role suffixes encoded directly in WhatsApp display names
  name = name
    .replace(/\s*\|\s*Advisor.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return name || rawAuthor.trim();
}

export function detectCity(text: string): string | null {
  for (const entry of CITY_PATTERNS) {
    if (entry.pattern.test(text)) {
      return entry.city;
    }
  }
  return null;
}

export function detectCategory(text: string): ParticipantCategory {
  const lower = text.toLowerCase();
  if (/\b(ia|inteligência artificial|agentes|automação|devops|claude|chatgpt)\b/.test(lower)) {
    return 'IA & Automação';
  }
  if (/\b(desenvolvimento web|sites e sistemas|sistemas sob medida|programação|software|desenvolvedor|dev\b|full.?stack|front.?end|back.?end)\b/.test(lower)) {
    return 'Desenvolvimento Web';
  }
  if (/\b(marketplace|e-commerce|mercado livre|shopee|amazon|tiktok shop|imobiliário|airbnb|roupas|confecção|joias|óculos|chef|livros|varejo|bala de caramelo|pré-treino|creatina|negócios)\b/.test(lower)) {
    return 'Negócios';
  }
  if (/\b(odonto|estética|saúde|ginecologista|médicos|fitoterapeuta|parapsicóloga|fonoaudiologia|neurociência|autoconhecimento)\b/.test(lower)) {
    return 'Saúde & Bem-Estar';
  }
  if (/\b(tráfego|trafego|google ads|meta ads|facebook\/instagram ads|viralização|movedigital|pastordotrafegoads)\b/.test(lower)) {
    return 'Marketing & Tráfego';
  }
  if (/\b(vendas|comercial|b2b|high ticket|consórcio|terceirização)\b/.test(lower)) {
    return 'Vendas & Comercial';
  }
  if (/\b(escola|educacional|mentora|mentor|mentoria|oratória|liderança|professora|ead|intérprete|phd|desenvolvimento humano)\b/.test(lower)) {
    return 'Educação & Mentoria';
  }
  if (/\b(branding|comunicação|podcast|tv\b|posicionamento)\b/.test(lower)) {
    return 'Comunicação & Branding';
  }
  if (/\b(lançamento|estrategista|estratégia|copywriting|copy|funil|vsl|webinar)\b/.test(lower)) {
    return 'Estratégia & Lançamentos';
  }
  return 'Outros';
}

function deriveRoleSummary(bio: string | null, rawSender: string): string | null {
  const cleanSender = stripInvisibleChars(rawSender).replace(/^~\s*/, '').trim();
  if (cleanSender.includes('|')) {
    const parts = cleanSender.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1) return parts.slice(1).join(' · ');
  }
  if (/ - /.test(cleanSender)) {
    const parts = cleanSender.split(' - ').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1) return parts.slice(1).join(' · ');
  }
  if (/Fitoterapeuta/i.test(cleanSender)) {
  }
  if (!bio) return null;

  const stripGreetingPrefix = (line: string): string =>
    line
      .replace(
        /^(?:(?:ol[aá]|oi|bom dia|boa tarde|boa noite|fala|prazer|dia meu povo|e a[ií])[,!.\s]*(?:pessoal|turma|galera|gente|queridos|meu povo|a todos)?[,!.\s]*(?:todos bem\??)?[,!.\s]*)+/iu,
        ''
      )
      .trim();

  const firstSentence = bio
    .split(/\n+/)
    .map((l) => stripGreetingPrefix(l.trim()))
    .find((l) => l.length > 20 && !/^https?:\/\//i.test(l));

  if (!firstSentence) return null;
  return firstSentence.length > 110 ? `${firstSentence.slice(0, 107).trim()}...` : firstSentence;
}

function refineNameFromIntro(senderName: string, introText: string): string {
  if (/^pro$/i.test(senderName) && /everton pro/i.test(introText)) {
    return 'Everton Pro';
  }
  if (/^aquele que acalma o mar$/i.test(senderName)) {
    return 'Washington Caetano';
  }
  if (/^marcela$/i.test(senderName) && /marcela costa/i.test(introText)) {
    return 'Marcela Costa';
  }
  if (/^ray$/i.test(senderName) && /rayane/i.test(introText)) {
    return 'Rayane (Ray)';
  }
  if (/^taci luczay$/i.test(senderName) && /taciana luczay/i.test(introText)) {
    return 'Taciana Luczay';
  }
  if (/^pri mota$/i.test(senderName) && /priscila mota/i.test(introText)) {
    return 'Priscila Mota';
  }
  if (/^jul$/i.test(senderName)) {
    return 'Juliana (Jul)';
  }
  if (/^aflora saúde$/i.test(senderName)) {
    return 'Dra. Fernanda Escobar (Aflora Saúde)';
  }
  if (/^gui ferreira/i.test(senderName)) {
  }
  if (/^michelly murchio myka$/i.test(senderName)) {
    return 'Michelly Murchio';
  }
  if (/^joão nicolau oliveira fil$/i.test(senderName)) {
    return 'João Nicolau Oliveira Filho';
  }
  if (/^andre prado$/i.test(senderName)) {
    return 'André Prado';
  }
  return senderName;
}

interface RawMessage {
  timestamp: string;
  date: string;
  senderRaw: string;
  body: string;
}

function splitWhatsAppMessages(rawText: string): RawMessage[] {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const msgHeaderRegex = /^\u200e?\[(\d{2}\/\d{2}\/\d{4}),\s*(\d{2}:\d{2}:\d{2})\]\s*([^:]+):\s?(.*)$/;

  const messages: RawMessage[] = [];
  let current: RawMessage | null = null;

  for (const line of lines) {
    const match = line.match(msgHeaderRegex);
    if (match) {
      if (current) messages.push(current);
      current = {
        date: match[1],
        timestamp: `${match[1]} ${match[2]}`,
        senderRaw: stripInvisibleChars(match[3]).trim(),
        body: match[4] ?? '',
      };
    } else if (current) {
      current.body += `\n${line}`;
    }
  }
  if (current) messages.push(current);
  return messages;
}

function slugifyId(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'participante'
  );
}

export function parseWhatsAppChat(rawText: string): ParsedChatResult {
  const messages = splitWhatsAppMessages(rawText);

  interface Accumulator {
    senderKey: string;
    senderRaw: string;
    name: string;
    introMessages: string[];
    cityHint: string | null;
    instagramHandles: Set<string>;
    linkedinUrls: Map<string, { url: string; handle: string }>;
    joinedAt: string | null;
  }

  const byAuthor = new Map<string, Accumulator>();
  const seenListHandles = new Set<string>();
  const seenListLinkedIn = new Set<string>();
  const handleOwnerMap = new Map<string, string>();

  const getOrCreateAuthor = (senderRaw: string, date: string): Accumulator => {
    const cleanName = cleanAuthorName(senderRaw);
    const key = slugifyId(cleanName);
    let acc = byAuthor.get(key);
    if (!acc) {
      acc = {
        senderKey: key,
        senderRaw,
        name: cleanName,
        introMessages: [],
        cityHint: null,
        instagramHandles: new Set<string>(),
        linkedinUrls: new Map(),
        joinedAt: date,
      };
      byAuthor.set(key, acc);
    }
    const senderSocial = extractSocialFromText(senderRaw);
    for (const h of senderSocial.instagramHandles) {
      acc.instagramHandles.add(h);
      handleOwnerMap.set(h, key);
    }
    return acc;
  };

  for (const msg of messages) {
    const cleanBody = stripInvisibleChars(msg.body).trim();
    const acc = getOrCreateAuthor(msg.senderRaw, msg.date);

    if (SYSTEM_MESSAGE_PATTERNS.some((p) => p.test(cleanBody))) {
      continue;
    }

    if (/^enquete:/i.test(cleanBody)) continue;

    // Detect city even in short follow-up messages (e.g., "São José dos Campos sp" or "Sou de Arujá")
    if (!acc.cityHint) {
      const detected = detectCity(cleanBody);
      if (detected) acc.cityHint = detected;
    }

    if (isCollaborativeListMessage(cleanBody)) {
      const listLines = cleanBody.split('\n');
      const listSectionIndex = listLines.findIndex((l) => /lista de instagrams/i.test(l));
      const preListText =
        listSectionIndex > 0 ? listLines.slice(0, listSectionIndex).join('\n') : '';
      const listBody =
        listSectionIndex >= 0 ? listLines.slice(listSectionIndex).join('\n') : cleanBody;

      if (preListText.trim()) {
        const preSocial = extractSocialFromText(preListText);
        for (const h of preSocial.instagramHandles) {
          if (!seenListHandles.has(h) && !handleOwnerMap.has(h)) {
            acc.instagramHandles.add(h);
            handleOwnerMap.set(h, acc.senderKey);
          }
        }
      }

      const listSocial = extractSocialFromText(listBody, { allowSpacedAt: true });
      for (const h of listSocial.instagramHandles) {
        if (!seenListHandles.has(h)) {
          seenListHandles.add(h);
          if (!handleOwnerMap.has(h)) {
            acc.instagramHandles.add(h);
            handleOwnerMap.set(h, acc.senderKey);
          }
        }
      }
      for (const li of listSocial.linkedinUrls) {
        if (!seenListLinkedIn.has(li.url)) {
          seenListLinkedIn.add(li.url);
          acc.linkedinUrls.set(li.url, li);
        }
      }
      continue;
    }

    const social = extractSocialFromText(cleanBody);
    for (const h of social.instagramHandles) {
      acc.instagramHandles.add(h);
      handleOwnerMap.set(h, acc.senderKey);
    }
    for (const li of social.linkedinUrls) {
      acc.linkedinUrls.set(li.url, li);
    }

    const strippedBody = stripWhatsAppMentions(cleanBody)
      .replace(/<mensagem editada>/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (
      strippedBody.length >= 40 &&
      !FEEDBACK_CHATTER_PATTERNS.some((pattern) => pattern.test(strippedBody))
    ) {
      acc.introMessages.push(
        stripWhatsAppMentions(cleanBody)
          .replace(/<Mensagem editada>/gi, '')
          .replace(/[ \t]{2,}/g, ' ')
          .trim()
      );
    }
  }

  for (const h of seenListHandles) {
    if (!handleOwnerMap.has(h)) {
      const key = `ig-${h}`;
      byAuthor.set(key, {
        senderKey: key,
        senderRaw: `@${h}`,
        name: `@${h}`,
        introMessages: [],
        cityHint: null,
        instagramHandles: new Set([h]),
        linkedinUrls: new Map(),
        joinedAt: null,
      });
    }
  }

  const participants: Participant[] = [];
  let participantsWithLinks = 0;
  let participantsIntroOnly = 0;
  let totalInstagramLinks = 0;
  let totalLinkedinLinks = 0;

  for (const acc of byAuthor.values()) {
    const handles = Array.from(acc.instagramHandles);
    const linkedins = Array.from(acc.linkedinUrls.values());
    const hasSocial = handles.length > 0 || linkedins.length > 0;
    const fullBio = acc.introMessages.length > 0 ? acc.introMessages.join('\n\n') : null;

    if (!hasSocial && (!fullBio || fullBio.length < 55)) {
      continue;
    }

    const displayName = refineNameFromIntro(acc.name, fullBio ?? acc.senderRaw);
    const searchBlob = `${displayName} ${acc.senderRaw} ${fullBio ?? ''} ${handles.join(' ')}`;
    const city = acc.cityHint ?? detectCity(searchBlob);
    const category = detectCategory(searchBlob);
    const roleOrBusiness = deriveRoleSummary(fullBio, acc.senderRaw);
    const primaryLinkedin = linkedins[0] ?? null;

    if (hasSocial) {
      participantsWithLinks += 1;
    } else {
      participantsIntroOnly += 1;
    }
    totalInstagramLinks += handles.length;
    if (primaryLinkedin) totalLinkedinLinks += 1;

    participants.push({
      id: acc.senderKey,
      name: displayName,
      city,
      roleOrBusiness,
      bio: fullBio,
      category,
      categories: [category],
      instagramHandles: handles,
      instagramUrls: handles.map(normalizeInstagramUrl),
      linkedinUrl: primaryLinkedin?.url ?? null,
      linkedinHandle: primaryLinkedin?.handle ?? null,
      hasSocialLinks: hasSocial,
      joinedAt: acc.joinedAt,
      source: 'whatsapp',
    });
  }

  participants.sort((a, b) => {
    if (a.isFeaturedOrganizer && !b.isFeaturedOrganizer) return -1;
    if (!a.isFeaturedOrganizer && b.isFeaturedOrganizer) return 1;
    if (a.hasSocialLinks && !b.hasSocialLinks) return -1;
    if (!a.hasSocialLinks && b.hasSocialLinks) return 1;
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  return {
    eventTitle: 'Diretório da comunidade',
    participants,
    stats: {
      totalMessages: messages.length,
      participantsWithLinks,
      participantsIntroOnly,
      totalInstagramLinks,
      totalLinkedinLinks,
    },
  };
}

export function mergeParticipants(
  base: Participant[],
  incoming: Participant[]
): Participant[] {
  const map = new Map<string, Participant>();

  const upsert = (p: Participant) => {
    let existingKey: string | null = map.has(p.id) ? p.id : null;
    if (!existingKey && p.instagramHandles.length > 0) {
      for (const [k, v] of map.entries()) {
        if (v.instagramHandles.some((h) => p.instagramHandles.includes(h))) {
          existingKey = k;
          break;
        }
      }
    }

    if (!existingKey) {
      map.set(p.id, p);
      return;
    }

    const prev = map.get(existingKey)!;
    const mergedHandles = Array.from(
      new Set([...prev.instagramHandles, ...p.instagramHandles])
    );
    const mergedCategories = Array.from(
      new Set([
        ...(prev.categories?.length ? prev.categories : [prev.category]),
        ...(p.categories?.length ? p.categories : [p.category]),
      ])
    );
    map.set(existingKey, {
      ...prev,
      name: prev.name.startsWith('@') && !p.name.startsWith('@') ? p.name : prev.name,
      city: prev.city || p.city,
      roleOrBusiness: prev.roleOrBusiness || p.roleOrBusiness,
      bio: prev.bio || p.bio,
      category: prev.category !== 'Outros' ? prev.category : p.category,
      categories: mergedCategories,
      launchRole: prev.launchRole === undefined ? p.launchRole : prev.launchRole,
      instagramHandles: mergedHandles,
      instagramUrls: mergedHandles.map(normalizeInstagramUrl),
      linkedinUrl: prev.linkedinUrl || p.linkedinUrl,
      linkedinHandle: prev.linkedinHandle || p.linkedinHandle,
      websiteUrl: prev.websiteUrl || p.websiteUrl,
      hasSocialLinks: mergedHandles.length > 0 || Boolean(prev.linkedinUrl || p.linkedinUrl),
      isFeaturedOrganizer: prev.isFeaturedOrganizer || p.isFeaturedOrganizer,
    });
  };

  for (const p of base) upsert(p);
  for (const p of incoming) upsert(p);

  return Array.from(map.values()).sort((a, b) => {
    if (a.isFeaturedOrganizer && !b.isFeaturedOrganizer) return -1;
    if (!a.isFeaturedOrganizer && b.isFeaturedOrganizer) return 1;
    if (a.hasSocialLinks && !b.hasSocialLinks) return -1;
    if (!a.hasSocialLinks && b.hasSocialLinks) return 1;
    return a.name.localeCompare(b.name, 'pt-BR');
  });
}
