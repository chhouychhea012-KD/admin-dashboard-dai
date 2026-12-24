import type { Metadata } from "next";
import View from "./view";
export const metadata: Metadata = {
  title: "Student Overview",
};
export default function Page() {
  return <View />;
}
