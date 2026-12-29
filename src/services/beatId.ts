export function createBeatId(): string {
	return globalThis.crypto.randomUUID();
}
