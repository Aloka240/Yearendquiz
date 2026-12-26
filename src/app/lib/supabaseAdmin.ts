import { createClient } from "@supabase/supabase-js";

const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY?.trim() ?? "";

function normalizeSupabaseUrl(raw: string): {
  origin: string;
  hadExtraPath: boolean;
} {
  try {
    const parsed = new URL(raw);
    const hadExtraPath = parsed.pathname !== "/" && parsed.pathname !== "";
    return { origin: parsed.origin, hadExtraPath };
  } catch {
    return { origin: "", hadExtraPath: false };
  }
}

const { origin: normalizedUrl, hadExtraPath } =
  normalizeSupabaseUrl(rawSupabaseUrl);

if (hadExtraPath) {
  console.warn(
    "NEXT_PUBLIC_SUPABASE_URL should be just the project origin (without /rest/v1/ or trailing path). Auto-normalizing to origin.",
  );
}

export function getSupabaseConfigError(): string | null {
  if (!rawSupabaseUrl) {
    return "NEXT_PUBLIC_SUPABASE_URL is missing in .env.local.";
  }

  let parsed: URL;
  try {
    parsed = new URL(rawSupabaseUrl);
  } catch {
    return "NEXT_PUBLIC_SUPABASE_URL in .env.local is not a valid URL.";
  }

  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== "https:" ||
    host.includes("your-") ||
    host.includes("your_") ||
    host.includes("example") ||
    rawSupabaseUrl.toLowerCase().includes("https://your")
  ) {
    return "NEXT_PUBLIC_SUPABASE_URL in .env.local is still a placeholder. Replace it with your real Supabase Project URL and restart the dev server.";
  }

  if (!supabaseSecretKey) {
    return "SUPABASE_SECRET_KEY is missing in .env.local.";
  }

  return null;
}

export const supabaseAdmin = createClient(
  normalizedUrl || "https://invalid.supabase.co",
  supabaseSecretKey || "missing-key",
);
