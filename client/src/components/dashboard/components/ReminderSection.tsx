import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Bell, Loader2, MessageSquare, Send, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation, useQuery } from "@tanstack/react-query";

interface ReminderSectionProps {
  projectId: string;
  autoRemindersEnabled?: boolean;
  themeCardBg?: string;
  themeTextPrimary?: string;
  themeTextSecondary?: string;
  themeBodyFont?: string;
  themeAccent?: string;
  isAuthenticated: boolean;
  onAuthRequired: () => void;
}

interface ReminderStats {
  totalInvitees: number;
  optedInCount: number;
  submittedCount: number;
  pendingRemindersCount: number;
  autoRemindersEnabled: boolean;
}

export function ReminderSection({
  projectId,
  autoRemindersEnabled = false,
  themeCardBg,
  themeTextPrimary,
  themeTextSecondary,
  themeBodyFont,
  themeAccent,
  isAuthenticated,
  onAuthRequired,
}: ReminderSectionProps) {
  const { toast } = useToast();
  const [isSending, setIsSending] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery<ReminderStats>({
    queryKey: ["/api/projects", projectId, "reminder-stats"],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/reminder-stats`, {
        credentials: "include",
      });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isAuthenticated,
    staleTime: 30000,
  });

  const sendRemindersMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/send-reminders`);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Reminders sent",
        description: `Sent ${data.sent} reminder${data.sent !== 1 ? 's' : ''} to contributors who haven't submitted yet.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reminder-stats"] });
    },
    onError: () => {
      toast({
        title: "Failed to send reminders",
        description: "Please try again later.",
        variant: "destructive",
      });
    },
  });

  const toggleAutoRemindersMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const res = await apiRequest("PATCH", `/api/projects/${projectId}/auto-reminders`, { enabled });
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: data.autoRemindersEnabled ? "Auto-Pilot enabled" : "Auto-Pilot disabled",
        description: data.autoRemindersEnabled 
          ? "We'll automatically send reminders to contributors who opt in."
          : "Automatic reminders are now off.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reminder-stats"] });
    },
    onError: () => {
      toast({
        title: "Failed to update setting",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSendReminders = () => {
    if (!isAuthenticated) {
      onAuthRequired();
      return;
    }
    sendRemindersMutation.mutate();
  };

  const handleToggleAutoPilot = (checked: boolean) => {
    if (!isAuthenticated) {
      onAuthRequired();
      return;
    }
    toggleAutoRemindersMutation.mutate(checked);
  };

  const pendingCount = stats?.pendingRemindersCount || 0;
  const hasOptedInContributors = (stats?.optedInCount || 0) > 0;

  return (
    <div className={`p-4 rounded-xl ${themeCardBg || 'bg-white'} dark:bg-card border border-border/40 transition-colors duration-300`}>
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-full ${themeCardBg || 'bg-white'} dark:bg-muted flex items-center justify-center flex-shrink-0`}
          style={{ color: themeAccent || '#C9A36A' }}>
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <p className={`font-medium ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
            SMS Reminders
          </p>
          <p className={`text-sm ${themeTextSecondary || 'text-muted-foreground'} ${themeBodyFont || ''}`}>
            {hasOptedInContributors 
              ? `${pendingCount} contributor${pendingCount !== 1 ? 's' : ''} can receive reminders`
              : "Contributors can opt in when they start recording"}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Send className={`w-4 h-4 ${themeTextSecondary || 'text-muted-foreground'}`} />
            <span className={`text-sm ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
              Manual Reminder
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSendReminders}
            disabled={sendRemindersMutation.isPending || pendingCount === 0}
            className="rounded-full"
            data-testid="button-send-reminders-now"
          >
            {sendRemindersMutation.isPending ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <MessageSquare className="w-4 h-4 mr-1" />
            )}
            Remind All ({pendingCount})
          </Button>
        </div>

        <div className="h-px bg-border/40" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className={`w-4 h-4 ${themeTextSecondary || 'text-muted-foreground'}`} />
            <div>
              <span className={`text-sm ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
                Auto-Pilot
              </span>
              <p className={`text-xs ${themeTextSecondary || 'text-muted-foreground'}`}>
                Automatically send reminders as deadline approaches
              </p>
            </div>
          </div>
          <Switch
            checked={stats?.autoRemindersEnabled || autoRemindersEnabled}
            onCheckedChange={handleToggleAutoPilot}
            disabled={toggleAutoRemindersMutation.isPending}
            data-testid="switch-auto-reminders"
          />
        </div>

        <p className={`text-xs ${themeTextSecondary || 'text-muted-foreground'} mt-2`}>
          Only contributors who opted in will receive reminders. They can reply STOP anytime.
        </p>
      </div>
    </div>
  );
}
