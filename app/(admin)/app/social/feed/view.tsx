"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Heart, MessageCircle, Share2 } from "lucide-react";

const posts = [
  {
    id: 1,
    author: "Sarah Chen",
    role: "Product Designer",
    content:
      "Just shipped the new dashboard redesign! 🎉 Super proud of the team for pulling this off in 2 weeks.",
    likes: 42,
    comments: 8,
    time: "2 hours ago",
  },
  {
    id: 2,
    author: "Mike Johnson",
    role: "Frontend Developer",
    content:
      "Anyone else excited about the new React compiler? The automatic memoization is going to save us so much boilerplate.",
    likes: 28,
    comments: 12,
    time: "4 hours ago",
  },
  {
    id: 3,
    author: "Emma Davis",
    role: "Engineering Manager",
    content:
      "We just hit 99.9% uptime for 6 months straight. Big shoutout to the infrastructure team! 🏆",
    likes: 89,
    comments: 15,
    time: "6 hours ago",
  },
  {
    id: 4,
    author: "James Wilson",
    role: "Backend Developer",
    content:
      "Published a new blog post on microservices patterns we've adopted. Link in bio if anyone is interested!",
    likes: 35,
    comments: 6,
    time: "1 day ago",
  },
];

import { useLocal } from "@/lib/use-local";
import { useState } from "react";
import { toast } from "sonner";
export default function SocialFeedPage() {
  const [likes, save] = useLocal<number[]>("likes", []);
  const [comments, add] = useLocal<Record<number, string[]>>("comments", {});
  const [open, setOpen] = useState<number>();
  return (
    <div className="space-y-6">
      <PageHeader title="Feed" description="Latest updates from your team." />

      <div className="max-w-2xl mx-auto space-y-4">
        {posts.map((post) => (
          <Card id={"post-" + post.id} key={post.id}>
            <CardContent className="p-5">
              <div className="flex items-center gap-3 mb-3">
                <Avatar name={post.author} />
                <div>
                  <p className="text-sm font-medium">{post.author}</p>
                  <p className="text-xs text-muted-foreground">
                    {post.role} · {post.time}
                  </p>
                </div>
              </div>
              <p className="text-sm mb-4">{post.content}</p>
              <div className="flex items-center gap-4 pt-3 border-t border-border">
                <Button
                  aria-label="Like post"
                  aria-pressed={likes.includes(post.id)}
                  onClick={() =>
                    save((old) =>
                      old.includes(post.id) ? old.filter((i) => i !== post.id) : [...old, post.id],
                    )
                  }
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                >
                  <Heart className="h-4 w-4 mr-1" />
                  {post.likes + Number(likes.includes(post.id))}
                </Button>
                <Button
                  aria-label="Comments"
                  onClick={() => setOpen(open === post.id ? undefined : post.id)}
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                >
                  <MessageCircle className="h-4 w-4 mr-1" />
                  {post.comments + (comments[post.id]?.length ?? 0)}
                </Button>
                <Button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        location.origin + location.pathname + "#post-" + post.id,
                      );
                      toast.success("Post link copied");
                    } catch {
                      toast.error("Clipboard unavailable");
                    }
                  }}
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                >
                  <Share2 className="h-4 w-4 mr-1" />
                  Share
                </Button>
              </div>
              {open === post.id && (
                <>
                  <div className="space-y-2">
                    {comments[post.id]?.map((text, i) => (
                      <p key={i}>{text}</p>
                    ))}
                  </div>
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = String(new FormData(e.currentTarget).get("text")).trim();
                      if (text) {
                        add((old) => ({ ...old, [post.id]: [...(old[post.id] ?? []), text] }));
                        e.currentTarget.reset();
                      }
                    }}
                  >
                    <input
                      name="text"
                      required
                      placeholder="Add a comment"
                      aria-label="Comment"
                      className="min-w-0 flex-1 border rounded-lg p-2"
                    />
                    <Button>Post</Button>
                  </form>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
