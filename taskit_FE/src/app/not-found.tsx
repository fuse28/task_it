import Link from "next/link";
import { ArrowLeftIcon, CompassIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-6">
      <div className="bg-aurora pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative max-w-md text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-inset ring-primary/20">
          <CompassIcon className="size-7" />
        </div>
        <p className="mt-6 text-sm font-semibold tracking-wider text-primary">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">Page not found</h1>
        <p className="mt-2 text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist, or it was moved.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild variant="brand" size="lg">
            <Link href="/dashboard">
              <ArrowLeftIcon className="size-4" />
              Back to dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
