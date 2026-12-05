import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from 'react';
import de from './de';
import en from './en';
import es from './es';
import fr from './fr';
import it from './it';
import ko from './ko';
import pt from './pt';
import zh from './zh';

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'ko', name: '한국어' },
  { code: 'zh', name: '中文' },
  { code: 'pt', name: 'Português' },
] as const;

export type LangCode = (typeof LANGUAGES)[number]['code'];
export type TKey = keyof typeof en;

const dictionaries: Record<LangCode, Partial<typeof en>> = {
  en,
  es,
  fr,
  de,
  it,
  ko,
  zh,
  pt,
};
const LANG_KEY = 'santiago.language';
const WELCOMED_KEY = 'santiago.welcomed';

type Ctx = {
  lang: LangCode;
  setLang: (code: LangCode) => void;
  t: (key: TKey) => string;
  ready: boolean;
  welcomed: boolean;
  markWelcomed: () => void;
  resetWelcomed: () => void;
};

const LanguageContext = createContext<Ctx | null>(null);

function deviceLanguage(): LangCode {
  const code = getLocales()[0]?.languageCode;
  return LANGUAGES.some((l) => l.code === code) ? (code as LangCode) : 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>('en');
  const [welcomed, setWelcomed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(LANG_KEY);
        const seen = await AsyncStorage.getItem(WELCOMED_KEY);
        if (saved && LANGUAGES.some((l) => l.code === saved)) {
          setLangState(saved as LangCode);
        } else {
          setLangState(deviceLanguage());
        }
        setWelcomed(seen === 'yes');
      } catch {
        setLangState(deviceLanguage());
      }
      setReady(true);
    })();
  }, []);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    AsyncStorage.setItem(LANG_KEY, code).catch(() => {});
  }, []);

  const markWelcomed = useCallback(() => {
    setWelcomed(true);
    AsyncStorage.setItem(WELCOMED_KEY, 'yes').catch(() => {});
  }, []);

  const resetWelcomed = useCallback(() => {
    setWelcomed(false);
    AsyncStorage.removeItem(WELCOMED_KEY).catch(() => {});
  }, []);

  const t = useCallback(
    (key: TKey) => dictionaries[lang][key] ?? en[key],
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, t, ready, welcomed, markWelcomed, resetWelcomed }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}