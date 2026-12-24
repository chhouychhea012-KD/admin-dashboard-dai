import { useLocal } from "./use-local";
import { demoUser } from "@/config/site";
export function useProfile() {
  return useLocal("profile", {
    name: String(demoUser.name),
    email: String(demoUser.email),
    role: demoUser.role,
    language: "English",
    bio: "Passionate developer building great products.",
    location: "San Francisco, CA",
    avatar: "",
  });
}
