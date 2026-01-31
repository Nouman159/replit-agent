import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface User {
  id: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
}

interface UserProject {
  id: string;
  recipientFullName: string;
  occasionType: string;
  status?: string;
}

interface AuthState {
  user: User | null;
  projects: UserProject[];
  isLoading: boolean;
  isAuthenticated: boolean;
}

export function useAuth(): AuthState {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const response = await fetch("/api/auth/me");
      if (!response.ok) {
        if (response.status === 401) {
          return { user: null };
        }
        throw new Error("Failed to get auth status");
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: false,
  });

  return {
    user: data?.user ?? null,
    projects: data?.projects ?? [],
    isLoading,
    isAuthenticated: !!data?.user,
  };
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    },
  });
}
