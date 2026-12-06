import type { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import { GEMINI_MODEL, GEMINI_FALLBACK_MODEL } from '../constants';

// Wie lange eine einzelne Anfrage maximal dauern darf, bevor das nächste Modell probiert wird.
const REQUEST_TIMEOUT_MS = 20000;

const errorText = (error: unknown): string => {
    const e = error as { message?: string; status?: number; name?: string } | undefined;
    return `${e?.status ?? ''} ${e?.name ?? ''} ${e?.message ?? String(error)}`.toLowerCase();
};

export const isOverloadedError = (error: unknown): boolean => {
    const t = errorText(error);
    return t.includes('503') || t.includes('unavailable') || t.includes('overloaded') || t.includes('high demand');
};

export const isTimeoutError = (error: unknown): boolean => {
    const t = errorText(error);
    return t.includes('abort') || t.includes('timeout') || t.includes('timed out') || t.includes('504') || t.includes('deadline');
};

export const isRateLimitError = (error: unknown): boolean => {
    const t = errorText(error);
    return t.includes('429') || t.includes('resource_exhausted') || t.includes('quota') || t.includes('rate limit');
};

export const isAuthError = (error: unknown): boolean => {
    const t = errorText(error);
    return t.includes('api key') || t.includes('api_key') || t.includes('permission_denied') || t.includes('unauthenticated')
        || t.includes('401') || t.includes('403');
};

// Bei diesen Fehlern lohnt sich ein anderes Modell bzw. ein späterer neuer Versuch.
export const isCapacityError = (error: unknown): boolean =>
    isOverloadedError(error) || isTimeoutError(error) || isRateLimitError(error);

export const describeAiError = (error: unknown, fallbackMessage: string): string => {
    const t = errorText(error);
    if (isOverloadedError(error) || isTimeoutError(error)) {
        return "Die KI-Server von Google sind gerade überlastet oder antworten zu langsam. Das ist meist nur kurzzeitig – bitte versuchen Sie es in ein paar Minuten erneut.";
    }
    if (isRateLimitError(error)) {
        return "Das Nutzungslimit Ihres API-Schlüssels ist erreicht. Bitte warten Sie einen Moment oder prüfen Sie Ihr Kontingent bei Google AI Studio.";
    }
    if (isAuthError(error)) {
        return "Ihr API-Schlüssel wurde von Google abgelehnt. Bitte prüfen Sie ihn in den Einstellungen unter „Künstliche Intelligenz“.";
    }
    if (t.includes('safety') || t.includes('blocked')) {
        return "Der generierte Text wurde blockiert. Bitte versuchen Sie es erneut oder formulieren Sie Ihre Anfrage leicht um.";
    }
    if (t.includes('failed to fetch') || t.includes('networkerror') || t.includes('network error')) {
        return "Die Anfrage konnte nicht gesendet werden. Bitte prüfen Sie Ihre Internetverbindung.";
    }
    return fallbackMessage;
};

interface GenerateOptions {
    // Reihenfolge der Modelle; das erste ist die erste Wahl.
    models?: string[];
    // Wird aufgerufen, wenn auf das nächste Modell gewechselt wird.
    onStatus?: (message: string) => void;
}

// Probiert nacheinander mehrere Modelle, falls eines überlastet ist oder zu langsam antwortet.
export const generateWithFallback = async (
    ai: GoogleGenAI,
    params: Omit<GenerateContentParameters, 'model'>,
    options: GenerateOptions = {}
): Promise<GenerateContentResponse> => {
    const models = options.models ?? [GEMINI_MODEL, GEMINI_FALLBACK_MODEL];
    let lastError: unknown;

    for (let i = 0; i < models.length; i++) {
        try {
            return await ai.models.generateContent({
                ...params,
                model: models[i],
                config: { ...params.config, httpOptions: { timeout: REQUEST_TIMEOUT_MS } },
            });
        } catch (error) {
            lastError = error;
            if (!isCapacityError(error) || i === models.length - 1) throw error;
            console.warn(`${models[i]} nicht verfügbar, weiche auf ${models[i + 1]} aus.`, error);
            options.onStatus?.('(Google ist ausgelastet – wechsle auf ein anderes KI-Modell…)');
        }
    }
    throw lastError;
};
