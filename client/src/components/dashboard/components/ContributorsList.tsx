import { useState } from "react";
import { Users, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface ContributorsListProps {
  smsMembers: Array<{ id: string; name: string; phone: string; hasSubmitted: boolean; consentStatus: string }>;
  submissions: Array<{ id: string; contributorName: string; smsMemberId?: string | null }>;
  themeCardBg?: string;
  themeTextPrimary?: string;
  themeTextSecondary?: string;
  themeBodyFont?: string;
  themeAccent?: string;
}

export function ContributorsList({
  smsMembers,
  submissions,
  themeCardBg,
  themeTextPrimary,
  themeTextSecondary,
  themeBodyFont,
  themeAccent,
}: ContributorsListProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const contributors: Array<{
    id: string;
    name: string;
    phone?: string;
    source: "sms" | "link";
    hasSubmitted: boolean;
    consentStatus?: string;
  }> = [];

  const smsSubmitterIds = new Set(
    submissions.filter(s => s.smsMemberId).map(s => s.smsMemberId)
  );

  smsMembers.forEach(member => {
    contributors.push({
      id: member.id,
      name: member.name,
      phone: member.phone,
      source: "sms",
      hasSubmitted: member.hasSubmitted || smsSubmitterIds.has(member.id),
      consentStatus: member.consentStatus,
    });
  });

  submissions
    .filter(s => !s.smsMemberId)
    .forEach(sub => {
      contributors.push({
        id: sub.id,
        name: sub.contributorName,
        source: "link",
        hasSubmitted: true,
      });
    });

  if (contributors.length === 0) {
    return null;
  }

  const maskPhone = (phone: string) => {
    if (phone.length < 4) return "•••";
    return `•••${phone.slice(-4)}`;
  };

  const submittedCount = contributors.filter(c => c.hasSubmitted).length;

  return (
    <div className={`p-4 rounded-xl ${themeCardBg || 'bg-white'} dark:bg-card border border-border/40 transition-colors duration-300`}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between"
        data-testid="button-toggle-contributors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full ${themeCardBg || 'bg-white'} dark:bg-muted flex items-center justify-center ${themeTextSecondary || 'text-muted-foreground'} flex-shrink-0`}>
            <Users className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className={`font-medium ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
              Contributors ({contributors.length})
            </p>
            <p className={`text-sm ${themeTextSecondary || 'text-muted-foreground'} ${themeBodyFont || ''}`}>
              {submittedCount} videos received
            </p>
          </div>
        </div>
        <div className={`${themeTextSecondary || 'text-muted-foreground'}`}>
          {isExpanded ? (
            <ChevronUp className="w-5 h-5" />
          ) : (
            <ChevronDown className="w-5 h-5" />
          )}
        </div>
      </button>
      
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-2 mt-4">
              {contributors.map(contributor => (
                <div 
                  key={contributor.id}
                  className={`flex items-center justify-between py-2 px-3 rounded-lg ${contributor.hasSubmitted ? 'bg-green-50 dark:bg-green-900/20' : 'bg-muted/30'}`}
                  data-testid={`contributor-${contributor.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${contributor.hasSubmitted ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' : 'bg-muted text-muted-foreground'}`}>
                      {contributor.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className={`font-medium text-sm ${themeTextPrimary || 'text-[#0B0B0B]'} dark:text-foreground ${themeBodyFont || ''}`}>
                        {contributor.name}
                      </p>
                      <p className={`text-xs ${themeTextSecondary || 'text-muted-foreground'}`}>
                        {contributor.source === "sms" ? (
                          <>Invited via text {contributor.phone && `· ${maskPhone(contributor.phone)}`}</>
                        ) : (
                          "Joined via link"
                        )}
                      </p>
                    </div>
                  </div>
                  <div>
                    {contributor.hasSubmitted ? (
                      <span className="flex items-center gap-1 text-green-600 dark:text-green-400 text-sm font-medium">
                        <CheckCircle className="w-4 h-4" />
                        Submitted
                      </span>
                    ) : (
                      <span className={`text-sm ${themeTextSecondary || 'text-muted-foreground'}`}>
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
