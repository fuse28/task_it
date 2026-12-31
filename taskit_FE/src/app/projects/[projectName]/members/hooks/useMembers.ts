import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createInvitation,
  getInvitations,
  removeMember,
  revokeInvitation,
  transferOwnership,
} from "../service/members.service";

export function useInvitations(projectId: number, enabled = true) {
  return useQuery({
    queryKey: ["invitations", projectId],
    queryFn: () => getInvitations(projectId),
    enabled: enabled && !!projectId,
  });
}

export function useInviteMember(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => createInvitation(projectId, email),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations", projectId] }),
  });
}

export function useRevokeInvitation(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: number) => revokeInvitation(projectId, invitationId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations", projectId] }),
  });
}

export function useRemoveMember(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => removeMember(projectId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project"] });
      qc.invalidateQueries({ queryKey: ["projects", "all"] });
      qc.invalidateQueries({ queryKey: ["sections", projectId] });
    },
  });
}

export function useTransferOwnership(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => transferOwnership(projectId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project"] });
      qc.invalidateQueries({ queryKey: ["projects", "all"] });
    },
  });
}
