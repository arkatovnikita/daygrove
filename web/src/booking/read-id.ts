const POSITIVE_WHOLE_NUMBER = /^[1-9]\d{0,9}$/;

export function readId(value: string | null): number | null {
  if (value === null || !POSITIVE_WHOLE_NUMBER.test(value)) {
    return null;
  }
  return Number(value);
}
