export interface UpdateGroupInput {
  id: string;
  code: string;
  name: string;
  created_at: string;
}

export interface GroupRecord {
  id: string;
  code: string;
  name: string;
  created_at: string;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

const UUID_V4_RFC_4122 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_8601_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;
const INPUT_FIELDS = new Set(["id", "code", "name", "created_at"]);

export function validateUpdateGroupInput(raw: unknown): UpdateGroupInput {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ValidationError("Los datos del grupo no son válidos.");
  }

  const input = raw as Record<string, unknown>;

  if (Object.keys(input).some((key) => !INPUT_FIELDS.has(key))) {
    throw new ValidationError("Los datos del grupo no son válidos.");
  }

  if (typeof input.id !== "string" || !UUID_V4_RFC_4122.test(input.id)) {
    throw new ValidationError("El identificador del grupo no es válido.");
  }

  if (typeof input.code !== "string") {
    throw new ValidationError("El código del grupo no es válido.");
  }

  const code = input.code.trim();
  if (!/^[a-z0-9]{4,12}$/i.test(code)) {
    throw new ValidationError("El código del grupo debe tener entre 4 y 12 caracteres alfanuméricos.");
  }

  if (typeof input.name !== "string") {
    throw new ValidationError("El nombre del grupo no es válido.");
  }

  const name = input.name.trim();
  if (name.length === 0) {
    throw new ValidationError("Ponle un nombre al grupo.");
  }
  if (name.length > 120) {
    throw new ValidationError("El nombre del grupo no puede superar los 120 caracteres.");
  }

  if (
    typeof input.created_at !== "string" ||
    !ISO_8601_TIMESTAMP.test(input.created_at) ||
    Number.isNaN(Date.parse(input.created_at))
  ) {
    throw new ValidationError("La fecha de creación debe tener un formato ISO-8601 válido.");
  }

  return {
    id: input.id,
    code: code.toLowerCase(),
    name,
    created_at: input.created_at,
  };
}
