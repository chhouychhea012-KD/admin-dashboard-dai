"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useProfile } from "@/lib/profile";
export function DemoAuth({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [, save] = useProfile();
  const [error, setError] = useState("");
  const base = path.slice(0, path.lastIndexOf("/") + 1);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Array.from(form.querySelectorAll("input"));
    const passwords = fields.filter((i) => i.type === "password");
    const empty = fields.find((i) => i.type !== "checkbox" && !i.value.trim());
    if (empty) {
      empty.focus();
      return setError("Please complete all fields.");
    }
    if (passwords.length > 1 && passwords[0].value !== passwords[1].value)
      return setError("Passwords must match.");
    const email = fields.find((i) => i.type === "email")?.value;
    if (path.endsWith("confirm-mail")) {
      toast.success("Demo confirmation renewed. Continue to sign in.");
      return;
    }
    if (path.endsWith("register") && email) {
      save((old) => ({ ...old, name: fields[0].value.trim(), email }));
      router.push(base + "confirm-mail");
      return;
    }
    if (path.endsWith("forgot-password")) {
      router.push(base + "reset-password");
      return;
    }
    if (path.endsWith("reset-password")) {
      toast.success("Demo password reset complete");
      router.push(base + "login");
      return;
    }
    if (email) {
      const remember = fields.some((i) => i.type === "checkbox" && i.checked);
      if (remember) save((old) => ({ ...old, email }));
    }
    toast.success("Demo session opened");
    router.push("/dashboard");
  }
  return (
    <form
      key={path}
      onSubmit={submit}
      onChange={() => setError("")}
      className="flex w-full flex-1 flex-col items-center justify-center gap-3 p-4"
    >
      <p className="text-xs text-muted-foreground">
        Local demo · Use sample details only. Passwords are discarded.
      </p>
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
