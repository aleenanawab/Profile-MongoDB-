
/**
 * Class name merger utility
 */
export function cn(...inputs: (string | undefined | null | false)[]): string {
  return inputs.filter(Boolean).join(' ');
}

/**
 * Validate and sanitize returnUrl to prevent open redirects.
 * Only accepts same-origin relative paths starting with a single '/'
 * Rejects '//', backslashes '\', protocols, javascript:, data:, and encoded variants.
 */
export function sanitizeReturnUrl(url: string | null | undefined, defaultUrl: string | null = '/'): string | null {
  if (!url || typeof url !== 'string') return defaultUrl;
  const trimmed = url.trim();
  if (!trimmed) return defaultUrl;

  // Must start with exactly one '/' and not followed by another '/' or '\'
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
    return defaultUrl;
  }

  // Reject URL-encoded characters that decode to slashes or backslashes at start or in protocol
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('/%2f') || lower.startsWith('/%5c') || lower.includes('%5c')) {
    return defaultUrl;
  }

  // Reject explicit schemes or pseudo-schemes
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || /javascript:/i.test(trimmed) || /data:/i.test(trimmed) || /vbscript:/i.test(trimmed)) {
    return defaultUrl;
  }

  // Reject authentication/auth loops
  if (trimmed.startsWith('/login') || trimmed.startsWith('/register') || trimmed.startsWith('/api/auth')) {
    return defaultUrl;
  }

  // Verify URL parsing relative to dummy origin produces strictly same-origin relative path
  try {
    const dummyOrigin = 'https://avtive.internal';
    const parsed = new URL(trimmed, dummyOrigin);
    if (parsed.origin !== dummyOrigin) {
      return defaultUrl;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return defaultUrl;
  }
}

/**
 * For an existing user with a profile, resolves a returnUrl so that
 * any URL ending in /edit, matching an edit path, or containing an edit flag resolves
 * to the view URL of their profile.
 * Non-edit same-origin relative returnUrls (e.g. /dashboard) are preserved.
 */
export function resolveReturnUrlForExistingUser(
  returnUrl: string | null | undefined,
  userProfileUrl: string
): string {
  if (!returnUrl) return userProfileUrl;
  const sanitized = sanitizeReturnUrl(returnUrl, null);
  if (!sanitized) return userProfileUrl;

  try {
    const dummyOrigin = 'https://avtive.internal';
    const parsed = new URL(sanitized, dummyOrigin);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    const hasEditFlag =
      parsed.searchParams.has('edit') ||
      parsed.searchParams.get('edit') === 'true' ||
      parsed.searchParams.get('edit') === '1';

    // Reject auth/onboarding loops
    if (
      pathname.startsWith('/login') ||
      pathname.startsWith('/register') ||
      pathname.startsWith('/onboarding') ||
      pathname.startsWith('/api/auth')
    ) {
      return userProfileUrl;
    }

    // Direct /profile, /my-profile, or undefined identifier paths to user's saved profile
    if (
      pathname === '' ||
      pathname === '/profile' ||
      pathname === '/my-profile' ||
      pathname === '/profile/undefined' ||
      pathname === '/profile/null'
    ) {
      return userProfileUrl;
    }

    // If pathname is an edit route, ends with /edit, or contains an edit flag
    if (
      pathname === '/edit-profile' ||
      pathname === '/profile/edit' ||
      pathname.endsWith('/edit') ||
      hasEditFlag
    ) {
      // If it targets a specific profile like /profile/:identifier/edit or /profile/:identifier?edit=true
      const profileMatch = pathname.match(/^\/profile\/([^/]+)(\/edit)?$/);
      if (profileMatch && profileMatch[1] && profileMatch[1] !== 'edit') {
        const identifier = profileMatch[1];
        parsed.searchParams.delete('edit');
        const remainingSearch = parsed.searchParams.toString();
        const searchSuffix = remainingSearch ? `?${remainingSearch}` : '';
        return `/profile/${identifier}${searchSuffix}${parsed.hash}`;
      }
      return userProfileUrl;
    }

    return sanitized;
  } catch {
    return userProfileUrl;
  }
}

/**
 * Safely parse a Fetch Response body as JSON without throwing SyntaxError
 * when a server or proxy returns an HTML or plain-text error page.
 */
export async function safeParseJsonResponse<T = Record<string, any>>(
  res: { text: () => Promise<string>; headers?: { get: (name: string) => string | null } }
): Promise<{ data: T | null; isJson: boolean; rawText: string }> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return { data: null, isJson: false, rawText: '' };
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return { data: null, isJson: false, rawText };
  }

  const contentType = res.headers?.get?.('content-type')?.toLowerCase() ?? '';
  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('+json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (!looksLikeJson) {
    return { data: null, isJson: false, rawText };
  }

  try {
    const parsed = JSON.parse(trimmed) as T;
    return { data: parsed, isJson: true, rawText };
  } catch {
    return { data: null, isJson: false, rawText };
  }
}

/**
 * Build a user-facing error message from an API response, handling HTML/non-JSON
 * 404/5xx error pages gracefully without misleading "Network error" copy.
 */
export function resolveApiErrorMessage(
  res: { status: number },
  data: { error?: unknown } | null | undefined,
  fallback: string,
  overrides?: Partial<Record<number, string>>
): string {
  if (data && typeof data.error === 'string' && data.error.trim()) {
    return data.error;
  }
  const override = overrides?.[res.status];
  if (override) {
    return override;
  }
  if (res.status === 404) {
    return 'Requested service endpoint was not found (404). Please refresh the page or restart the server.';
  }
  if (res.status >= 500) {
    return 'A server error occurred. Please try again in a few moments.';
  }
  return fallback;
}

