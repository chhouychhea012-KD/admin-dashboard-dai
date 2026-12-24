import { DemoAuth } from "@/components/layout/demo-auth";
import { BrandCredit } from "@/components/layout/footer";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DemoAuth>{children}</DemoAuth>
      <footer className="flex justify-center px-4 pb-4">
        <BrandCredit />
      </footer>
    </div>
  );
}
