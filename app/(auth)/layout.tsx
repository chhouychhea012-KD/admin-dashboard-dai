export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-8 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-80 w-[min(42rem,100vw)] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />
      {children}
    </div>
  );
}
