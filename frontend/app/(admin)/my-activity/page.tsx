import type { Metadata } from "next";
import { Workspace } from "@/components/cham/workspace";
export const metadata: Metadata = { title: "My-activity" };
export default function Page() {
  return <Workspace />;
}
