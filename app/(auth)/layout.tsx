import { BrandCredit } from "@/components/layout/footer";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-4">
      {children}
      <footer>
        <BrandCredit />
      </footer>
    </div>
  );
}
