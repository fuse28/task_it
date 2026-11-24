import { useQuery } from "@tanstack/react-query";
import { getDashboard } from "../service/dashboard.service";

export function useDashboard(enabled = true) {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
    enabled,
  });
}
