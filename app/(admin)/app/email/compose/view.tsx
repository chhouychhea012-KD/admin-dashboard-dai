"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Bold,
  CheckCircle2,
  FileText,
  Italic,
  Link2,
  List,
  Paperclip,
  Quote,
  Save,
  Send,
  Underline,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { initialEmails } from "@/data/email";
import { useLocal } from "@/lib/use-local";
const formatTools = [
  { id: "bold", icon: Bold, label: "Bold" },
  { id: "italic", icon: Italic, label: "Italic" },
  { id: "underline", icon: Underline, label: "Underline" },
  { id: "link", icon: Link2, label: "Insert link" },
  { id: "list", icon: List, label: "Bullet list" },
  { id: "quote", icon: Quote, label: "Quote" },
];

type MailDraft = { to: string; cc: string; subject: string; body: string };
export default function ComposeEmailPage() {
  const params = useSearchParams();
  const [emails] = useLocal("mail", initialEmails);
  const forward = emails.find((e) => e.id === Number(params.get("forward")));
  const [draft, save] = useLocal<MailDraft | null>("draft", null);
  const [to, setTo] = useState(params.get("to") ?? "");
  const [cc, setCc] = useState("");
  const [body, setBody] = useState(forward ? forward.from + "\n" + forward.preview : "");
  const [subject, setSubject] = useState(forward ? "Fwd: " + forward.subject : "");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [notice, setNotice] = useState<"saved" | "sent" | "error" | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  function format(tool: string) {
    const area = editor.current!;
    const { selectionStart: start, selectionEnd: end } = area;
    const marks: Record<string, string[]> = {
      bold: ["**", "**"],
      italic: ["_", "_"],
      underline: ["<u>", "</u>"],
      list: ["- ", ""],
      quote: ["> ", ""],
      link: ["[", "](https://example.com)"],
    };
    const [before, after] = marks[tool];
    const value = body.slice(start, end) || "text";
    setBody(body.slice(0, start) + before + value + after + body.slice(end));
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(start + before.length, start + before.length + value.length);
    });
  }
  const resetForm = () => {
    setTo("");
    setCc("");
    setSubject("");
    setBody("");
    setAttachments([]);
  };

  const sendEmail = () => {
    if (
      !to.trim() ||
      ![to, ...(cc ? [cc] : [])]
        .flatMap((value) => value.split(","))
        .every((value) => /^\S+@\S+\.\S+$/.test(value.trim()))
    ) {
      setNotice("error");
      return;
    }
    save(null);
    setNotice("sent");
    resetForm();
  };

  const saveDraft = () => {
    save({ to, cc, subject, body });
    setNotice("saved");
  };

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compose Email"
        description="Local demo · Formatting inserts markup. Delivery is simulated."
      />

      {draft && (
        <Button
          variant="outline"
          onClick={() => {
            setTo(draft.to);
            setCc(draft.cc);
            setSubject(draft.subject);
            setBody(draft.body);
            setNotice(null);
          }}
        >
          Load saved draft
        </Button>
      )}
      {notice && (
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm",
            notice === "error"
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-success/30 bg-success/5 text-success",
          )}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice === "sent" && "Demo send complete."}
          {notice === "saved" && "Draft saved on this device. Reattach files after reopening."}
          {notice === "error" && "Enter valid recipient addresses."}
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-7 px-2"
            onClick={() => setNotice(null)}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      <Card>
        <div className="space-y-0">
          <div className="flex flex-col gap-1 border-b border-border px-5 py-2.5 sm:flex-row sm:items-center sm:px-6">
            <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground">To</span>
            <input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="recipient@example.com"
              className="h-9 w-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex flex-col gap-1 border-b border-border px-5 py-2.5 sm:flex-row sm:items-center sm:px-6">
            <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground">CC</span>
            <input
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              placeholder="cc@example.com"
              className="h-9 w-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex flex-col gap-1 border-b border-border px-5 py-2.5 sm:flex-row sm:items-center sm:px-6">
            <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground">Subject</span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter email subject"
              className="h-9 w-full flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div className="flex flex-wrap items-center gap-0.5 border-b border-border px-3 py-1.5 sm:px-4">
            {formatTools.map((t) => (
              <button
                key={t.id}
                onClick={() => format(t.id)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label={t.label}
                title={t.label}
              >
                <t.icon className="h-3.5 w-3.5" />
              </button>
            ))}
            <div className="ml-auto flex items-center gap-3 px-1 text-2xs text-muted-foreground">
              <span>{wordCount} words</span>
              <span>{body.length} characters</span>
            </div>
          </div>

          <textarea
            ref={editor}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={12}
            placeholder="Write your message here..."
            className="w-full resize-y bg-transparent px-5 py-3 text-sm outline-none placeholder:text-muted-foreground sm:px-6"
          />
        </div>

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-border px-5 py-4 sm:px-6">
            {attachments.map((f, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg border border-border py-1.5 pl-2 pr-1.5"
              >
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-xs font-medium">{f.name}</span>
                <span className="hidden text-2xs text-muted-foreground sm:inline">
                  {Math.ceil(f.size / 1024)} KB
                </span>
                <button
                  onClick={() => setAttachments((files) => files.filter((_, index) => i !== index))}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`Remove ${f.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-6">
          <input
            type="file"
            multiple
            hidden
            ref={picker}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              setAttachments((old) => [...old, ...files]);
              e.target.value = "";
            }}
          />
          <Button variant="outline" onClick={() => picker.current?.click()}>
            <Paperclip className="h-4 w-4" />
            Attach Files
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={saveDraft}>
              <Save className="h-4 w-4" />
              Save Draft
            </Button>
            <Button onClick={sendEmail}>
              <Send className="h-4 w-4" />
              Send Email
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
