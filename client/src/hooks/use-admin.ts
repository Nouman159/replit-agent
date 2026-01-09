import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";

export function useAdminTasks() {
  return useQuery({
    queryKey: [api.admin.getTasks.path],
    queryFn: async () => {
      const res = await fetch(api.admin.getTasks.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch tasks");
      return api.admin.getTasks.responses[200].parse(await res.json());
    },
  });
}

export function useAdminProjects() {
  return useQuery({
    queryKey: [api.admin.listProjects.path],
    queryFn: async () => {
      const res = await fetch(api.admin.listProjects.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch projects");
      return api.admin.listProjects.responses[200].parse(await res.json());
    },
  });
}
