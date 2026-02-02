"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Sparkles,
  ArrowRight,
  Loader2,
  X,
  Search,
  Zap,
  Clock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useRecents, type RecentItem, type RoutePattern } from "../../hooks/use-recents";

// =============================================================================
// TYPES
// =============================================================================

export interface SearchResult<T extends string = string> {
  type: T;
  id: number | string;
  title: string;
  subtitle: string;
  score: number;
}

export interface QuickAction {
  id: string;
  label: string;
  description: string;
  path: string;
  icon: LucideIcon;
  shortcut?: string;
}

export interface AskAISuggestion {
  text: string;
  description: string;
  icon: LucideIcon;
}

// Unified idle item type
type IdleItem<T extends string> =
  | { kind: "recent"; data: RecentItem<T> }
  | { kind: "suggestion"; data: AskAISuggestion }
  | { kind: "action"; data: QuickAction };

// Section definition for rendering
interface Section<T extends string> {
  key: string;
  label: string;
  icon: LucideIcon;
  iconColor: string;
  labelColor: string;
  items: IdleItem<T>[];
}

export interface CommandPaletteProps<T extends string = string> {
  open: boolean;
  onClose: () => void;
  /** Function to search entities */
  searchFn: (query: string) => Promise<SearchResult<T>[]>;
  /** Score threshold for showing results vs redirecting to AI */
  scoreThreshold?: number;
  /** Path to Ask AI page */
  askAIPath?: string;
  /** Quick actions */
  quickActions?: QuickAction[];
  /** AI suggestions shown in idle state */
  askAISuggestions?: AskAISuggestion[];
  /** Function to get route for a result */
  getResultRoute: (result: { type: T; id: number | string }) => string;
  /** Render function for entity type badge */
  renderTypeBadge?: (type: T) => React.ReactNode;
  /** Color class for entity avatar based on type */
  getTypeColor?: (type: T) => string;
  /** Storage key for recents */
  recentsStorageKey?: string;
  /** Route patterns for automatic tracking */
  routePatterns?: RoutePattern<T>[];
  /** Function to fetch entity details for tracking */
  fetchEntity?: (type: T, id: string) => Promise<{ title: string; subtitle: string } | null>;
}

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

