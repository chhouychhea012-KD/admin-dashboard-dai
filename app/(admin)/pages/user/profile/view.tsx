"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { useProfile } from "@/lib/profile";
import { getInitials } from "@/lib/utils";
import { toast } from "sonner";
import { useRef } from "react";
export default function UserProfilePage() {
  const [user, save] = useProfile();
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-6">
      <PageHeader title="User Profile" description="Manage your personal profile information." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="p-5 text-center">
            <div
              style={{ backgroundImage: user.avatar ? "url(" + user.avatar + ")" : undefined }}
              className="bg-cover bg-center mx-auto h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary"
            >
              {!user.avatar && getInitials(user.name)}
            </div>
            <h2 className="mt-3 text-lg font-semibold">{user.name}</h2>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <p className="mt-2 text-sm text-muted-foreground">Full-Stack Developer</p>
            <input
              ref={picker}
              hidden
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!file.type.startsWith("image/") || file.size > 500000)
                  return toast.error("Choose an image under 500 KB");
                const reader = new FileReader();
                reader.onload = () => save({ ...user, avatar: String(reader.result) });
                reader.readAsDataURL(file);
              }}
            />
            <Button
              onClick={() => picker.current?.click()}
              variant="outline"
              className="mt-4 w-full"
            >
              Change Avatar
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Bio & Info</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              key={user.email + user.name + user.bio + user.location}
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                save({
                  ...user,
                  name: (d.get("first") + " " + d.get("last")).trim(),
                  email: String(d.get("email")),
                  bio: String(d.get("bio")),
                  location: String(d.get("location")),
                });
                toast.success("Profile saved");
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="First Name"
                  required
                  name="first"
                  defaultValue={user.name.split(" ")[0]}
                />
                <Input
                  label="Last Name"
                  name="last"
                  defaultValue={user.name.split(" ").slice(1).join(" ")}
                />
              </div>
              <Input label="Email" type="email" required name="email" defaultValue={user.email} />
              <Input label="Bio" name="bio" defaultValue={user.bio} />
              <Input label="Location" name="location" defaultValue={user.location} />
              <Button>Save Changes</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
