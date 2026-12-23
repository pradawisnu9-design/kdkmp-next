export type LinkKind = "google_forms" | "google_sheets" | "google_drive" | "google_docs" | "website";

export type ClassifiedUrl = {
  url: string;
  type: LinkKind;
};

export type DateCandidate = {
  value: string;
  normalized_date: string | null;
  is_deadline: boolean;
};

export type ParsedMessage = {
  title_candidate: string;
  summary: string;
  urls: string[];
  classified_urls: ClassifiedUrl[];
  google_forms_sheets: string[];
  date_candidates: string[];
  deadline_candidates: DateCandidate[];
  confidence_score: number;
  requires_human_review: true;
};

const MONTHS: Record<string, number> = {
  januari: 1,
  februari: 2,
  maret: 3,
  april: 4,
  mei: 5,
  juni: 6,
  juli: 7,
  agustus: 8,
  september: 9,
  oktober: 10,
  november: 11,
  desember: 12,
};

const DATE_PATTERN =
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{1,2}\s+(?:Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)(?:\s+\d{4})?\b|\bbesok\b/giu;
const URL_PATTERN = /https?:\/\/[^\s<>()\[\]{}"'`]+/giu;
const DEADLINE_CUE_PATTERN = /\b(?:paling\s+lambat|sebelum|deadline|tenggat|batas\s+waktu|dikumpulkan\s+pada|dikumpulkan\s+sebelum)\b/i;
const TRAILING_URL_PUNCTUATION = /[.,;!?]+$/u;

function stripTrailingUrlPunctuation(value: string): string {
  return value.replace(TRAILING_URL_PUNCTUATION, "");
}

export function classifyUrl(value: string): LinkKind {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const path = url.pathname.toLowerCase();

    if (host === "forms.gle" || host === "forms.google.com" || (host === "docs.google.com" && path.startsWith("/forms/"))) {
      return "google_forms";
    }
    if (host === "sheets.google.com" || (host === "docs.google.com" && path.startsWith("/spreadsheets/"))) {
      return "google_sheets";
    }
    if (host === "drive.google.com" || (host === "docs.google.com" && path.startsWith("/drive/"))) {
      return "google_drive";
    }
    if (host === "docs.google.com" && (path.startsWith("/document/") || path.startsWith("/docs/"))) {
      return "google_docs";
    }

    return "website";
  } catch {
    return "website";
  }
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

function normalizedDate(value: string, referenceDate: Date): string | null {
  const numeric = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/u);
  if (numeric) {
    const year = Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]);
    return isoDate(year, Number(numeric[2]), Number(numeric[1]));
  }

  const named = value.match(/^(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/iu);
  if (named) {
    const month = MONTHS[named[2].toLocaleLowerCase("id-ID")];
    if (!month) return null;

    const referenceYear = referenceDate.getUTCFullYear();
    const year = named[3] ? Number(named[3]) : referenceYear;
    return isoDate(year, month, Number(named[1]));
  }

  if (value.toLocaleLowerCase("id-ID") === "besok") {
    const tomorrow = new Date(Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate() + 1,
    ));
    return isoDate(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate());
  }

  return null;
}

function cleanText(value: string): string {
  return value
    .replace(URL_PATTERN, " ")
    .replace(DATE_PATTERN, " ")
    .replace(/\s+/gu, " ")
    .replace(/^[\s:;,.!?-]+|[\s:;,.!?-]+$/gu, "")
    .trim();
}

export function parseMessage(message: string, referenceDate = new Date()): ParsedMessage {
  const urls = Array.from(message.matchAll(URL_PATTERN), (match) => stripTrailingUrlPunctuation(match[0]));
  const uniqueUrls = Array.from(new Set(urls));
  const classifiedUrls = uniqueUrls.map((url) => ({ url, type: classifyUrl(url) }));
  const dateCandidates = Array.from(new Set(Array.from(message.matchAll(DATE_PATTERN), (match) => match[0])));
  const hasDeadlineCue = DEADLINE_CUE_PATTERN.test(message);
  const deadlineCandidates = dateCandidates.map((value) => ({
    value,
    normalized_date: normalizedDate(value, referenceDate),
    is_deadline: hasDeadlineCue || value.toLocaleLowerCase("id-ID") === "besok",
  }));
  const lines = message
    .split(/\r?\n/u)
    .map(cleanText)
    .filter((line) => line.length > 0);
  const titleCandidate = lines.find((line) => line.length >= 5) ?? "Tugas dari pesan WhatsApp";
  const summary = lines.join(" ").slice(0, 500);
  const informationSignals = Number(uniqueUrls.length > 0) + Number(dateCandidates.length > 0) + Number(lines.length > 0);
  const confidenceScore = Math.min(0.9, 0.35 + informationSignals * 0.18);

  return {
    title_candidate: titleCandidate.slice(0, 120),
    summary: summary || "Pesan WhatsApp memerlukan peninjauan manual.",
    urls: uniqueUrls,
    classified_urls: classifiedUrls,
    google_forms_sheets: classifiedUrls
      .filter(({ type }) => type === "google_forms" || type === "google_sheets")
      .map(({ url }) => url),
    date_candidates: dateCandidates,
    deadline_candidates: deadlineCandidates,
    confidence_score: confidenceScore,
    requires_human_review: true,
  };
}