function getInitials(title: string) {
  return title
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function EntityCard<T extends string>({
  result,
  isSelected,
  onClick,
  getTypeColor,
  renderTypeBadge,
}: {
  result: SearchResult<T>;
  isSelected: boolean;
  onClick: () => void;
  getTypeColor?: (type: T) => string;
  renderTypeBadge?: (type: T) => React.ReactNode;
}) {
  const scorePercent = Math.round(result.score * 100);
  const colorClass = getTypeColor?.(result.type) ?? "bg-primary text-primary-foreground";

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-all ${
        isSelected ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-muted/50"
      }`}
    >
      <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-sm font-medium ${colorClass}`}>
        {getInitials(result.title)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate">{result.title}</p>
          {renderTypeBadge?.(result.type)}
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">{result.subtitle}</p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span className="text-xs font-medium text-primary">{scorePercent}% match</span>
        {isSelected && <span className="text-[10px] text-muted-foreground">↵ to select</span>}
      </div>
    </button>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

type PaletteMode = "idle" | "searching" | "results";

export function CommandPalette<T extends string = string>({
  open,
  onClose,
  searchFn,
  scoreThreshold = 0.3,
  askAIPath = "/ask",
  quickActions = [],
  askAISuggestions = [],
  getResultRoute,
  renderTypeBadge,
  getTypeColor,
  recentsStorageKey,
  routePatterns = [],
  fetchEntity,
}: CommandPaletteProps<T>) {
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const { recents, addRecent } = useRecents<T>({ storageKey: recentsStorageKey });

  const [mode, setMode] = useState<PaletteMode>("idle");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult<T>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [modKey, setModKey] = useState("⌘");

  // Build unified sections for idle state
  const sections: Section<T>[] = [];
  if (recents.length > 0) {
    sections.push({
      key: "recent",
      label: "Recent",
      icon: Clock,
      iconColor: "text-muted-foreground",
      labelColor: "text-muted-foreground",
      items: recents.map((r) => ({ kind: "recent" as const, data: r })),
    });
  }
  if (askAISuggestions.length > 0) {
    sections.push({
      key: "suggestions",
      label: "Ask AI",
      icon: Sparkles,
      iconColor: "text-primary",
      labelColor: "text-primary",
      items: askAISuggestions.map((s) => ({ kind: "suggestion" as const, data: s })),
    });
  }
  if (quickActions.length > 0) {
    sections.push({
      key: "actions",
      label: "Quick Actions",
      icon: Zap,
      iconColor: "text-muted-foreground",
      labelColor: "text-muted-foreground",
      items: quickActions.map((a) => ({ kind: "action" as const, data: a })),
    });
  }

  // Flatten all idle items for keyboard navigation
  const allIdleItems = sections.flatMap((s) => s.items);

  // Auto-track route visits
  useEffect(() => {
    if (!fetchEntity || routePatterns.length === 0) return;

    for (const { type, pattern, idGroup = 1 } of routePatterns) {
      const match = pathname.match(pattern);
      if (match?.[idGroup]) {
        const id = match[idGroup];
        fetchEntity(type, id).then((entity) => {
          if (entity) {
            addRecent({ type, id, ...entity });
          }
        });
        break;
      }
    }
  }, [pathname, routePatterns, fetchEntity, addRecent]);

  // Detect platform
  useEffect(() => {
    setModKey(navigator.platform.toLowerCase().includes("mac") ? "⌘" : "Ctrl+");
  }, []);

  // Reset on close/open
  useEffect(() => {
    if (!open) {
      setMode("idle");
      setQuery("");
      setResults([]);
      setError(null);
      setSelectedIndex(0);
    } else {
      inputRef.current?.focus();
    }
  }, [open]);

  // Reset selection on results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [results]);

  const handleSubmit = useCallback(async () => {
    const q = query.trim();
    if (!q) return;

    setMode("searching");
    setError(null);

    try {
      const res = await searchFn(q);
      if (res.length > 0 && (res[0]?.score ?? 0) >= scoreThreshold) {
        setResults(res);
        setMode("results");
      } else {
        router.push(`${askAIPath}?q=${encodeURIComponent(q)}`);
        onClose();
      }
    } catch (err) {
      console.error("Search error:", err);
      setError("Search failed. Please try again.");
      setMode("idle");
    }
  }, [query, searchFn, scoreThreshold, askAIPath, router, onClose]);

  const handleResultSelect = useCallback(
    (result: SearchResult<T>) => {
      addRecent({ type: result.type, id: result.id, title: result.title, subtitle: result.subtitle });
      router.push(getResultRoute(result));
      onClose();
    },
    [router, onClose, addRecent, getResultRoute]
  );

  const handleAskAI = useCallback(
    (text: string) => {
      router.push(`${askAIPath}?q=${encodeURIComponent(text)}`);
      onClose();
    },
    [router, onClose, askAIPath]
  );

  const executeIdleItem = useCallback(
    (item: IdleItem<T>) => {
      if (item.kind === "recent") {
        handleResultSelect({ ...item.data, score: 1 } as SearchResult<T>);
      } else if (item.kind === "suggestion") {
        handleAskAI(item.data.text);
      } else {
        router.push(item.data.path);
        onClose();
      }
    },
    [handleResultSelect, handleAskAI, router, onClose]
  );

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mode === "results") {
          setMode("idle");
          setResults([]);
        } else {
          onClose();
        }
        return;
      }

      // Quick action shortcuts
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        const action = quickActions.find((a) => a.shortcut?.toLowerCase() === e.key.toLowerCase());
        if (action) {
          e.preventDefault();
          router.push(action.path);
          onClose();
          return;
        }
      }

      // In results mode: up to 3 entity results + 1 Ask AI option
      const navigableCount = mode === "results" ? Math.min(results.length, 3) + 1 : !query ? allIdleItems.length : 0;

      if (e.key === "ArrowDown" && navigableCount > 0) {
        e.preventDefault();
        setSelectedIndex((i) => (i < navigableCount - 1 ? i + 1 : 0));
        return;
      }

      if (e.key === "ArrowUp" && navigableCount > 0) {
        e.preventDefault();
        setSelectedIndex((i) => (i > 0 ? i - 1 : navigableCount - 1));
        return;
      }

      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (mode === "results") {
          const maxEntityIndex = Math.min(results.length, 3) - 1;
          if (selectedIndex <= maxEntityIndex && results[selectedIndex]) {
            handleResultSelect(results[selectedIndex]);
          } else {
            // Ask AI option selected
            handleAskAI(query);
          }
        } else if (mode === "idle" && !query && allIdleItems[selectedIndex]) {
          executeIdleItem(allIdleItems[selectedIndex]);
        } else if (mode === "idle" && query.trim()) {
          handleSubmit();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, mode, query, results, selectedIndex, allIdleItems, quickActions, handleResultSelect, handleSubmit, executeIdleItem, onClose, router]);

  if (!open) return null;

  const isLoading = mode === "searching";
  const showIdleContent = mode === "idle" && !query;

  // Calculate which item is selected within each section
  const getItemGlobalIndex = (sectionIndex: number, itemIndex: number) => {
    let idx = 0;
    for (let i = 0; i < sectionIndex; i++) {
      idx += sections[i]?.items.length ?? 0;
    }
    return idx + itemIndex;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center pt-[15vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-background border rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/30">
          <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center shrink-0">
            {isLoading ? (
              <Loader2 className="h-4 w-4 text-primary-foreground animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            )}
          </div>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && mode === "idle") {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Search or press Enter to ask AI..."
            className="flex-1 bg-transparent text-base placeholder:text-muted-foreground focus:outline-none"
            disabled={isLoading}
          />
          {query && (
            <button
              onClick={() => { setQuery(""); setMode("idle"); setResults([]); setError(null); }}
              className="p-1.5 hover:bg-muted rounded-md transition-colors"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="max-h-[55vh] overflow-y-auto">
          {error && (
            <div className="px-5 py-3 bg-destructive/10 border-b border-destructive/20">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {isLoading && (
            <div className="px-5 py-8 flex flex-col items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center">
                <Loader2 className="h-5 w-5 text-primary-foreground animate-spin" />
              </div>
              <p className="text-sm text-muted-foreground">Searching...</p>
            </div>
          )}

          {mode === "results" && results.length > 0 && (
            <div className="p-3 space-y-3">
              {/* Entity Results - limited to 3 */}
              <div>
                <div className="flex items-center gap-2 px-2 py-2 mb-1">
                  <Search className="h-4 w-4 text-primary" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Top Matches
                  </span>
                </div>
                <div className="space-y-1">
                  {results.slice(0, 3).map((result, i) => (
                    <EntityCard
                      key={`${result.type}-${result.id}`}
                      result={result}
                      isSelected={i === selectedIndex}
                      onClick={() => handleResultSelect(result)}
                      getTypeColor={getTypeColor}
                      renderTypeBadge={renderTypeBadge}
                    />
                  ))}
                </div>
              </div>

              {/* Ask AI Option */}
              <div>
                <div className="flex items-center gap-2 px-2 py-2 mb-1">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Or Ask AI
                  </span>
                </div>
                <button
                  onClick={() => handleAskAI(query)}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-all ${
                    selectedIndex === Math.min(results.length, 3)
                      ? "bg-primary/10 ring-1 ring-primary/30"
                      : "hover:bg-muted/50"
                  }`}
                >
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Ask AI: "{query}"</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Get AI-powered insights about this query</p>
                  </div>
                  {selectedIndex === Math.min(results.length, 3) && (
                    <span className="text-[10px] text-muted-foreground">↵ to select</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === "results" && results.length === 0 && (
            <div className="px-5 py-10 text-center">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                <Search className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">No results found</p>
              <p className="text-xs text-muted-foreground mt-1">Try a different search term</p>
            </div>
          )}

          {showIdleContent && (
            <div className="p-4 space-y-6">
              {sections.map((section, sectionIdx) => {
                const SectionIcon = section.icon;
                return (
                  <div key={section.key}>
                    <div className="flex items-center gap-2 px-1 mb-3">
                      <SectionIcon className={`h-4 w-4 ${section.iconColor}`} />
                      <span className={`text-xs font-semibold uppercase tracking-wide ${section.labelColor}`}>
                        {section.label}
                      </span>
                    </div>

                    {section.key === "recent" ? (
                      <div className="space-y-1">
                        {section.items.map((item, i) => {
                          if (item.kind !== "recent") return null;
                          const globalIdx = getItemGlobalIndex(sectionIdx, i);
                          const isSelected = selectedIndex === globalIdx;
                          return (
                            <button
                              key={`${item.data.type}-${item.data.id}`}
                              onClick={() => executeIdleItem(item)}
                              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                                isSelected ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-muted/50"
                              }`}
                            >
                              <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-medium ${
                                getTypeColor?.(item.data.type as T) ?? "bg-primary text-primary-foreground"
                              }`}>
                                {getInitials(item.data.title)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{item.data.title}</p>
                                <p className="text-xs text-muted-foreground truncate">{item.data.subtitle}</p>
                              </div>
                              {renderTypeBadge?.(item.data.type as T)}
                              {isSelected && <span className="text-[10px] text-muted-foreground shrink-0">↵</span>}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {section.items.map((item, i) => {
                          const globalIdx = getItemGlobalIndex(sectionIdx, i);
                          const isSelected = selectedIndex === globalIdx;

                          if (item.kind === "suggestion") {
                            const Icon = item.data.icon;
                            return (
                              <button
                                key={i}
                                onClick={() => executeIdleItem(item)}
                                className={`group flex items-start gap-3 p-3 rounded-xl text-left transition-all border ${
                                  isSelected
                                    ? "bg-primary/10 ring-1 ring-primary/30 border-primary/20"
                                    : "hover:bg-primary/5 border-transparent hover:border-primary/10"
                                }`}
                              >
                                <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  isSelected ? "bg-primary/20" : "bg-primary/10"
                                }`}>
                                  <Icon className="h-4 w-4 text-primary" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium leading-tight line-clamp-2">{item.data.text}</p>
                                  <p className="text-xs text-muted-foreground mt-0.5">{item.data.description}</p>
                                </div>
                              </button>
                            );
                          }

                          if (item.kind === "action") {
                            const Icon = item.data.icon;
                            return (
                              <button
                                key={item.data.id}
                                onClick={() => executeIdleItem(item)}
                                className={`group flex items-center gap-3 p-3 rounded-xl text-left transition-all border ${
                                  isSelected
                                    ? "bg-muted/70 ring-1 ring-border border-border"
                                    : "hover:bg-muted/50 border-transparent hover:border-border"
                                }`}
                              >
                                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                                  <Icon className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium">{item.data.label}</p>
                                  <p className="text-xs text-muted-foreground">{item.data.description}</p>
                                </div>
                                {item.data.shortcut && (
                                  <kbd className={`hidden sm:inline-flex h-5 items-center justify-center rounded border px-1.5 font-mono text-[10px] ${
                                    isSelected ? "bg-background text-foreground" : "bg-muted text-muted-foreground"
                                  }`}>
                                    {modKey}{item.data.shortcut}
                                  </kbd>
                                )}
                              </button>
                            );
                          }
                          return null;
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {mode === "idle" && query.length > 0 && (
            <div className="p-4">
              <div className="flex items-center gap-3 p-4 rounded-xl bg-muted/30 border border-dashed">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <ArrowRight className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Press Enter to search</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Search entities or ask AI</p>
                </div>
                <kbd className="inline-flex h-6 items-center justify-center rounded border bg-background px-2 font-mono text-xs text-muted-foreground">↵</kbd>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-5 py-3 flex items-center justify-between bg-muted/20">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className="inline-flex h-5 items-center justify-center rounded border bg-background px-1.5 font-mono text-[10px]">↵</kbd>
              <span>{mode === "results" ? "Select" : "Search"}</span>
            </span>
            {(mode === "results" || (showIdleContent && allIdleItems.length > 0)) && (
              <span className="flex items-center gap-1.5">
                <kbd className="inline-flex h-5 items-center justify-center rounded border bg-background px-1.5 font-mono text-[10px]">↑↓</kbd>
                <span>Navigate</span>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <kbd className="inline-flex h-5 items-center justify-center rounded border bg-background px-1.5 font-mono text-[10px]">esc</kbd>
              <span>{mode === "results" ? "Back" : "Close"}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-primary">
            <Search className="h-3 w-3" />
            <span className="font-medium">Search</span>
          </div>
        </div>
      </div>
    </div>
  );
}
