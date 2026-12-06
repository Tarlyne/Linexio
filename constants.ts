// Global constants.
// Import these in other files using: import { ... } from './constants';
import { ThinkingLevel } from '@google/genai';

export const APP_VERSION = '0.9.81-alpha';
// 2.5-Modelle sind für neue API-Keys bei Google nicht mehr freigeschaltet.
export const GEMINI_MODEL = 'gemini-3.8-flash';
// Ausweichmodell, falls das Hauptmodell überlastet ist (HTTP 503).
export const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
// Gemini 3 denkt standardmäßig lange nach; für kurze Texte reicht eine niedrige Stufe (deutlich schneller).
export const GEMINI_THINKING_CONFIG = { thinkingLevel: ThinkingLevel.LOW };