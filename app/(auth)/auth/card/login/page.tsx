import type { Metadata } from "next";
import { LoginView } from "./view";
export const metadata: Metadata = { title: "Sign in" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string | string[] }>;
}) {
  const params = await searchParams;
  return <LoginView expired={params.expired === "1"} />;
}
