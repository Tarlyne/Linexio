import { db } from './db';
import { encrypt, decrypt } from './crypto';
import { securityStore } from './securityStore';
import { AI_API_KEY_KEY } from './keys';

interface StoredAiKey {
    iv: string;
    encryptedData: string;
}

interface AiKeyState {
    apiKey: string | null;
}

let state: AiKeyState = { apiKey: null };
const listeners = new Set<() => void>();

const setState = (apiKey: string | null) => {
    state = { apiKey };
    listeners.forEach(l => l());
};

// Lädt den gespeicherten Key und entschlüsselt ihn mit dem Master-Key der entsperrten App.
// Ist er nicht entschlüsselbar (z.B. nach Passwortwechsel), gilt er als nicht hinterlegt.
const load = async (): Promise<void> => {
    try {
        const masterKey = securityStore.getMasterKey();
        const stored = await db.get<StoredAiKey>(AI_API_KEY_KEY);
        if (!masterKey || !stored?.iv || !stored?.encryptedData) {
            setState(null);
            return;
        }
        const decrypted = await decrypt(stored.encryptedData, stored.iv, masterKey);
        setState(decrypted && decrypted.trim() ? decrypted : null);
    } catch (e) {
        console.error('Der KI-Schlüssel konnte nicht geladen werden.', e);
        setState(null);
    }
};

const save = async (apiKey: string): Promise<void> => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
        throw new Error('Bitte geben Sie einen API-Schlüssel ein.');
    }
    const masterKey = securityStore.getMasterKey();
    if (!masterKey) {
        throw new Error('Die App ist gesperrt. Bitte melden Sie sich erneut an.');
    }
    const { iv, encryptedData } = await encrypt(trimmed, masterKey);
    await db.set<StoredAiKey | null>(AI_API_KEY_KEY, { iv, encryptedData });
    setState(trimmed);
};

const remove = async (): Promise<void> => {
    await db.set<StoredAiKey | null>(AI_API_KEY_KEY, null);
    setState(null);
};

// Entfernt den Klartext-Key nur aus dem Arbeitsspeicher (z.B. beim Sperren der App).
const clearMemory = () => {
    if (state.apiKey !== null) setState(null);
};

export const aiKeyStore = {
    subscribe: (listener: () => void): (() => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    getState: (): AiKeyState => state,
    actions: { load, save, remove, clearMemory },
};
