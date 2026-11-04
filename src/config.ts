// Set a Gemini API key locally; never commit a real key.
export const GEMINI_API_KEY = '';
export const GEMINI_MODEL = 'gemini-2.5-flash'; // check ai.google.dev/gemini-api/docs/models for the current free model
export const SHOP_NAME = 'Selvam Stores';
export const DEFAULT_CREDIT_DAYS = 7;
export let OVERDUE_DAYS = DEFAULT_CREDIT_DAYS;

export function setOverdueDays(days: number) {
  if (Number.isInteger(days) && days > 0) OVERDUE_DAYS = days;
}
