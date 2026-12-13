export function paypalHost(mode: string): string;
export function paypalToken(mode: string, id?: string, secret?: string, request?: typeof fetch): Promise<string>;
