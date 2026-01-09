import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { z } from "zod";

type SubmitVideoInput = z.infer<typeof api.public.submitVideo.input>;

export function useSubmitVideo(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: SubmitVideoInput) => {
      const url = buildUrl(api.public.submitVideo.path, { token });
      const res = await fetch(url, {
        method: api.public.submitVideo.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = await res.json();
          throw new Error(error.message || "Validation failed");
        }
        throw new Error("Failed to submit video");
      }
      return api.public.submitVideo.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      // In a real app we might invalidate project stats, but public users typically don't see that immediately
    },
  });
}
