import { Logo } from "@/components/Logo";
import { AuthShowcase } from "@/components/AuthShowcase";
import { ThemeToggle } from "@/components/theme-toggle";

/** The frame shared by every sign-in screen: product showcase on the left, the form on the right. */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.1fr_1fr]">
      <AuthShowcase />

      <div className="relative flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <div className="lg:invisible">
            <Logo />
          </div>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="animate-fade-up w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Title and subtitle at the top of an auth screen. */
export function AuthHeading({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="mb-8 space-y-2">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

/** Error or success banner on an auth screen. */
export function AuthNotice({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          : "mb-4 rounded-lg border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm text-foreground"
      }
    >
      {children}
    </div>
  );
}
