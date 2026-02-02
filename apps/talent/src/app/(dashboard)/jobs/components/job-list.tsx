"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getJobs } from "@/actions/entities";
import { searchJobs } from "@/actions/search";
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
  Briefcase,
  Building2,
  Brain,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
} from "lucide-react";
import type { Job } from "../types";

export function JobList({
  initialJobs,
}: {
  initialJobs: Job[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isShowingResults, setIsShowingResults] = useState(false);

  const pageSize = 10;

  // Extract selected job ID from pathname
  const selectedJobId = pathname.match(/\/jobs\/(\d+)/)?.[1];

  // Load jobs
  useEffect(() => {
    setJobs(initialJobs);
  }, [initialJobs]);

  // Search handler
  const handleSearch = async () => {
    if (!search.trim()) {
      const data = await getJobs();
      setJobs(data as Job[]);
      setSearchError(null);
      setIsShowingResults(false);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const results = await searchJobs(search, 20);
      const RELEVANCE_THRESHOLD = 0.15;
      const filtered = (results as Job[]).filter(
        (j) => (j._score ?? 0) >= RELEVANCE_THRESHOLD
      );
      setJobs(filtered);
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
    const data = await getJobs();
    setJobs(data as Job[]);
  };

  // Pagination
  const totalJobs = jobs.length;
  const totalPages = Math.ceil(totalJobs / pageSize);
  const offset = page * pageSize;
  const paginatedJobs = jobs.slice(offset, offset + pageSize);
  const canPrevious = page > 0;
  const canNext = page < totalPages - 1;


  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="h-12 w-12 rounded-full gradient-teal-blue flex items-center justify-center animate-pulse mx-auto">
            <Brain className="h-6 w-6 text-white" />
          </div>
          <p className="text-sm text-muted-foreground">Loading jobs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <h1 className="text-base font-semibold">Jobs</h1>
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
                    {jobs.length}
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
                  placeholder="Search jobs..."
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
          <Link href="/jobs/new">
            <Briefcase className="h-3.5 w-3.5 mr-1.5" />
            Add Job
          </Link>
        </Button>
      </div>

      <ScrollArea className="flex-1 min-w-0">
        <div className="px-4 py-3 space-y-3">
          <div className="rounded-md border overflow-hidden overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead className="hidden xl:table-cell">Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedJobs.map((job) => {
                  const initials = (job.title || "?")
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  const isSelected = selectedJobId === String(job.jobReqId);

                  return (
                    <TableRow
                      key={job.jobReqId}
                      onClick={() => router.push(`/jobs/${job.jobReqId}`)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary/10"
                          : "hover:bg-muted/30"
                      }`}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-md bg-brand-coral flex items-center justify-center text-white text-xs font-medium shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">
                                {job.title || "Untitled"}
                              </span>
                              {job._score !== undefined && (() => {
                                const matchLevel = job._score >= 0.6 ? "Strong Fit" : job._score >= 0.35 ? "Good Fit" : "Potential";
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
                              {job.department || "No department"}
                              {" · "}
                              <Badge
                                variant="outline"
                                className={`text-[10px] px-1 py-0 ${
                                  job.status === "open" || job.status === "Open"
                                    ? "text-brand-teal border-brand-teal/30"
                                    : job.status === "closed" || job.status === "Closed"
                                      ? "text-muted-foreground"
                                      : "text-brand-amber border-brand-amber/30"
                                }`}
                              >
                                {job.status || "draft"}
                              </Badge>
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell whitespace-normal">
                        {job.jobText ? (
                          <p className="text-xs text-muted-foreground line-clamp-3">
                            {job.jobText.slice(0, 300)}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground italic">No description</p>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {paginatedJobs.length === 0 && (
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
                          <p>No matching jobs found</p>
                        </div>
                      ) : (
                        "No jobs found"
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

            {totalJobs > pageSize && (
              <div className="flex items-center justify-between px-3 py-2 border-t">
                <p className="text-xs text-muted-foreground">
                  {offset + 1}-{Math.min(offset + pageSize, totalJobs)} of{" "}
                  {totalJobs}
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
