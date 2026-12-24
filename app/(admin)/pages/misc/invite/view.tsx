"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

import { useLocal } from "@/lib/use-local";
export default function InvitePage() {
  const [invites, save] = useLocal<{ email: string; role: string; message: string }[]>(
    "invitations",
    [],
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Invite People"
        description="Create local demo invitations. Email delivery is simulated."
      />

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Send Invitation</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              const email = String(d.get("email"));
              save((old) => [
                { email, role: String(d.get("role")), message: String(d.get("message")) },
                ...old.filter((i) => i.email !== email),
              ]);
              e.currentTarget.reset();
            }}
          >
            <Input
              name="email"
              required
              label="Email Address"
              type="email"
              placeholder="colleague@company.com"
            />
            <Select name="role" label="Role">
              <option>Viewer</option>
              <option>Editor</option>
              <option>Admin</option>
            </Select>
            <Input
              name="message"
              label="Personal Message (optional)"
              placeholder="Hey, join our team!"
            />
            <Button>Send Invite</Button>
          </form>
          <div role="status">
            {invites.map((i) => (
              <p className="text-sm mt-3" key={i.email}>
                {i.email} · {i.role} · Pending
              </p>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
