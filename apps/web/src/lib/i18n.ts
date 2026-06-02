import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import fr from '@/locales/fr.json'
import en from '@/locales/en.json'

const LANGUAGE_KEY = 'rsstube_language'
const SUPPORTED_LANGUAGES = ['fr', 'en'] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

function getSavedLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    return SUPPORTED_LANGUAGES.includes(saved as SupportedLanguage)
      ? (saved as SupportedLanguage)
      : 'fr'
  } catch {
    return 'fr'
  }
}

export function saveLanguage(lang: SupportedLanguage) {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang)
  } catch {
    // storage unavailable, ignore
  }
}

i18n.use(initReactI18next).init({
  lng: getSavedLanguage(),
  fallbackLng: 'fr',
  resources: {
    fr: { translation: fr },
    en: { translation: en },
  },
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
