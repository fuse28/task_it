import API from "@/lib/interceptor";

export interface PendingInvitation {
  id: number;
  email: string;
  createdAt: string;
  expiresAt: string;
  invitedBy: { id: number; name?: string; email: string };
}

export interface InvitationResult {
  id: number;
  email: string;
  expiresAt: string;
  emailSent: boolean;
  inviteUrl: string;
}

export interface InvitationPreview {
  projectName: string;
  invitedBy: string;
  email: string;
}

export async function getInvitations(projectId: number): Promise<PendingInvitation[]> {
  const res = await API.get(`/projects/${projectId}/invitations`);
  return res.data;
}

export async function createInvitation(
  projectId: number,
  email: string
): Promise<InvitationResult> {
  const res = await API.post(`/projects/${projectId}/invitations`, { email });
  return res.data;
}

export async function revokeInvitation(projectId: number, invitationId: number) {
  const res = await API.delete(`/projects/${projectId}/invitations/${invitationId}`);
  return res.data;
}

export async function removeMember(projectId: number, userId: number) {
  const res = await API.delete(`/projects/${projectId}/members/${userId}`);
  return res.data;
}

export async function transferOwnership(projectId: number, userId: number) {
  const res = await API.put(`/projects/${projectId}/owner`, { userId });
  return res.data;
}

export async function getInvitationPreview(token: string): Promise<InvitationPreview> {
  const res = await API.get(`/invitations/${token}`);
  return res.data;
}

export async function acceptInvitation(token: string): Promise<{ projectId: number; projectName: string }> {
  const res = await API.post(`/invitations/${token}/accept`);
  return res.data;
}
