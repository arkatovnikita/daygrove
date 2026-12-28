export const DEFAULT_NEXT = '/';

function hasControlCharacter(value: string): boolean {
  return [...value].some((character) => character.charCodeAt(0) < 32);
}

export function safeNext(value: string | null): string {
  if (
    value === null ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    hasControlCharacter(value)
  ) {
    return DEFAULT_NEXT;
  }
  return value;
}

export function withNext(path: string, next: string): string {
  if (next === DEFAULT_NEXT) {
    return path;
  }
  return `${path}?${new URLSearchParams({ next })}`;
}
