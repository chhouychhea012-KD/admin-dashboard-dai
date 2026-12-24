"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Editor } from "@/components/ui/dialog";
import { useLocal } from "@/lib/use-local";
import { Card, CardContent } from "@/components/ui/card";

const initial = [
  { name: "Alice Johnson", role: "President", email: "alice@example.com" },
  { name: "Bob Smith", role: "Vice President", email: "bob@example.com" },
  { name: "Carol Williams", role: "Secretary", email: "carol@example.com" },
  { name: "David Brown", role: "Treasurer", email: "david@example.com" },
  { name: "Eva Martinez", role: "Member", email: "eva@example.com" },
  { name: "Frank Lee", role: "Member", email: "frank@example.com" },
];

export default function AssociationsPage() {
  const [members, save] = useLocal("members", initial);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Associations"
        description="Team associations and member directory."
        actions={
          <Editor
            title="Add Member"
            fields={{ Name: "", Email: "", Role: "Member" }}
            onSave={(v) => save((old) => [{ name: v.Name, email: v.Email, role: v.Role }, ...old])}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((member) => (
          <Card key={member.email}>
            <CardContent className="p-5 text-center">
              <div className="mx-auto h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center text-lg font-bold text-primary">
                {member.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </div>
              <h3 className="mt-3 font-semibold">{member.name}</h3>
              <p className="text-sm text-muted-foreground">{member.role}</p>
              <p className="mt-1 text-xs text-muted-foreground">{member.email}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
