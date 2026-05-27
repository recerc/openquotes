import { translations, type Locale, type Translations } from "./translations"

export const defaultLocale: Locale = "en"
export const supportedLocales: Locale[] = ["en", "es"]

export function getTranslations(locale: Locale = defaultLocale): Translations {
  return translations[locale] ?? translations[defaultLocale]
}

export function getLocaleFromUrl(url: URL): Locale {
  const [, maybeLang] = url.pathname.split("/")
  if (supportedLocales.includes(maybeLang as Locale)) {
    return maybeLang as Locale
  }
  return defaultLocale
}
