"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { useProfile } from "@/lib/profile";
import { useLocal } from "@/lib/use-local";
import { toast } from "sonner";
export default function UserSettingsPage() {
  const [user, save] = useProfile();
  const [prefs, setPrefs] = useLocal("preferences", [true, true, false]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="User Settings"
        description="Manage your account settings and preferences."
      />

      {/* General */}
      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="space-y-4"
            key={user.name + user.email + user.language}
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              save({
                ...user,
                name: String(d.get("name")),
                email: String(d.get("email")),
                language: String(d.get("language")),
              });
              toast.success("Profile updated");
            }}
          >
            <Input name="name" label="Display Name" required defaultValue={user.name} />
            <Input name="email" label="Email" type="email" required defaultValue={user.email} />
            <Input name="language" label="Language" required defaultValue={user.language} />
            <Button>Update Profile</Button>
          </form>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
        </CardHeader>
        <CardContent>
          {["Email notifications", "Push notifications", "Weekly digest"].map((label, i) => (
            <label className="flex gap-3 mb-3 text-sm" key={label}>
              <input
                type="checkbox"
                checked={prefs[i]}
                onChange={() => setPrefs(prefs.map((v, j) => (i === j ? !v : v)))}
              />
              {label}
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              if (d.get("password") !== d.get("confirm"))
                return toast.error("Passwords must match");
              e.currentTarget.reset();
              toast.success("Demo password change validated");
            }}
          >
            <p className="text-xs text-muted-foreground">
              Local demo. Use sample passwords only. Values are discarded.
            </p>
            <Input required type="password" label="Current Password" />
            <Input required minLength={8} type="password" label="New Password" name="password" />
            <Input required type="password" label="Confirm Password" name="confirm" />
            <Button>Change Password</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
