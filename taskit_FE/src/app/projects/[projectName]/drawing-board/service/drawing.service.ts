import API from "@/lib/interceptor";
import type { TLEditorSnapshot } from "@tldraw/editor";

export interface DrawingSummary {
  id: number;
  projectId: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface DrawingDetail extends DrawingSummary {
  data: Partial<TLEditorSnapshot>;
}

export async function getDrawings(projectId: number): Promise<DrawingSummary[]> {
  const res = await API.get(`/drawings/project/${projectId}`);
  return res.data;
}

export async function getDrawing(id: number): Promise<DrawingDetail> {
  const res = await API.get(`/drawings/${id}`);
  return res.data;
}

export async function createDrawing(
  projectId: number,
  name: string
): Promise<DrawingDetail> {
  const res = await API.post(`/drawings`, { projectId, name });
  return res.data;
}

export async function updateDrawing(
  id: number,
  data: { name?: string; data?: Partial<TLEditorSnapshot>; baseUpdatedAt?: string }
): Promise<DrawingDetail> {
  const res = await API.put(`/drawings/${id}`, data);
  return res.data;
}

export async function deleteDrawing(id: number) {
  const res = await API.delete(`/drawings/${id}`);
  return res.data;
}
