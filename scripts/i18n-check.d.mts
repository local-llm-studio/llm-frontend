export function flatten(obj: object, prefix?: string, out?: Record<string, string>): Record<string, string>;
export function placeholders(text: string): string[];
export function check(en: object, other: object, lang: string): string[];
export function runCheck(root?: string): { errors: string[]; warnings: string[]; summaries: string[]; keyCount: number };
