"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { translate, type Locale } from "@/lib/cham/i18n";
import { api, send, type Session } from "@/lib/cham/api";
import { toast } from "sonner";
type Value = {
  locale: Locale;
  setLocale: (v: Locale, persist?: boolean) => void;
  t: (key: string) => string;
  session: Session | null;
};
const Context = createContext<Value>({
  locale: "km",
  setLocale: () => {},
  t: (k) => translate("km", k),
  session: null,
});
export function LocaleProvider({
  initial,
  session = null,
  children,
}: {
  initial: Locale;
  session?: Session | null;
  children: ReactNode;
}) {
  const [locale, set] = useState(initial);
  async function setLocale(v: Locale, persist = true) {
    if (session && persist) {
      try {
        const p = await api<{ name: string; currency: string; version: number }>("/profile");
        await send(
          "/profile",
          { name: p.name, currency: p.currency, version: p.version, locale: v },
          "PATCH",
        );
      } catch {
        toast.error(translate(locale, "Request failed"));
        return;
      }
    }
    set(v);
    document.cookie = "cnd-locale=" + v + "; Path=/; SameSite=Lax; Max-Age=31536000";
    document.documentElement.lang = v;
  }
  return (
    <Context.Provider value={{ locale, setLocale, t: (k) => translate(locale, k), session }}>
      {children}
    </Context.Provider>
  );
}
export const useLocale = () => useContext(Context);
export function LanguageSwitch() {
  const { locale, setLocale, t } = useLocale();
  return (
    <button
      className="rounded-lg border border-border px-3 py-2 text-sm"
      onClick={() => setLocale(locale === "km" ? "en" : "km")}
      aria-label={t("Switch language")}
    >
      {locale === "km" ? "EN" : "ខ្មែរ"}
    </button>
  );
}
