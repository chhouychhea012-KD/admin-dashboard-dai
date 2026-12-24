export type Label = "work" | "project" | "system" | "meeting" | "social";

type Email = {
  id: number;
  from: string;
  color: string;
  subject: string;
  preview: string;
  time: string;
  day: string;
  unread: boolean;
  starred: boolean;
  label: Label;
};

export const initialEmails: Email[] = [
  {
    id: 1,
    from: "Sarah Chen",
    color: "from-violet-500 to-purple-600",
    subject: "Q3 Report Ready for Review",
    preview: "Hi, the Q3 report is now ready. Please review at your earliest convenience.",
    time: "10:30 AM",
    day: "Today",
    unread: true,
    starred: true,
    label: "work",
  },
  {
    id: 2,
    from: "Mike Johnson",
    color: "from-sky-500 to-blue-600",
    subject: "Re: Project Timeline",
    preview:
      "Thanks for the update. I've adjusted the milestones accordingly and pushed the new schedule.",
    time: "9:15 AM",
    day: "Today",
    unread: true,
    starred: false,
    label: "project",
  },
  {
    id: 3,
    from: "System",
    color: "from-slate-500 to-gray-600",
    subject: "Your weekly digest",
    preview: "Here's a summary of your activity this week: 24 tasks completed, 3 new followers...",
    time: "8:00 AM",
    day: "Today",
    unread: false,
    starred: false,
    label: "system",
  },
  {
    id: 4,
    from: "Emma Davis",
    color: "from-pink-500 to-rose-600",
    subject: "Design Review Meeting",
    preview:
      "Can we schedule the design review for Thursday afternoon? I have the latest mockups ready.",
    time: "4:12 PM",
    day: "Yesterday",
    unread: false,
    starred: true,
    label: "meeting",
  },
  {
    id: 5,
    from: "James Wilson",
    color: "from-emerald-500 to-green-600",
    subject: "API Documentation Updated",
    preview:
      "I've updated the API docs with the new endpoints and added examples for the auth flow.",
    time: "11:48 AM",
    day: "Yesterday",
    unread: false,
    starred: false,
    label: "work",
  },
  {
    id: 6,
    from: "Lisa Park",
    color: "from-amber-500 to-orange-600",
    subject: "Team Lunch Friday",
    preview:
      "Hey everyone! Let's do lunch at the new place on Friday. Vote on the menu before noon.",
    time: "9:02 AM",
    day: "Yesterday",
    unread: false,
    starred: false,
    label: "social",
  },
  {
    id: 7,
    from: "David Kim",
    color: "from-cyan-500 to-teal-600",
    subject: "Staging Deployment",
    preview:
      "The latest build is live on staging. E2E suite is running and I'll share results shortly.",
    time: "Yesterday",
    day: "Yesterday",
    unread: false,
    starred: false,
    label: "project",
  },
  {
    id: 8,
    from: "Nina Gupta",
    color: "from-indigo-500 to-blue-700",
    subject: "Q3 Metrics Report",
    preview:
      "Attached is the analytics summary. Conversion improved across all funnels this quarter.",
    time: "Tue",
    day: "Tuesday",
    unread: false,
    starred: true,
    label: "system",
  },
];
