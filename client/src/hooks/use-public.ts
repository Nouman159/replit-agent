import { useQuery, useMutation } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { z } from "zod";

type SubmitVideoInput = z.infer<typeof api.public.submitVideo.input>;

export function usePublicProject(token: string) {
  return useQuery({
    queryKey: [api.public.getProjectByToken.path, token],
    queryFn: async () => {
      if (!token) return null;
      const url = buildUrl(api.public.getProjectByToken.path, { token });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to load project");
      return api.public.getProjectByToken.responses[200].parse(await res.json());
    },
    enabled: !!token,
    retry: false,
  });
}

export function useSubmitVideo() {
  return useMutation({
    mutationFn: async ({ token, ...data }: SubmitVideoInput & { token: string }) => {
      const url = buildUrl(api.public.submitVideo.path, { token });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const err = api.public.submitVideo.responses[400].parse(await res.json());
          throw new Error(err.message || "Validation failed");
        }
        throw new Error("Failed to submit video");
      }
      return api.public.submitVideo.responses[201].parse(await res.json());
    },
  });
}
