import { describe, it, expect, vi, beforeEach } from 'vitest';

const storage = new Map<string, unknown>();
vi.mock('./db', () => ({
    db: {
        get: vi.fn(async (key: string) => (storage.has(key) ? storage.get(key) : null)),
        set: vi.fn(async (key: string, value: unknown) => { storage.set(key, value); return value; }),
    },
}));

let masterKey: CryptoKey | null = null;
vi.mock('./securityStore', () => ({
    securityStore: { getMasterKey: () => masterKey },
}));

import { aiKeyStore } from './aiKeyStore';
import { AI_API_KEY_KEY, DB_KEYS } from './keys';
import { deriveKey, generateSalt } from './crypto';

describe('aiKeyStore', () => {
    beforeEach(async () => {
        storage.clear();
        masterKey = await deriveKey('test-passwort', generateSalt());
        aiKeyStore.actions.clearMemory();
    });

    it('speichert den Key nur verschlüsselt und lädt ihn wieder', async () => {
        await aiKeyStore.actions.save('  geheimer-key  ');

        const stored = storage.get(AI_API_KEY_KEY) as { iv: string; encryptedData: string };
        expect(JSON.stringify(stored)).not.toContain('geheimer-key');
        expect(aiKeyStore.getState().apiKey).toBe('geheimer-key');

        aiKeyStore.actions.clearMemory();
        expect(aiKeyStore.getState().apiKey).toBeNull();

        await aiKeyStore.actions.load();
        expect(aiKeyStore.getState().apiKey).toBe('geheimer-key');
    });

    it('behandelt einen nicht entschlüsselbaren Key (anderer Master-Key) als nicht hinterlegt', async () => {
        await aiKeyStore.actions.save('geheimer-key');
        masterKey = await deriveKey('anderes-passwort', generateSalt());

        await aiKeyStore.actions.load();
        expect(aiKeyStore.getState().apiKey).toBeNull();
    });

    it('entfernt den Key', async () => {
        await aiKeyStore.actions.save('geheimer-key');
        await aiKeyStore.actions.remove();

        expect(aiKeyStore.getState().apiKey).toBeNull();
        await aiKeyStore.actions.load();
        expect(aiKeyStore.getState().apiKey).toBeNull();
    });

    it('lehnt leere Eingaben und gesperrte App ab', async () => {
        await expect(aiKeyStore.actions.save('   ')).rejects.toThrow();
        masterKey = null;
        await expect(aiKeyStore.actions.save('key')).rejects.toThrow();
    });

    it('ist nicht Teil der Backup-Schlüssel', () => {
        expect(DB_KEYS).not.toContain(AI_API_KEY_KEY);
    });
});
