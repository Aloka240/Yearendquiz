export const LAST_QUIZ_STORAGE_KEY = "friendship_quiz_2026_last_id";
export const CREATED_QUIZZES_STORAGE_KEY = "friendship_quiz_2026_created_quizzes";
const MAX_SAVED_QUIZZES = 20;

export interface SavedQuizSummary {
  id: string;
  creatorName: string;
  createdAt: string;
}

export function getSavedQuizzes(): SavedQuizSummary[] {
  try {
    const raw = window.localStorage.getItem(CREATED_QUIZZES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (item): item is SavedQuizSummary =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as SavedQuizSummary).id === "string" &&
            typeof (item as SavedQuizSummary).creatorName === "string" &&
            typeof (item as SavedQuizSummary).createdAt === "string",
        );
        if (valid.length > 0) return valid;
      }
    }

    // Backwards compatibility with single-quiz storage key.
    const lastId = window.localStorage.getItem(LAST_QUIZ_STORAGE_KEY);
    if (lastId) {
      return [{ id: lastId, creatorName: "My Quiz", createdAt: "" }];
    }
    return [];
  } catch {
    return [];
  }
}

export function getSavedQuizzesRawSnapshot(): string {
  try {
    const list = getSavedQuizzes();
    return JSON.stringify(list);
  } catch {
    return "[]";
  }
}

export function parseSavedQuizzesSnapshot(raw: string): SavedQuizSummary[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedQuizSummary[]) : [];
  } catch {
    return [];
  }
}

export function isSavedCreatorQuiz(quizId: string): boolean {
  try {
    if (window.localStorage.getItem(`creator_${quizId}`) === "1") {
      return true;
    }
    if (window.localStorage.getItem(LAST_QUIZ_STORAGE_KEY) === quizId) {
      return true;
    }
    return getSavedQuizzes().some((q) => q.id === quizId);
  } catch {
    return false;
  }
}

export function markCreatedQuiz(quizId: string, creatorName: string): void {
  try {
    window.localStorage.setItem(LAST_QUIZ_STORAGE_KEY, quizId);
    window.localStorage.setItem(`creator_${quizId}`, "1");

    const existing = getSavedQuizzes().filter((q) => q.id !== quizId);
    const updated: SavedQuizSummary[] = [
      {
        id: quizId,
        creatorName: creatorName.trim() || "My Quiz",
        createdAt: new Date().toISOString(),
      },
      ...existing,
    ].slice(0, MAX_SAVED_QUIZZES);

    window.localStorage.setItem(
      CREATED_QUIZZES_STORAGE_KEY,
      JSON.stringify(updated),
    );
  } catch {
    // Ignore storage errors in restricted webviews.
  }
}

export function buildQuizShareUrl(quizId: string): string {
  return `${window.location.origin}/q/${quizId}`;
}

export function buildWhatsAppHref(shareUrl: string, creatorName?: string): string {
  const intro = creatorName
    ? `I made a 2026 friendship quiz for ${creatorName}! Think you actually know them? Take it & see where you land:`
    : `I made a friendship quiz for 2026! Think you actually know me? Take it & see where you land:`;
  return `https://wa.me/?text=${encodeURIComponent(`${intro}\n\n${shareUrl}`)}`;
}

export async function shareToInstagram(
  shareUrl: string,
  creatorName?: string,
): Promise<"shared" | "copied" | "cancelled"> {
  const text = creatorName
    ? `How well do you know ${creatorName}? Take the 2026 quiz:`
    : "How well do you know me? Take my 2026 friendship quiz:";

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "Day Ones '26",
        text,
        url: shareUrl,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to copy + open Instagram.
    }
  }

  const didCopy = await copyTextToClipboard(shareUrl);
  window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
  return didCopy ? "copied" : "cancelled";
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }
}
