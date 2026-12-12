import type { FirebaseOptions } from 'firebase/app';

/**
 * Konfiguracja projektu Firebase (konta i zapis postępów). Te wartości są z założenia publiczne
 * w aplikacjach webowych: dane chronią reguły w `firestore.rules`, nie tajność klucza.
 * `null` = konta wyłączone, postęp tylko na urządzeniu. Analityka (measurementId) celowo pominięta.
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyBZVzXdLjmkwe-vc1NHUfz9F57ahj42WPw',
  authDomain: 'maturalnegierki.firebaseapp.com',
  projectId: 'maturalnegierki',
  storageBucket: 'maturalnegierki.firebasestorage.app',
  messagingSenderId: '744605038887',
  appId: '1:744605038887:web:476a1d1e22e101833ed102',
};
