import type { Metadata } from "next";
import { Workspace } from "@/components/cham/workspace";
export const metadata: Metadata = { title: "People" };
export default function Page() {
  return <Workspace />;
}
