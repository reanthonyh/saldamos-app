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

  return { name, participants };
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
