"use client";

import { ResourceListPage } from "@/components/resources/ResourceListPage";
import { FLOW_DIAGRAM } from "@/components/resources/resourceKinds";
import { useCreateFlowDiagram, useDeleteFlowDiagram, useFlowDiagrams } from "./hooks/useFlowDiagrams";

export default function FlowDiagramListPage() {
  return (
    <ResourceListPage
      kind={FLOW_DIAGRAM}
      useList={useFlowDiagrams}
      useCreate={useCreateFlowDiagram}
      useDelete={useDeleteFlowDiagram}
    />
  );
}
