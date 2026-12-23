const KEY = "tenderpaws-last-business";

/** The business this browser tab showed last, so a plain address reopens it. */
export function readLastSection(uid: string): string | null {
  try {
    const [owner, type] = (window.sessionStorage.getItem(KEY) ?? "").split("|");
    return owner === uid && type ? type : null;
  } catch {
    return null;
  }
}

export function rememberSection(uid: string, type: string): void {
  try {
    window.sessionStorage.setItem(KEY, uid + "|" + type);
  } catch {
    // Storage can be blocked. The main business opens instead.
  }
}
