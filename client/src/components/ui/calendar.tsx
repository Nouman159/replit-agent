import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

function getHolidayEmoji(date: Date): string | null {
  const month = date.getMonth();
  const day = date.getDate();
  const dayOfWeek = date.getDay();
  const year = date.getFullYear();
  
  // Valentine's Day - Feb 14
  if (month === 1 && day === 14) return "💖";
  
  // Christmas - Dec 25
  if (month === 11 && day === 25) return "🎄";
  
  // Mother's Day - 2nd Sunday of May
  if (month === 4 && dayOfWeek === 0) {
    const firstDayOfMonth = new Date(year, 4, 1).getDay();
    const secondSunday = firstDayOfMonth === 0 ? 8 : 15 - firstDayOfMonth;
    if (day === secondSunday) return "❤️";
  }
  
  // Father's Day - 3rd Sunday of June
  if (month === 5 && dayOfWeek === 0) {
    const firstDayOfMonth = new Date(year, 5, 1).getDay();
    const thirdSunday = firstDayOfMonth === 0 ? 15 : 22 - firstDayOfMonth;
    if (day === thirdSunday) return "💙";
  }
  
  return null;
}

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell:
          "text-muted-foreground rounded-md w-7 sm:w-9 font-normal text-[0.7rem] sm:text-[0.8rem]",
        row: "flex w-full mt-1 sm:mt-2",
        cell: "h-7 w-7 sm:h-9 sm:w-9 text-center text-xs sm:text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
        day: cn(
          buttonVariants({ variant: "ghost" }),
          "h-7 w-7 sm:h-9 sm:w-9 p-0 font-normal text-xs sm:text-sm aria-selected:opacity-100"
        ),
        day_range_end: "day-range-end",
        day_selected:
          "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
        day_today: "border border-foreground/30 text-foreground",
        day_outside:
          "day-outside text-muted-foreground aria-selected:bg-accent/50 aria-selected:text-muted-foreground",
        day_disabled: "text-muted-foreground opacity-50",
        day_range_middle:
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ className, ...props }) => (
          <ChevronLeft className={cn("h-4 w-4", className)} {...props} />
        ),
        IconRight: ({ className, ...props }) => (
          <ChevronRight className={cn("h-4 w-4", className)} {...props} />
        ),
        DayContent: ({ date }) => {
          const emoji = getHolidayEmoji(date);
          return (
            <div className="relative flex items-center justify-center w-full h-full">
              <span>{date.getDate()}</span>
              {emoji && (
                <span className="absolute -top-0.5 -right-0.5 text-[8px] sm:text-[10px] leading-none">
                  {emoji}
                </span>
              )}
            </div>
          );
        },
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
