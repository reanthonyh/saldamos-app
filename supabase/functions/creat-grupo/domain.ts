export interface Group {
  id: string;
  code: string;
  name: string;
  created_at: string;
}

export interface Participant {
  id: string;
  group_id: string;
  name: string;
  created_at: string;
}

export interface CreateGroupInput {
  name: string;
  participants: string[];
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const CODE_ALPHABET = "abcdefghijkmnopqrstuvwxyz23456789";
const CODE_LENGTH = 6;

export function generateGroupCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  let code = "";
  for (const byte of bytes) {
    code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return code;
}

export function validateCreateGroup(payload: unknown): CreateGroupInput {
  const body = isRecord(payload) ? payload : {};

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length === 0) {
    throw new ValidationError("Ponle un nombre al grupo.");
  }

  const rawParticipants = Array.isArray(body.participants) ? body.participants : [];
  const participants = rawParticipants
    .map(readParticipantName)
    .filter((participantName): participantName is string => participantName !== null);

  if (participants.length < 2) {
    throw new ValidationError("Agrega al menos dos participantes.");
  }

  const repeated = findRepeatedParticipants(participants);
  if (repeated.length > 0) {
    throw new ValidationError(`Quita los participantes repetidos: ${repeated.join(", ")}.`);
  }

  return { name, participants };
}

// Duplicates are compared after trimming and ignoring case, so "Ana", " ana "
// and "ANA" count as the same person. Rejecting is deliberate: silently merging
// two entries would change who takes part in the split.
function findRepeatedParticipants(participants: string[]): string[] {
  const firstByName = new Map<string, string>();
  const repeated: string[] = [];

  for (const participant of participants) {
    const key = participant.toLowerCase();
    const first = firstByName.get(key);

    if (first === undefined) {
      firstByName.set(key, participant);
      continue;
    }

    if (!repeated.includes(first)) {
      repeated.push(first);
    }
  }

  return repeated;
}

function readParticipantName(entry: unknown): string | null {
  if (typeof entry !== "string") {
    return null;
  }
  const trimmed = entry.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
