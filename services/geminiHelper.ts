import type { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import { GEMINI_MODEL, GEMINI_FALLBACK_MODEL } from '../constants';

const errorText = (error: unknown): string => {
    const e = error as { message?: string; status?: number } | undefined;
    return `${e?.status ?? ''} ${e?.message ?? String(error)}`.toLowerCase();
};

export const isOverloadedError = (error: unknown): boolean => {
    const t = errorText(error);
    return t.includes('503') || t.includes('unavailable') || t.includes('overloaded') || t.includes('high demand');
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

// Nur vorübergehende Probleme lohnen eine Wiederholung.
export const isRetryableError = (error: unknown): boolean => isOverloadedError(error) || isRateLimitError(error);

export const describeAiError = (error: unknown, fallbackMessage: string): string => {
    const t = errorText(error);
    if (isOverloadedError(error)) {
        return "Die KI-Server von Google sind gerade überlastet. Das ist meist nur kurzzeitig – bitte versuchen Sie es in ein paar Minuten erneut.";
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

// Weicht bei Überlastung des Hauptmodells auf ein zweites Modell aus.
export const generateWithFallback = async (
    ai: GoogleGenAI,
    params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> => {
    try {
        return await ai.models.generateContent({ ...params, model: GEMINI_MODEL });
    } catch (error) {
        if (!isOverloadedError(error)) throw error;
        console.warn(`${GEMINI_MODEL} überlastet, weiche auf ${GEMINI_FALLBACK_MODEL} aus.`);
        return await ai.models.generateContent({ ...params, model: GEMINI_FALLBACK_MODEL });
    }
};
