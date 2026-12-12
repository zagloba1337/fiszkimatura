import type { FirebaseOptions } from 'firebase/app';

/**
 * Konfiguracja projektu Firebase (konta i zapis postępów). Te wartości są z założenia publiczne
 * w aplikacjach webowych — dane chronią reguły w `firestore.rules`, nie tajność klucza.
 * `null` = konta wyłączone, postęp tylko na urządzeniu.
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = null;
