"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { MailIcon, UsersIcon, XIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  useInvitations,
  useInviteMember,
  useRemoveMember,
  useRevokeInvitation,
} from "../hooks/useMembers";
import type { TeamMember } from "../../tasks/types";

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join(", ");
    if (typeof message === "string") return message;
  }
  return fallback;
}

export function MembersDialog({
  projectId,
  team,
}: {
  projectId: number;
  team: TeamMember[];
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const { data: currentUser } = useCurrentUser();
  const { data: invitations = [] } = useInvitations(projectId, open);
  const invite = useInviteMember(projectId);
  const revoke = useRevokeInvitation(projectId);
  const removeMember = useRemoveMember(projectId);

  function copy(url: string) {
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success("Invite link copied"))
      .catch(() => toast.error("Could not copy the link"));
  }

  function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value) return;
    invite.mutate(value, {
      onSuccess: (result) => {
        setEmail("");
        if (result.emailSent) {
          toast.success(`Invitation sent to ${result.email}`);
        } else {
          // SMTP is not configured (or failed): hand the link to the inviter instead.
          toast.warning("Email could not be sent. Share the invite link yourself.", {
            action: { label: "Copy link", onClick: () => copy(result.inviteUrl) },
            duration: 10000,
          });
        }
      },
      onError: (error) => toast.error(errorMessage(error, "Failed to send invitation")),
    });
  }

  function handleRemove(member: TeamMember) {
    const name = member.name || member.email;
    if (!window.confirm(`Remove ${name} from this project? They will lose access.`)) return;
    removeMember.mutate(member.id, {
      onSuccess: () => toast.success(`${name} removed`),
      onError: (error) => toast.error(errorMessage(error, "Failed to remove member")),
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UsersIcon className="size-4" />
          Members ({team.length})
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Project members</DialogTitle>
          <DialogDescription>
            Invite people by email. They join once they accept the invitation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={sendInvite} className="flex gap-2">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@example.com"
          />
          <Button type="submit" disabled={invite.isPending}>
            <MailIcon className="size-4" />
            {invite.isPending ? "Sending…" : "Invite"}
          </Button>
        </form>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Members
          </p>
          <ul className="space-y-1">
            {team.map((member) => (
              <li key={member.id} className="flex items-center gap-3 rounded-md px-1 py-1.5">
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs">
                    {(member.name || member.email)[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {member.name || member.email}
                    {member.id === currentUser?.id && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>
                    )}
                  </p>
                  {member.name && (
                    <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                  )}
                </div>
                {team.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground hover:text-destructive"
                    onClick={() => handleRemove(member)}
                    disabled={removeMember.isPending}
                  >
                    {member.id === currentUser?.id ? "Leave" : "Remove"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {invitations.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Pending invitations
              </p>
              <ul className="space-y-1">
                {invitations.map((invitation) => (
                  <li key={invitation.id} className="flex items-center gap-2 px-1 py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{invitation.email}</p>
                      <p className="text-xs text-muted-foreground">
                        Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs"
                      onClick={() =>
                        invite.mutate(invitation.email, {
                          onSuccess: (r) =>
                            r.emailSent
                              ? toast.success(`Invitation re-sent to ${r.email}`)
                              : copy(r.inviteUrl),
                          onError: (error) =>
                            toast.error(errorMessage(error, "Failed to resend")),
                        })
                      }
                      disabled={invite.isPending}
                    >
                      Resend
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Revoke invitation for ${invitation.email}`}
                      onClick={() =>
                        revoke.mutate(invitation.id, {
                          onError: () => toast.error("Failed to revoke invitation"),
                        })
                      }
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-muted-foreground">
                Resending creates a new link and the old one stops working.
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
