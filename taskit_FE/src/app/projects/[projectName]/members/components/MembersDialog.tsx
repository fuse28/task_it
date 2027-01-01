"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
  useTransferOwnership,
} from "../hooks/useMembers";
import type { TeamMember } from "../../tasks/types";
import { notifyError } from "@/lib/notify";
import { displayName, formatDate } from "@/lib/format";

export function MembersDialog({
  projectId,
  team,
  ownerId,
}: {
  projectId: number;
  team: TeamMember[];
  /** Null for older projects whose owner account is gone: everyone then has owner rights. */
  ownerId: number | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const { data: currentUser } = useCurrentUser();
  const isOwner = ownerId === null || ownerId === currentUser?.id;
  // Pending invitations (with invitee emails) are only shown to, and readable by, the owner.
  const { data: invitations = [] } = useInvitations(projectId, open && isOwner);
  const invite = useInviteMember(projectId);
  const revoke = useRevokeInvitation(projectId);
  const removeMember = useRemoveMember(projectId);
  const transfer = useTransferOwnership(projectId);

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
      onError: (error) => notifyError(error, "Failed to send invitation"),
    });
  }

  function handleRemove(member: TeamMember) {
    const name = displayName(member);
    const leaving = member.id === currentUser?.id;
    const question = leaving
      ? "Leave this project? You will lose access until someone invites you again."
      : `Remove ${name} from this project? They will lose access.`;
    if (!window.confirm(question)) return;
    removeMember.mutate(member.id, {
      onSuccess: () => {
        if (leaving) {
          toast.success("You left the project");
          router.push("/projects");
        } else {
          toast.success(`${name} removed`);
        }
      },
      onError: (error) => notifyError(error, leaving ? "Failed to leave the project" : "Failed to remove member"),
    });
  }

  function handleMakeOwner(member: TeamMember) {
    const name = displayName(member);
    if (!window.confirm(`Make ${name} the owner? Only they will be able to rename or delete the project and manage members.`)) return;
    transfer.mutate(member.id, {
      onSuccess: () => toast.success(`${name} is now the owner`),
      onError: (error) => notifyError(error, "Failed to change the owner"),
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
            {isOwner
              ? "Invite people by email. They join once they accept the invitation."
              : "Only the project owner can invite or remove people."}
          </DialogDescription>
        </DialogHeader>

        {isOwner && (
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
        )}

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Members
          </p>
          <ul className="space-y-1">
            {team.map((member) => (
              <li key={member.id} className="flex items-center gap-3 rounded-md px-1 py-1.5">
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs">
                    {displayName(member)[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {displayName(member)}
                    {member.id === currentUser?.id && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>
                    )}
                    {member.id === ownerId && (
                      <span className="ml-1.5 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        Owner
                      </span>
                    )}
                  </p>
                  {member.name && (
                    <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                  )}
                </div>
                {isOwner && ownerId !== null && member.id !== ownerId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground"
                    onClick={() => handleMakeOwner(member)}
                    disabled={transfer.isPending}
                  >
                    Make owner
                  </Button>
                )}
                {/* The owner can't leave (hand ownership over first); others can leave; only the owner removes people. */}
                {team.length > 1 &&
                  member.id !== ownerId &&
                  (isOwner || member.id === currentUser?.id) && (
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

        {isOwner && invitations.length > 0 && (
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
                        Expires {formatDate(invitation.expiresAt)}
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
                          onError: (error) => notifyError(error, "Failed to resend"),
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
                          onError: (error) => notifyError(error, "Failed to revoke invitation"),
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
