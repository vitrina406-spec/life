import { dictionaries, detectLang, translate, translateList, LOCALES, type Lang, type TKey } from '@life/i18n';
import { create } from 'zustand';
import { tg } from './telegram';

const initial: Lang = detectLang(tg?.initDataUnsafe.user?.language_code ?? navigator.language);
export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>((set) => ({ lang: initial, setLang: (lang) => { document.documentElement.lang = lang; set({ lang }); } }));

export function useT() {
  const lang = useLang((s) => s.lang);
  return {
    lang, locale: LOCALES[lang],
    t: (key: TKey) => translate(lang, key),
    list: (key: string) => translateList(lang, key),
    dict: dictionaries[lang],
  };
}
export type { TKey, Lang };
