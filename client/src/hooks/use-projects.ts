import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { z } from "zod";

type CreateProjectInput = z.infer<typeof api.projects.create.input>;
type InviteeInput = z.infer<typeof api.projects.addInvitee.input>;

export function useProjects() {
  // Admin list usually, but simplified for now
  return useQuery({
    queryKey: [api.admin.listProjects.path],
    queryFn: async () => {
      const res = await fetch(api.admin.listProjects.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch projects");
      return api.admin.listProjects.responses[200].parse(await res.json());
    },
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: [api.projects.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.projects.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch project");
      return api.projects.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateProject() {
  return useMutation({
    mutationFn: async (data: CreateProjectInput) => {
      // Use draft endpoint - works for both authenticated and unauthenticated users
      const res = await fetch("/api/projects/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.json().catch(() => ({ message: "Failed to create project" }));
        throw new Error(error.message || "Failed to create project");
      }
      return api.projects.create.responses[201].parse(await res.json());
    },
  });
}

export function useAddInvitee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, ...data }: InviteeInput & { projectId: string }) => {
      const url = buildUrl(api.projects.addInvitee.path, { id: projectId });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, ...data }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to add invitee");
      return api.projects.addInvitee.responses[201].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, variables.projectId] });
    },
  });
}
