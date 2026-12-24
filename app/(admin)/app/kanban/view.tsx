"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocal } from "@/lib/use-local";
import { Editor } from "@/components/ui/dialog";

const initial = [
  {
    id: "todo",
    title: "To Do",
    color: "default" as const,
    tasks: [
      { id: 1, title: "Design new landing page", assignee: "Sarah Chen", priority: "high" },
      { id: 2, title: "Write API documentation", assignee: "Mike Johnson", priority: "medium" },
      { id: 3, title: "Set up CI/CD pipeline", assignee: "Emma Davis", priority: "low" },
    ],
  },
  {
    id: "progress",
    title: "In Progress",
    color: "info" as const,
    tasks: [
      { id: 4, title: "Implement auth module", assignee: "James Wilson", priority: "high" },
      { id: 5, title: "Database migration", assignee: "Lisa Park", priority: "medium" },
    ],
  },
  {
    id: "review",
    title: "In Review",
    color: "warning" as const,
    tasks: [
      { id: 6, title: "Payment integration", assignee: "Sarah Chen", priority: "high" },
      { id: 7, title: "Unit tests for cart", assignee: "Mike Johnson", priority: "medium" },
    ],
  },
  {
    id: "done",
    title: "Done",
    color: "success" as const,
    tasks: [
      { id: 8, title: "User profile page", assignee: "Emma Davis", priority: "low" },
      { id: 9, title: "Email notifications", assignee: "James Wilson", priority: "medium" },
    ],
  },
];

const priorityColors: Record<string, "destructive" | "warning" | "default"> = {
  high: "destructive",
  medium: "warning",
  low: "default",
};

export default function KanbanPage() {
  const [columns, save] = useLocal("kanban", initial);
  function move(id: number, destination: string) {
    save((old) => {
      const task = old.flatMap((c) => c.tasks).find((t) => t.id === id);
      if (!task) return old;
      return old.map((c) => ({
        ...c,
        tasks:
          c.id === destination
            ? [...c.tasks.filter((t) => t.id !== id), task]
            : c.tasks.filter((t) => t.id !== id),
      }));
    });
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Kanban Board"
        description="Manage tasks with drag and drop."
        actions={
          <Editor
            title="Add Task"
            fields={{ Task: "", Assignee: "John Doe" }}
            onSave={(v) =>
              save((old) =>
                old.map((c) =>
                  c.id === "todo"
                    ? {
                        ...c,
                        tasks: [
                          ...c.tasks,
                          {
                            id: Date.now(),
                            title: v.Task,
                            assignee: v.Assignee,
                            priority: "medium",
                          },
                        ],
                      }
                    : c,
                ),
              )
            }
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((column) => (
          <Card
            key={column.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              move(Number(e.dataTransfer.getData("text/plain")), column.id);
            }}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle>
                  <Badge variant={column.color} className="mr-2">
                    {column.tasks.length}
                  </Badge>
                  {column.title}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {column.tasks.map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(task.id))}
                  className="rounded-lg border border-border p-3 hover:shadow-card transition-shadow cursor-grab"
                >
                  <p className="text-sm font-medium mb-2">{task.title}</p>
                  <div className="flex items-center justify-between">
                    <Avatar name={task.assignee} size="sm" />
                    <Badge variant={priorityColors[task.priority]} className="text-2xs">
                      {task.priority}
                    </Badge>
                  </div>
                  <select
                    className="mt-2 w-full rounded-lg bg-card border p-1 text-xs"
                    aria-label={"Move " + task.title}
                    value={column.id}
                    onChange={(e) => move(task.id, e.target.value)}
                  >
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
