"use client";

import { ResourceListPage } from "@/components/resources/ResourceListPage";
import { WHITEBOARD } from "@/components/resources/resourceKinds";
import { useCreateDrawing, useDeleteDrawing, useDrawings } from "./hooks/useDrawings";

export default function DrawingBoardListPage() {
  return (
    <ResourceListPage kind={WHITEBOARD} useList={useDrawings} useCreate={useCreateDrawing} useDelete={useDeleteDrawing} />
  );
}
