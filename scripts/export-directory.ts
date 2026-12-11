import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Participant } from '../src/types/participant.ts';
import { mergeParticipants, parseWhatsAppChat } from '../src/utils/whatsappParser.ts';

const { values } = parseArgs({ options: { exclude: { type: 'string', multiple: true } } });
const base = parseWhatsAppChat(readFileSync('.private/whatsapp-chat.txt', 'utf8'));
const customPath = 'data/custom-participants.json';
const custom: Participant[] = existsSync(customPath) ? JSON.parse(readFileSync(customPath, 'utf8')) : [];
const merged = mergeParticipants(base.participants, custom);
const excluded = new Set(values.exclude);
for (const id of excluded) {
  if (!merged.some((profile) => profile.id === id)) throw new Error(`Perfil não encontrado no diretório: ${id}`);
}

const participants = merged.filter((profile) => !excluded.has(profile.id));
const participantsWithLinks = participants.filter((profile) => profile.hasSocialLinks).length;
const directory = {
  eventTitle: base.eventTitle,
  participants,
  stats: {
    totalMessages: 0,
    participantsWithLinks,
    participantsIntroOnly: participants.length - participantsWithLinks,
    totalInstagramLinks: participants.reduce((total, profile) => total + profile.instagramHandles.length, 0),
    totalLinkedinLinks: participants.filter((profile) => profile.linkedinUrl).length,
  },
};
mkdirSync('data', { recursive: true, mode: 0o700 });
writeFileSync('data/public-directory.json', `${JSON.stringify(directory, null, 2)}\n`, { mode: 0o600 });
console.log(`Exportados ${participants.length} perfis para data/public-directory.json.`);
