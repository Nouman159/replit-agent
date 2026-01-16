import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";

interface PackageOptionProps {
  selected: boolean;
  onClick: () => void;
  title: string;
  price: string;
  description: string;
  popular?: boolean;
  testId: string;
}

export function PackageOption({
  selected,
  onClick,
  title,
  price,
  description,
  popular,
  testId,
}: PackageOptionProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
        selected 
          ? "border-[#C9A36A] bg-[#C9A36A]/5" 
          : "border-border hover:border-[#C9A36A]/50"
      }`}
      data-testid={testId}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#0B0B0B] dark:text-foreground">{title}</span>
          {popular && (
            <Badge className="bg-[#C9A36A] text-white text-xs h-5">Popular</Badge>
          )}
        </div>
        {selected && <Check className="w-5 h-5 text-[#C9A36A]" />}
      </div>
      <p className="text-lg font-bold text-[#0B0B0B] dark:text-foreground">{price}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
    </button>
  );
}
