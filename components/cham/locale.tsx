"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { translate, type Locale } from "@/lib/cham/i18n";
import { api, send, redirectExpiredSession, type Session } from "@/lib/cham/api";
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
  useEffect(() => {
    if (!session?.expiresAt) return;
    const expires = session.expiresAt;
    let warned = false;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      const remaining = expires - Date.now();
      if (remaining <= 0) {
        redirectExpiredSession();
        return;
      }
      if (remaining <= 300000 && !warned) {
        warned = true;
        toast.warning(translate(initial, "Your session expires soon. Save your work."));
      }
      timer = setTimeout(
        check,
        Math.min(remaining, remaining > 300000 ? remaining - 300000 : remaining),
      );
    }
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session?.expiresAt, initial]);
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
export function LanguageSwitch({ variant = "compact" }: { variant?: "compact" | "segmented" }) {
  const { locale, setLocale, t } = useLocale();
  if (variant === "segmented") {
    return (
      <div role="group" aria-label={t("Language")} className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">{t("Language")}</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["km", "ភាសាខ្មែរ", "/brand/kh.png"],
              ["en", "English", "/brand/eng.png"],
            ] as const
          ).map(([value, name, flag]) => (
            <button
              key={value}
              type="button"
              lang={value}
              aria-label={name}
              aria-pressed={locale === value}
              onClick={() => void setLocale(value)}
              className={
                "flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary " +
                (locale === value
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:bg-muted")
              }
            >
              <Image
                src={flag}
                alt=""
                width={22}
                height={22}
                className="size-5 rounded-full object-cover"
              />
              {name}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const nextLocale = locale === "km" ? "en" : "km";
  const languageName = nextLocale === "en" ? "English" : "ខ្មែរ";
  return (
    <button
      type="button"
      className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      onClick={() => setLocale(nextLocale)}
      aria-label={`${t("Switch language")}: ${languageName}`}
      title={languageName}
    >
      <Image
        src={nextLocale === "en" ? "/brand/eng.png" : "/brand/kh.png"}
        alt=""
        width={28}
        height={28}
        className="size-7 rounded-full object-cover"
      />
    </button>
  );
}
