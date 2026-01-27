import { memo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trash2, Plus, Phone, Copy, Eye, EyeOff } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { OCCASION_OPTIONS, PREDEFINED_PROMPTS } from "@/components/dashboard";

interface EditRecipientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
}

export const EditRecipientDialog = memo(function EditRecipientDialog({
  open,
  onOpenChange,
  value,
  onChange,
  onSave,
}: EditRecipientDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Recipient Name</DialogTitle>
          <DialogDescription>Change who this video gift is for.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label htmlFor="recipient-name">Recipient's Name</Label>
          <Input
            id="recipient-name"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter recipient's name"
            className="mt-2"
            data-testid="input-edit-recipient"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSave}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface EditOccasionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onSelect: (value: string) => void;
}

export const EditOccasionDialog = memo(function EditOccasionDialog({
  open,
  onOpenChange,
  value,
  onSelect,
}: EditOccasionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Occasion</DialogTitle>
          <DialogDescription>Choose the type of celebration.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label>What's the occasion?</Label>
          <Select value={value} onValueChange={onSelect}>
            <SelectTrigger className="mt-2" data-testid="select-occasion">
              <SelectValue placeholder="Select an occasion" />
            </SelectTrigger>
            <SelectContent>
              {OCCASION_OPTIONS.map((occasion) => (
                <SelectItem key={occasion} value={occasion}>
                  {occasion}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-2">Changes save automatically</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface EditDeadlineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Date | undefined;
  onSelect: (date: Date | undefined) => void;
}

export const EditDeadlineDialog = memo(function EditDeadlineDialog({
  open,
  onOpenChange,
  value,
  onSelect,
}: EditDeadlineDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Delivery Deadline</DialogTitle>
          <DialogDescription>Pick when you need the final video ready.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label>When do you need this gift by?</Label>
          <div className="mt-2 flex justify-center">
            <Calendar
              mode="single"
              selected={value}
              onSelect={onSelect}
              disabled={(date) => date < startOfDay(new Date())}
              className="rounded-md border"
              data-testid="calendar-deadline"
            />
          </div>
          {value && (
            <p className="text-center text-sm text-muted-foreground mt-2">
              Selected: {format(value, "MMMM d, yyyy")}
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-2 text-center">Changes save automatically</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface EditMessageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onChange: (value: string) => void;
  onUseDefault: () => void;
}

export const EditMessageDialog = memo(function EditMessageDialog({
  open,
  onOpenChange,
  value,
  onChange,
  onUseDefault,
}: EditMessageDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Why are we making this video?</DialogTitle>
          <DialogDescription>This message will be shown to contributors.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label htmlFor="message">Share the reason with contributors</Label>
          <Textarea
            id="message"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="e.g., We're celebrating Mom's 60th birthday and want to surprise her with video messages from family and friends!"
            className="mt-2 min-h-[100px]"
            data-testid="input-edit-message"
          />
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs text-muted-foreground">Changes save automatically</p>
            <button
              type="button"
              className="text-xs text-[#C9A36A] hover:underline"
              onClick={onUseDefault}
              data-testid="button-use-default-message"
            >
              Use default message
            </button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface DeleteClipDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPending: boolean;
}

export const DeleteClipDialog = memo(function DeleteClipDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: DeleteClipDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this clip?</DialogTitle>
          <DialogDescription>This action cannot be undone.</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground py-2">
          This will permanently remove the clip from your project. This action cannot be undone.
        </p>
        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
            data-testid="button-confirm-delete-clip"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4 mr-1" />
            )}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface EditPromptsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedPrompts: string[];
  setSelectedPrompts: (prompts: string[]) => void;
  customPromptInput: string;
  setCustomPromptInput: (value: string) => void;
  personalizePrompt: (prompt: string) => string;
  onSave: () => void;
}

export const EditPromptsDialog = memo(function EditPromptsDialog({
  open,
  onOpenChange,
  selectedPrompts,
  setSelectedPrompts,
  customPromptInput,
  setCustomPromptInput,
  personalizePrompt,
  onSave,
}: EditPromptsDialogProps) {
  const togglePrompt = (prompt: string) => {
    if (selectedPrompts.includes(prompt)) {
      setSelectedPrompts(selectedPrompts.filter((p) => p !== prompt));
    } else {
      setSelectedPrompts([...selectedPrompts, prompt]);
    }
  };

  const addCustomPrompt = () => {
    if (customPromptInput.trim() && !selectedPrompts.includes(customPromptInput.trim())) {
      setSelectedPrompts([...selectedPrompts, customPromptInput.trim()]);
      setCustomPromptInput("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Select Prompt Questions</DialogTitle>
          <DialogDescription>Choose questions to guide contributors on what to say.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground mb-4">
            Choose questions to guide contributors on what to say. Select multiple options.
          </p>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {PREDEFINED_PROMPTS.map((prompt) => (
              <div
                key={prompt}
                className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                  selectedPrompts.includes(prompt)
                    ? "border-[#C9A36A] bg-[#C9A36A]/10"
                    : "border-border hover:border-[#C9A36A]/50"
                }`}
                onClick={() => togglePrompt(prompt)}
                data-testid={`prompt-option-${prompt.replace(/\s+/g, "-").toLowerCase()}`}
              >
                <Checkbox
                  checked={selectedPrompts.includes(prompt)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setSelectedPrompts([...selectedPrompts, prompt]);
                    } else {
                      setSelectedPrompts(selectedPrompts.filter((p) => p !== prompt));
                    }
                  }}
                />
                <span className="text-sm">{personalizePrompt(prompt)}</span>
              </div>
            ))}

            {selectedPrompts
              .filter((p) => !PREDEFINED_PROMPTS.includes(p))
              .map((prompt) => (
                <div
                  key={prompt}
                  className="flex items-center gap-3 p-3 rounded-lg border-2 border-[#C9A36A] bg-[#C9A36A]/10 cursor-pointer transition-all"
                  onClick={() => setSelectedPrompts(selectedPrompts.filter((p) => p !== prompt))}
                >
                  <Checkbox
                    checked={true}
                    onCheckedChange={() => setSelectedPrompts(selectedPrompts.filter((p) => p !== prompt))}
                  />
                  <span className="text-sm">{personalizePrompt(prompt)}</span>
                  <Badge variant="secondary" className="text-xs ml-auto">
                    Custom
                  </Badge>
                </div>
              ))}
          </div>

          <div className="pt-2 border-t border-border/50 mt-4">
            <p className="text-xs text-muted-foreground mb-2">Create your own...</p>
            <div className="flex gap-2">
              <Input
                placeholder="Write a custom prompt"
                value={customPromptInput}
                onChange={(e) => setCustomPromptInput(e.target.value)}
                className="flex-1 text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && customPromptInput.trim()) {
                    e.preventDefault();
                    addCustomPrompt();
                  }
                }}
                data-testid="input-custom-prompt"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addCustomPrompt}
                disabled={!customPromptInput.trim()}
                data-testid="button-add-custom-prompt"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {selectedPrompts.length > 0 && (
            <p className="text-sm text-[#C9A36A] mt-3 font-medium">
              {selectedPrompts.length} prompt{selectedPrompts.length !== 1 ? "s" : ""} selected
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSave}
            className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
            data-testid="button-save-prompts"
          >
            Save Prompts
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface TextBlastDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const TextBlastDialog = memo(function TextBlastDialog({ open, onOpenChange }: TextBlastDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Text Blast</DialogTitle>
          <DialogDescription>Set up auto-invites and SMS notifications.</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground mb-4">
            Set up auto-invites and notifications via SMS to keep contributors engaged.
          </p>
          <div className="space-y-3">
            <div className="p-4 bg-muted/30 rounded-lg border">
              <div className="flex items-center gap-3 mb-3">
                <Phone className="w-5 h-5 text-[#C9A36A]" />
                <span className="font-medium">SMS Notifications</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Automatically send reminders and updates to contributors who have joined via SMS.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Twilio integration required. Contact support to enable SMS features.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: string;
  onChange: (message: string) => void;
  onCopy: () => void;
}

export const InviteDialog = memo(function InviteDialog({
  open,
  onOpenChange,
  message,
  onChange,
  onCopy,
}: InviteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Craft Your Invite</DialogTitle>
          <DialogDescription>Copy this message to share with friends and family.</DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="invite-message">Your Message</Label>
            <Textarea
              id="invite-message"
              value={message}
              onChange={(e) => onChange(e.target.value)}
              className="min-h-[180px] text-sm"
              placeholder="Enter your invite message..."
              data-testid="textarea-invite-message"
            />
            <p className="text-xs text-muted-foreground">Edit the message above, then copy to share</p>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="outline" onClick={onCopy} data-testid="button-copy-invite">
            <Copy className="w-4 h-4 mr-2" />
            Copy Message
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});
