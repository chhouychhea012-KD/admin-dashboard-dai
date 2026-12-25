import type { Metadata } from "next";
import { ChangeView } from "./view";
export const metadata: Metadata = { title: "Change password" };
export default function Page() {
  return <ChangeView />;
}
