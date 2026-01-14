import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trash2, Plus } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { useDashboard, OCCASION_OPTIONS, PREDEFINED_PROMPTS } from "./DashboardContext";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function DashboardDialogs() {
  const {
    project,
    projectId,
    updateProject,
    debouncedSave,
    editRecipientOpen,
    setEditRecipientOpen,
    editRecipientValue,
    setEditRecipientValue,
    editOccasionOpen,
    setEditOccasionOpen,
    editOccasionValue,
    setEditOccasionValue,
    editDeadlineOpen,
    setEditDeadlineOpen,
    editDeadlineValue,
    setEditDeadlineValue,
    editMessageOpen,
    setEditMessageOpen,
    editMessageValue,
    setEditMessageValue,
    editPromptsOpen,
    setEditPromptsOpen,
    selectedPrompts,
    setSelectedPrompts,
    customPromptInput,
    setCustomPromptInput,
    deleteClipId,
    setDeleteClipId,
    deleteSubmission,
  } = useDashboard();
  
  const { toast } = useToast();

  const personalizePrompt = (prompt: string) => {
    const firstName = project?.recipientFullName?.split(" ")[0] || "them";
    if (firstName === "them") return prompt;
    return prompt
      .replace(/\bthem\b/gi, firstName)
      .replace(/\bthey\b/gi, firstName)
      .replace(/\btheir\b/gi, `${firstName}'s`);
  };

  return (
    <>
      {/* Edit Recipient Dialog */}
      <Dialog open={editRecipientOpen} onOpenChange={setEditRecipientOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Recipient Name</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="recipient-name">Who is this gift for?</Label>
            <Input
              id="recipient-name"
              value={editRecipientValue}
              onChange={(e) => {
                setEditRecipientValue(e.target.value);
                debouncedSave({ recipientFullName: e.target.value });
              }}
              placeholder="Enter recipient's name"
              className="mt-2"
              data-testid="input-edit-recipient"
            />
            <p className="text-xs text-muted-foreground mt-2">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRecipientOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Occasion Dialog */}
      <Dialog open={editOccasionOpen} onOpenChange={setEditOccasionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Occasion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label>What's the occasion?</Label>
            <Select 
              value={editOccasionValue} 
              onValueChange={(value) => {
                setEditOccasionValue(value);
                updateProject.mutate({ occasionType: value });
              }}
            >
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
            <Button variant="outline" onClick={() => setEditOccasionOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Deadline Dialog */}
      <Dialog open={editDeadlineOpen} onOpenChange={setEditDeadlineOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Delivery Deadline</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label>When do you need this gift by?</Label>
            <div className="mt-2 flex justify-center">
              <Calendar
                mode="single"
                selected={editDeadlineValue}
                onSelect={(date) => {
                  setEditDeadlineValue(date);
                  if (date) {
                    updateProject.mutate({ deliveryDeadline: date.toISOString() });
                  }
                }}
                disabled={(date) => date < startOfDay(new Date())}
                className="rounded-md border"
                data-testid="calendar-deadline"
              />
            </div>
            {editDeadlineValue && (
              <p className="text-center text-sm text-muted-foreground mt-2">
                Selected: {format(editDeadlineValue, "MMMM d, yyyy")}
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-2 text-center">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDeadlineOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Message Dialog */}
      <Dialog open={editMessageOpen} onOpenChange={setEditMessageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Why are we making this video?</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="message">Share the reason with contributors</Label>
            <Textarea
              id="message"
              value={editMessageValue}
              onChange={(e) => {
                setEditMessageValue(e.target.value);
                debouncedSave({ message: e.target.value });
              }}
              placeholder="e.g., We're celebrating Mom's 60th birthday and want to surprise her with video messages from family and friends!"
              className="mt-2 min-h-[100px]"
              data-testid="input-edit-message"
            />
            <p className="text-xs text-muted-foreground mt-2">Changes save automatically</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMessageOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Clip Confirmation Dialog */}
      <Dialog open={!!deleteClipId} onOpenChange={(open) => !open && setDeleteClipId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this clip?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            This will permanently remove the clip from your project. This action cannot be undone.
          </p>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setDeleteClipId(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteClipId && deleteSubmission.mutate(deleteClipId)}
              disabled={deleteSubmission.isPending}
              data-testid="button-confirm-delete-clip"
            >
              {deleteSubmission.isPending ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-1" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Prompts Dialog - Multi-select */}
      <Dialog open={editPromptsOpen} onOpenChange={setEditPromptsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Select Prompt Questions</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              Choose questions to guide contributors on what to say. Select multiple options.
            </p>
            <div className="space-y-2">
              {PREDEFINED_PROMPTS.map((prompt) => (
                <div 
                  key={prompt}
                  className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedPrompts.includes(prompt) 
                      ? 'border-[#C9A36A] bg-[#C9A36A]/10' 
                      : 'border-border hover:border-[#C9A36A]/50'
                  }`}
                  onClick={() => {
                    if (selectedPrompts.includes(prompt)) {
                      setSelectedPrompts(selectedPrompts.filter(p => p !== prompt));
                    } else {
                      setSelectedPrompts([...selectedPrompts, prompt]);
                    }
                  }}
                  data-testid={`prompt-option-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                >
                  <Checkbox 
                    checked={selectedPrompts.includes(prompt)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedPrompts([...selectedPrompts, prompt]);
                      } else {
                        setSelectedPrompts(selectedPrompts.filter(p => p !== prompt));
                      }
                    }}
                  />
                  <span className="text-sm">{personalizePrompt(prompt)}</span>
                </div>
              ))}
              
              {/* Custom prompts that were added */}
              {selectedPrompts.filter(p => !PREDEFINED_PROMPTS.includes(p)).map((prompt) => (
                <div 
                  key={prompt}
                  className="flex items-center gap-3 p-3 rounded-lg border-2 border-[#C9A36A] bg-[#C9A36A]/10 cursor-pointer transition-all"
                  onClick={() => setSelectedPrompts(selectedPrompts.filter(p => p !== prompt))}
                  data-testid={`prompt-option-custom-${prompt.replace(/\s+/g, '-').toLowerCase()}`}
                >
                  <Checkbox checked={true} onCheckedChange={() => setSelectedPrompts(selectedPrompts.filter(p => p !== prompt))} />
                  <span className="text-sm">{personalizePrompt(prompt)}</span>
                  <Badge variant="secondary" className="text-xs ml-auto">Custom</Badge>
                </div>
              ))}
              
              {/* Create your own... */}
              <div className="pt-2 border-t border-border/50">
                <p className="text-xs text-muted-foreground mb-2">Create your own...</p>
                <div className="flex gap-2">
                  <Input
                    placeholder="Write a custom prompt"
                    value={customPromptInput}
                    onChange={(e) => setCustomPromptInput(e.target.value)}
                    className="flex-1 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customPromptInput.trim()) {
                        e.preventDefault();
                        if (!selectedPrompts.includes(customPromptInput.trim())) {
                          setSelectedPrompts([...selectedPrompts, customPromptInput.trim()]);
                        }
                        setCustomPromptInput("");
                      }
                    }}
                    data-testid="input-custom-prompt"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (customPromptInput.trim() && !selectedPrompts.includes(customPromptInput.trim())) {
                        setSelectedPrompts([...selectedPrompts, customPromptInput.trim()]);
                        setCustomPromptInput("");
                      }
                    }}
                    disabled={!customPromptInput.trim()}
                    data-testid="button-add-custom-prompt"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
            {selectedPrompts.length > 0 && (
              <p className="text-sm text-[#C9A36A] mt-3 font-medium">
                {selectedPrompts.length} prompt{selectedPrompts.length !== 1 ? 's' : ''} selected
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPromptsOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                const promptQuestions = selectedPrompts.map((q, i) => ({
                  id: `prompt-${i}`,
                  question: q,
                  order: i + 1
                }));
                await apiRequest("PATCH", `/api/projects/${projectId}`, { promptQuestions });
                queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
                setEditPromptsOpen(false);
                toast({ title: "Prompts saved!" });
              }}
              className="bg-[#C9A36A] hover:bg-[#C9A36A]/90 text-white"
              data-testid="button-save-prompts"
            >
              Save Prompts
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
