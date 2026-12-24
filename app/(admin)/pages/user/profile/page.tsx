import type { Metadata } from "next";
import View from "./view";
export const metadata: Metadata = {
  title: "User Profile",
};
export default function Page() {
  return <View />;
}
