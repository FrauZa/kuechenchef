/** Kurze, eindeutige ID (crypto.randomUUID gibt es nicht überall, z. B. nicht über http im WLAN). */
export function neueId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
