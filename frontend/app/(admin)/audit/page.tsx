import type { Metadata } from "next";
import { Workspace } from "@/components/cham/workspace";
export const metadata: Metadata = { title: "Audit" };
export default function Page() {
  return <Workspace />;
}
