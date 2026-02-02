"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getCandidates } from "@/actions/entities";
import { searchCandidates } from "@/actions/search";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/ui/table";
import {
  Users,
  Brain,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
} from "lucide-react";
import type { Candidate } from "../types";

export function CandidateList({
  initialCandidates,
}: {
  initialCandidates: Candidate[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isShowingResults, setIsShowingResults] = useState(false);

  const pageSize = 10;

  // Extract selected candidate ID from pathname
  const selectedCandidateId = pathname.match(/\/candidates\/(\d+)/)?.[1];

  // Load candidates
  useEffect(() => {
    setCandidates(initialCandidates);
  }, [initialCandidates]);

  // Search handler
  const handleSearch = async () => {
    if (!search.trim()) {
      const data = await getCandidates();
      setCandidates(data as Candidate[]);
      setSearchError(null);
      setIsShowingResults(false);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const results = await searchCandidates(search, 20);
      const RELEVANCE_THRESHOLD = 0.15;
      const filtered = (results as Candidate[]).filter(
        (c) => (c._score ?? 0) >= RELEVANCE_THRESHOLD
      );
      setCandidates(filtered);
      setIsShowingResults(true);
    } catch (err) {
      console.error("Search error:", err);
      setSearchError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = async () => {
    setSearch("");
    setSearchError(null);
    setIsShowingResults(false);
    const data = await getCandidates();
    setCandidates(data as Candidate[]);
  };

  // Pagination
  const totalCandidates = candidates.length;
  const totalPages = Math.ceil(totalCandidates / pageSize);
  const offset = page * pageSize;
  const paginatedCandidates = candidates.slice(offset, offset + pageSize);
  const canPrevious = page > 0;
  const canNext = page < totalPages - 1;


  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="h-12 w-12 rounded-full gradient-teal-blue flex items-center justify-center animate-pulse mx-auto">
            <Brain className="h-6 w-6 text-white" />
          </div>
          <p className="text-sm text-muted-foreground">Loading candidates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <h1 className="text-base font-semibold">Candidates</h1>
          </div>
          <div className="relative flex items-center">
            {isSearching ? (
              <Loader2 className="absolute left-2.5 h-3.5 w-3.5 text-brand-teal animate-spin z-10" />
            ) : (
              <Sparkles className="absolute left-2.5 h-3.5 w-3.5 text-brand-teal z-10" />
            )}
            {isShowingResults && !isSearching ? (
              <div className="flex items-center w-64 h-9 rounded-md border border-input bg-background px-2 pl-8 gap-2">
                <input
                  placeholder="Refine search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSearch();
                  }}
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                <Badge
                  variant="secondary"
                  className="flex items-center gap-1 px-2 py-0.5 bg-brand-teal/10 shrink-0"
                >
                  <Sparkles className="h-3 w-3 text-brand-teal" />
                  <span className="text-xs text-brand-teal">
                    {candidates.length}
                  </span>
                  <button
                    onClick={handleClearSearch}
                    className="ml-0.5 hover:bg-brand-teal/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3 text-brand-teal" />
                  </button>
                </Badge>
              </div>
            ) : (
              <>
                <Input
                  placeholder="Search candidates..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSearch();
                  }}
                  className="w-64 pl-8 h-9 text-sm"
                />
                {search && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 h-7 w-7"
                    onClick={handleClearSearch}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        <Button size="sm" variant="outline" className="h-9" asChild>
          <Link href="/candidates/new">
            <Users className="h-3.5 w-3.5 mr-1.5" />
            Add Candidate
          </Link>
        </Button>
      </div>

      <ScrollArea className="flex-1 min-w-0">
        <div className="px-4 py-3 space-y-3">
          <div className="rounded-md border overflow-hidden overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead className="hidden xl:table-cell">Resume</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedCandidates.map((candidate) => {
                  const initials = (candidate.name || "?")
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  const isSelected =
                    selectedCandidateId === String(candidate.candidateId);

                  return (
                    <TableRow
                      key={candidate.candidateId}
                      onClick={() => router.push(`/candidates/${candidate.candidateId}`)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary/10"
                          : "hover:bg-muted/30"
                      }`}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-full gradient-teal-blue flex items-center justify-center text-white text-xs font-medium shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">
                                {candidate.name || "Unknown"}
                              </span>
                              {candidate._score !== undefined && (() => {
                                const matchLevel = candidate._score >= 0.6 ? "Strong Fit" : candidate._score >= 0.35 ? "Good Fit" : "Potential";
                                return (
                                  <Badge
                                    variant="secondary"
                                    className={`text-xs px-1.5 py-0 ${
                                      matchLevel === "Strong Fit"
                                        ? "bg-brand-teal/10 text-brand-teal"
                                        : matchLevel === "Good Fit"
                                          ? "bg-brand-amber/10 text-brand-amber"
                                          : "bg-muted text-muted-foreground"
                                    }`}
                                  >
                                    {matchLevel}
                                  </Badge>
                                );
                              })()}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {candidate.email}
                              {candidate.phone && ` · ${candidate.phone}`}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell whitespace-normal">
                        {candidate.resumeText ? (
                          <p className="text-xs text-muted-foreground line-clamp-3">
                            {candidate.resumeText.slice(0, 300)}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground italic">No resume</p>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {paginatedCandidates.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={2}
                      className="text-center py-8 text-muted-foreground"
                    >
                      {searchError ? (
                        <div className="space-y-1">
                          <p>Search error</p>
                          <p className="text-xs text-brand-coral">
                            {searchError}
                          </p>
                        </div>
                      ) : isShowingResults && !isSearching ? (
                        <div className="space-y-1">
                          <Sparkles className="h-6 w-6 mx-auto text-muted-foreground/50" />
                          <p>No matching candidates found</p>
                        </div>
                      ) : (
                        "No candidates found"
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

            {totalCandidates > pageSize && (
              <div className="flex items-center justify-between px-3 py-2 border-t">
                <p className="text-xs text-muted-foreground">
                  {offset + 1}-{Math.min(offset + pageSize, totalCandidates)} of{" "}
                  {totalCandidates}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setPage(0)}
                    disabled={!canPrevious}
                  >
                    <ChevronsLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setPage((p) => p - 1)}
                    disabled={!canPrevious}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <span className="px-2 text-xs text-muted-foreground">
                    {page + 1} / {totalPages}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!canNext}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setPage(totalPages - 1)}
                    disabled={!canNext}
                  >
                    <ChevronsRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
