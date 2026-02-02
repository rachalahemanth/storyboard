"use client";

import { type LucideIcon } from "lucide-react";
import { Badge } from "@repo/ui/components/ui/badge";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@repo/ui/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { useContainerWidth, type Breakpoint } from "@/hooks/use-container-width";

export interface Tab {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
}

interface ResponsiveTabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
}

/**
 * Responsive tabs component with three rendering modes:
 * - Desktop: Full labels with icons
 * - Tablet: Icon-only buttons with tooltips + badge overlay
 * - Mobile: Dropdown selector
 */
export function ResponsiveTabs({ tabs, activeTab, onTabChange }: ResponsiveTabsProps) {
  const { ref, breakpoint } = useContainerWidth();

  return (
    <div ref={ref} className="flex border-b">
      {breakpoint === "mobile" ? (
        <MobileTabs tabs={tabs} activeTab={activeTab} onTabChange={onTabChange} />
      ) : breakpoint === "tablet" ? (
        <TabletTabs tabs={tabs} activeTab={activeTab} onTabChange={onTabChange} />
      ) : (
        <DesktopTabs tabs={tabs} activeTab={activeTab} onTabChange={onTabChange} />
      )}
    </div>
  );
}

// Desktop: Full labels with icons (current look)
function DesktopTabs({ tabs, activeTab, onTabChange }: ResponsiveTabsProps) {
  return (
    <>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === tab.id
              ? "border-brand-teal text-brand-teal"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => onTabChange(tab.id)}
        >
          <tab.icon className="h-3.5 w-3.5" />
          {tab.label}
          {tab.count !== undefined && tab.count > 0 && (
            <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
              {tab.count}
            </Badge>
          )}
        </button>
      ))}
    </>
  );
}

// Tablet: Icon-only buttons with tooltips + badge overlay
function TabletTabs({ tabs, activeTab, onTabChange }: ResponsiveTabsProps) {
  return (
    <>
      {tabs.map((tab) => (
        <Tooltip key={tab.id}>
          <TooltipTrigger asChild>
            <button
              className={`relative flex items-center justify-center px-3 py-2 border-b-2 transition-colors ${
                activeTab === tab.id
                  ? "border-brand-teal text-brand-teal"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => onTabChange(tab.id)}
            >
              <tab.icon className="h-4 w-4" />
              {tab.count !== undefined && tab.count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-teal text-[10px] font-medium text-white">
                  {tab.count > 9 ? "9+" : tab.count}
                </span>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={4}>
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && ` (${tab.count})`}
          </TooltipContent>
        </Tooltip>
      ))}
    </>
  );
}

// Mobile: Dropdown selector
function MobileTabs({ tabs, activeTab, onTabChange }: ResponsiveTabsProps) {
  const activeTabData = tabs.find((t) => t.id === activeTab);

  return (
    <div className="flex-1 py-1.5">
      <Select value={activeTab} onValueChange={onTabChange}>
        <SelectTrigger className="w-full h-8 text-sm">
          <SelectValue>
            {activeTabData && (
              <span className="flex items-center gap-2">
                <activeTabData.icon className="h-3.5 w-3.5" />
                {activeTabData.label}
                {activeTabData.count !== undefined && activeTabData.count > 0 && (
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">
                    {activeTabData.count}
                  </Badge>
                )}
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {tabs.map((tab) => (
            <SelectItem key={tab.id} value={tab.id}>
              <span className="flex items-center gap-2">
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                    {tab.count}
                  </Badge>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
