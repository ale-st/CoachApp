import { createAppError } from "../errors/errorHandler";

const CATALOG_URL =
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";
const IMAGE_BASE_URL =
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface FreeExerciseDbItem {
  id: string;
  name: string;
  equipment?: string | null;
  primaryMuscles?: string[];
  images?: string[];
}

export interface ExternalExerciseResult {
  id: string;
  nome: string;
  equipamento: string | null;
  musculos_principais: string[];
  imagens: string[];
}

let cachedCatalog: FreeExerciseDbItem[] | null = null;
let cachedAt = 0;

const PT_TO_EN_SYNONYMS: Array<[RegExp, string]> = [
  [/\belevacao lateral\b|\blevantamento lateral\b/g, "lateral raise"],
  [/\bpuxada frontal\b/g, "lat pulldown"],
  [/\bsupino\b/g, "bench press"],
  [/\bagachamento\b/g, "squat"],
  [/\blevantamento terra\b|\bterra\b/g, "deadlift"],
  [/\brosca\b/g, "curl"],
  [/\bremada\b/g, "row"],
  [/\bpuxada\b/g, "pulldown"],
  [/\bdesenvolvimento\b/g, "shoulder press"],
  [/\btriceps\b/g, "tricep"],
  [/\bbiceps\b/g, "bicep"],
  [/\bpanturrilha\b/g, "calf"],
  [/\bprancha\b/g, "plank"],
  [/\bflexao\b/g, "pushup"],
  [/\bpeito\b|\bpeitoral\b/g, "chest"],
  [/\bcostas\b/g, "back"],
  [/\bombro\b|\bombros\b/g, "shoulder"],
  [/\bperna\b|\bpernas\b/g, "leg"],
  [/\babdomen\b/g, "crunch"],
  [/\bgluteo\b|\bgluteos\b/g, "glute"],
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function buildSearchTerms(query: string): string[] {
  const norm = normalizeText(query);
  if (!norm) return [];

  let translated = norm;
  for (const [pattern, replacement] of PT_TO_EN_SYNONYMS) {
    translated = translated.replace(pattern, replacement);
  }

  const terms = new Set<string>([norm]);
  if (translated !== norm) {
    terms.add(translated);
  }
  return Array.from(terms);
}

async function loadCatalog(): Promise<FreeExerciseDbItem[]> {
  if (cachedCatalog && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedCatalog;
  }

  let response: Response;
  try {
    response = await fetch(CATALOG_URL, {
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw createAppError(
      "Não foi possível conectar à biblioteca externa de exercícios.",
      502,
      "EXTERNAL_API_ERROR"
    );
  }

  if (!response.ok) {
    throw createAppError(
      `Erro ao consultar biblioteca externa (${response.status}).`,
      502,
      "EXTERNAL_API_ERROR"
    );
  }

  const data = (await response.json()) as FreeExerciseDbItem[];
  cachedCatalog = Array.isArray(data) ? data : [];
  cachedAt = Date.now();
  return cachedCatalog;
}

export async function searchExternalExercises(
  search: string,
  limit = 12
): Promise<ExternalExerciseResult[]> {
  const catalog = await loadCatalog();
  const safeLimit = Math.min(Math.max(1, limit), 30);
  const terms = buildSearchTerms(search);

  const filtered = catalog.filter((item) => {
    if (!item.images || item.images.length === 0) return false;
    if (terms.length === 0) return true;

    const haystack = normalizeText(
      [
        item.name,
        item.equipment ?? "",
        ...(item.primaryMuscles ?? []),
      ].join(" ")
    );

    return terms.some((term) => {
      if (haystack.includes(term)) return true;
      const words = term.split(/\s+/).filter((w) => w.length >= 3);
      return words.length > 0 && words.every((w) => haystack.includes(w));
    });
  });

  return filtered.slice(0, safeLimit).map((item) => ({
    id: item.id,
    nome: item.name,
    equipamento: item.equipment ?? null,
    musculos_principais: item.primaryMuscles ?? [],
    imagens: (item.images ?? []).map((imgPath) => `${IMAGE_BASE_URL}${imgPath}`),
  }));
}

export async function downloadExternalImage(
  url: string
): Promise<{ buffer: Buffer; mime: string }> {
  const trimmed = url.trim();
  if (!trimmed.startsWith(IMAGE_BASE_URL)) {
    throw createAppError(
      "URL de imagem externa não permitida.",
      400,
      "INVALID_EXTERNAL_IMAGE_URL"
    );
  }

  let response: Response;
  try {
    response = await fetch(trimmed, {
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw createAppError(
      "Não foi possível baixar a imagem selecionada da biblioteca externa.",
      502,
      "EXTERNAL_IMAGE_FETCH_ERROR"
    );
  }

  if (!response.ok) {
    throw createAppError(
      `Falha ao baixar imagem externa (${response.status}).`,
      400,
      "EXTERNAL_IMAGE_FETCH_ERROR"
    );
  }

  const rawContentType =
    response.headers.get("content-type")?.split(";")[0]?.trim() || "";
  const mime = rawContentType.startsWith("image/")
    ? rawContentType
    : "image/jpeg";

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw createAppError(
      "A imagem externa retornou vazia.",
      400,
      "EXTERNAL_IMAGE_FETCH_ERROR"
    );
  }
  if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
    throw createAppError(
      "A imagem externa excede o limite de 5 MB.",
      400,
      "FILE_TOO_LARGE"
    );
  }

  return {
    buffer: Buffer.from(arrayBuffer),
    mime,
  };
}
