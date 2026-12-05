import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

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

export interface CreateGroupPayload {
  name: string;
  participants: string[];
}

export interface UpdateGroupPayload {
  id: string;
  code: string;
  name: string;
  created_at: string;
}

export interface GroupDetails {
  group: Group;
  participants: Participant[];
}

const CREATE_GROUP_FUNCTION = "creat-grupo";
const CREATE_GROUP_ERROR = "No se pudo crear el grupo.";
const UPDATE_GROUP_FUNCTION = "update-group";
const UPDATE_GROUP_ERROR = "No se pudo actualizar el grupo.";
const GROUP_COLUMNS = "id, code, name, created_at";
const PARTICIPANT_COLUMNS = "id, group_id, name, created_at";

export async function createGroup(payload: CreateGroupPayload): Promise<GroupDetails> {
  const { data, error } = await supabase.functions.invoke<GroupDetails>(CREATE_GROUP_FUNCTION, {
    body: payload,
  });

  if (error) {
    throw new Error(await readErrorMessage(error, CREATE_GROUP_ERROR));
  }

  if (!data) {
    throw new Error(CREATE_GROUP_ERROR);
  }

  return data;
}

export async function updateGroup(payload: UpdateGroupPayload): Promise<Group> {
  const { data, error } = await supabase.functions.invoke<{ group: Group }>(UPDATE_GROUP_FUNCTION, {
    body: payload,
  });

  if (error) {
    throw new Error(await readErrorMessage(error, UPDATE_GROUP_ERROR));
  }

  if (!data?.group) {
    throw new Error(UPDATE_GROUP_ERROR);
  }

  return data.group;
}

export async function getGroupByCode(code: string): Promise<GroupDetails | null> {
  const normalizedCode = code.trim().toLowerCase();

  const { data: group, error: groupError } = await supabase
    .from("groups")
    .select(GROUP_COLUMNS)
    .eq("code", normalizedCode)
    .maybeSingle();

  if (groupError) {
    throw new Error(groupError.message);
  }

  if (!group) {
    return null;
  }

  const { data: participants, error: participantsError } = await supabase
    .from("participants")
    .select(PARTICIPANT_COLUMNS)
    .eq("group_id", group.id)
    .order("created_at", { ascending: true });

  if (participantsError) {
    throw new Error(participantsError.message);
  }

  return { group, participants: participants ?? [] };
}

async function readErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (!(error instanceof FunctionsHttpError)) {
    return fallback;
  }

  const body = await readJsonObject(error.context);

  if (body !== null && typeof body.error === "string" && body.error.trim().length > 0) {
    return body.error;
  }

  return fallback;
}

async function readJsonObject(context: unknown): Promise<Record<string, unknown> | null> {
  if (!(context instanceof Response)) {
    return null;
  }

  try {
    const parsed: unknown = await context.json();
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
