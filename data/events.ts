export type EventType = "meeting" | "social" | "workshop";

interface Attendee {
  name: string;
  gradient: string;
}

export interface EventItem {
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  capacity?: string;
  virtual?: boolean;
  meetingUrl?: string;
  id: number;
  title: string;
  day: string;
  month: string;
  time: string;
  location: string;
  description: string;
  type: EventType;
  attendees: Attendee[];
}

export const initialEvents: EventItem[] = [
  {
    id: 1,
    title: "Q3 Planning Workshop",
    day: "20",
    month: "Aug",
    time: "2:00 PM – 5:00 PM",
    location: "Conference Room A, 3rd Floor",
    description:
      "Quarterly planning session to review goals, set OKRs, and align on priorities for Q3.",
    type: "workshop",
    attendees: [
      { name: "Sarah Chen", gradient: "from-emerald-400 to-teal-600" },
      { name: "Mike Johnson", gradient: "from-fuchsia-400 to-purple-600" },
      { name: "Emma Davis", gradient: "from-orange-400 to-red-600" },
      { name: "James Wilson", gradient: "from-indigo-400 to-blue-600" },
    ],
  },
  {
    id: 2,
    title: "Product Launch Party",
    day: "25",
    month: "Aug",
    time: "6:00 PM – 9:00 PM",
    location: "Main Hall, 1st Floor",
    description:
      "Celebrate the launch of our latest product with the full team. Drinks and refreshments provided.",
    type: "social",
    attendees: [
      { name: "Lisa Park", gradient: "from-rose-400 to-pink-600" },
      { name: "David Kim", gradient: "from-emerald-400 to-teal-600" },
      { name: "Nina Gupta", gradient: "from-fuchsia-400 to-purple-600" },
    ],
  },
  {
    id: 3,
    title: "Tech Talk: AI in Production",
    day: "28",
    month: "Aug",
    time: "11:00 AM – 12:30 PM",
    location: "Auditorium",
    description:
      "Engineering deep-dive on running LLMs in production at scale, with live demos and Q&A.",
    type: "workshop",
    attendees: [
      { name: "Alex Turner", gradient: "from-orange-400 to-red-600" },
      { name: "Priya Sharma", gradient: "from-indigo-400 to-blue-600" },
      { name: "Tom Becker", gradient: "from-rose-400 to-pink-600" },
      { name: "Maya Patel", gradient: "from-emerald-400 to-teal-600" },
    ],
  },
  {
    id: 4,
    title: "Team Building Activity",
    day: "02",
    month: "Sep",
    time: "10:00 AM – 1:00 PM",
    location: "Outdoor Area, Roof Garden",
    description:
      "Outdoor games, lunch, and a friendly competition to close out the sprint. Family friendly.",
    type: "social",
    attendees: [
      { name: "Sarah Chen", gradient: "from-emerald-400 to-teal-600" },
      { name: "Nina Gupta", gradient: "from-fuchsia-400 to-purple-600" },
      { name: "Tom Becker", gradient: "from-rose-400 to-pink-600" },
    ],
  },
  {
    id: 5,
    title: "Sprint Review & Demo",
    day: "05",
    month: "Sep",
    time: "3:00 PM – 4:00 PM",
    location: "Virtual · Google Meet",
    description:
      "Walk through everything shipped this sprint, review the roadmap, and gather feedback.",
    type: "meeting",
    attendees: [
      { name: "David Kim", gradient: "from-emerald-400 to-teal-600" },
      { name: "Lisa Park", gradient: "from-rose-400 to-pink-600" },
      { name: "James Wilson", gradient: "from-indigo-400 to-blue-600" },
    ],
  },
  {
    id: 6,
    title: "Design System Workshop",
    day: "10",
    month: "Sep",
    time: "1:00 PM – 4:00 PM",
    location: "Design Lab, 2nd Floor",
    description:
      "Hands-on session to refresh tokens, components, and documentation for the design system.",
    type: "workshop",
    attendees: [
      { name: "Emma Davis", gradient: "from-orange-400 to-red-600" },
      { name: "Priya Sharma", gradient: "from-indigo-400 to-blue-600" },
      { name: "Maya Patel", gradient: "from-emerald-400 to-teal-600" },
      { name: "Alex Turner", gradient: "from-orange-400 to-red-600" },
    ],
  },
];

export function eventDate(event: EventItem) {
  return (
    event.startDate ??
    "2026-" + (event.month === "Aug" ? "08" : "09") + "-" + event.day.padStart(2, "0")
  );
}
export function eventTime(event: EventItem, end = false) {
  const time = end ? event.endTime : event.startTime;
  if (time) return time;
  const parts = [...event.time.matchAll(/(\d+):(\d\d) (AM|PM)/g)];
  const match = parts[end ? 1 : 0];
  if (!match) return end ? "10:00" : "09:00";
  return (
    String((Number(match[1]) % 12) + (match[3] === "PM" ? 12 : 0)).padStart(2, "0") + ":" + match[2]
  );
}
