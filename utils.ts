// STAND-IN for a file outside this part: use it, do not edit it.
export const plainText = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
export const objList = <T = any>(v: unknown): T[] => (Array.isArray(v) ? (v.filter((x: any) => x !== null && typeof x === 'object' && !Array.isArray(x)) as T[]) : []);
export const numOf = (v: unknown): number => Number(v) || 0;
