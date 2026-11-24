"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { MailOpenIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { slugify } from "@/lib/utils";
import {
  acceptInvitation,
  getInvitationPreview,
} from "../../projects/[projectName]/members/service/members.service";

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    setSignedIn(!!localStorage.getItem("accessToken"));
  }, []);

  const preview = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => getInvitationPreview(token),
    retry: false,
  });

  const accept = useMutation({
    mutationFn: () => acceptInvitation(token),
    onSuccess: (result) => {
      toast.success(`You joined ${result.projectName}`);
      router.push(`/projects/${slugify(result.projectName)}/tasks`);
    },
  });

  const acceptError = accept.error
    ? isAxiosError(accept.error)
      ? (accept.error.response?.data?.message as string | undefined)
      : undefined
    : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        {preview.isLoading || signedIn === null ? (
          <CardContent className="space-y-3 py-8">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-9 w-full" />
          </CardContent>
        ) : preview.isError || !preview.data ? (
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <TriangleAlertIcon className="size-8 text-muted-foreground" />
            <h1 className="text-lg font-semibold text-foreground">Invitation not available</h1>
            <p className="text-sm text-muted-foreground">
              This link is invalid, has expired, or was replaced by a newer invitation. Ask the
              person who invited you to send a new one.
            </p>
            <Button asChild variant="outline">
              <Link href="/dashboard">Go to TaskIt</Link>
            </Button>
          </CardContent>
        ) : (
          <>
            <CardHeader className="items-center text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
                <MailOpenIcon className="size-6 text-primary" />
              </div>
              <CardTitle className="mt-2">Join {preview.data.projectName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{preview.data.invitedBy}</span>{" "}
                invited you to collaborate on this project. This invitation is for{" "}
                <span className="font-medium text-foreground">{preview.data.email}</span>.
              </p>

              {acceptError && <p className="text-sm text-destructive">{acceptError}</p>}

              {signedIn ? (
                <div className="space-y-2">
                  <Button
                    className="w-full"
                    onClick={() => accept.mutate()}
                    disabled={accept.isPending}
                  >
                    {accept.isPending ? "Joining…" : "Accept invitation"}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Signed in as someone else?{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => {
                        localStorage.removeItem("accessToken");
                        localStorage.removeItem("refreshToken");
                        router.push(`/auth?redirect=${encodeURIComponent(`/invite/${token}`)}`);
                      }}
                    >
                      Sign out and switch account
                    </button>
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Button asChild className="w-full">
                    <Link href={`/auth?redirect=${encodeURIComponent(`/invite/${token}`)}`}>
                      Sign in or sign up to accept
                    </Link>
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Use {preview.data.email} so the invitation matches your account.
                  </p>
                </div>
              )}
            </CardContent>
          </>
        )}
      </Card>
    </main>
  );
}
