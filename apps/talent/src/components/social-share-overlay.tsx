"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import {
  X,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  Linkedin,
  Twitter,
  Briefcase,
} from "lucide-react";
import { generateSocialPosts, type SocialPosts } from "@/actions/analysis";

type Job = {
  jobReqId: number;
  title: string;
  department: string | null;
  jobText: string | null;
};

type SocialShareOverlayProps = {
  job: Job;
  companyName?: string;
  onClose: () => void;
};

const platformConfig = {
  linkedin: {
    icon: Linkedin,
    label: "LinkedIn",
    color: "text-[#0A66C2]",
    bgColor: "bg-[#0A66C2]/10",
    borderColor: "border-[#0A66C2]/30",
  },
  twitter: {
    icon: Twitter,
    label: "Twitter / X",
    color: "text-[#1DA1F2]",
    bgColor: "bg-[#1DA1F2]/10",
    borderColor: "border-[#1DA1F2]/30",
  },
  job_board: {
    icon: Briefcase,
    label: "Job Board",
    color: "text-brand-teal",
    bgColor: "bg-brand-teal/10",
    borderColor: "border-brand-teal/30",
  },
};

export function SocialShareOverlay({
  job,
  companyName,
  onClose,
}: SocialShareOverlayProps) {
  const [posts, setPosts] = useState<SocialPosts | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("linkedin");

  // Escape to close
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  // Prevent body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Load posts on mount
  useEffect(() => {
    if (!posts && !isLoading && job.jobText) {
      loadPosts();
    }
  }, []);

  const loadPosts = useCallback(async () => {
    if (!job.jobText) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await generateSocialPosts({
        title: job.title,
        department: job.department,
        jobText: job.jobText,
        companyName,
      });
      setPosts(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate posts");
    } finally {
      setIsLoading(false);
    }
  }, [job, companyName]);

  const handleCopy = (platform: string, content: string, hashtags: string[]) => {
    const hashtagsText = hashtags.length > 0 ? `\n\n${hashtags.map((h) => `#${h}`).join(" ")}` : "";
    const fullContent = `${content}${hashtagsText}`;
    navigator.clipboard.writeText(fullContent);
    setCopiedPlatform(platform);
    setTimeout(() => setCopiedPlatform(null), 2000);
  };

  const selectedPost = posts?.posts.find((p) => p.platform === selectedPlatform);

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fixed inset-x-4 top-[10%] bottom-[10%] md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-2xl bg-background border rounded-lg shadow-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div>
            <h2 className="font-semibold">Social Share</h2>
            <p className="text-sm text-muted-foreground">{job.title}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex flex-col p-4">
          {!job.jobText ? (
            <div className="flex flex-col items-center justify-center flex-1">
              <AlertCircle className="h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">
                Add a job description to generate social posts
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center flex-1">
              <Loader2 className="h-8 w-8 animate-spin text-brand-teal mb-3" />
              <p className="text-sm text-muted-foreground">Generating social posts...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center flex-1">
              <AlertCircle className="h-8 w-8 text-brand-coral mb-3" />
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={loadPosts}>
                Retry
              </Button>
            </div>
          ) : posts ? (
            <>
              {/* Platform Tabs */}
              <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                {posts.posts.map((post) => {
                  const config = platformConfig[post.platform];
                  const Icon = config.icon;
                  const isSelected = selectedPlatform === post.platform;
                  return (
                    <button
                      key={post.platform}
                      onClick={() => setSelectedPlatform(post.platform)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors shrink-0 ${
                        isSelected
                          ? `${config.bgColor} ${config.borderColor} ${config.color}`
                          : "bg-muted/50 border-transparent hover:bg-muted"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-sm font-medium">{config.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Post Content */}
              {selectedPost && (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {selectedPost.characterCount} chars
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`h-7 text-xs transition-colors ${
                        copiedPlatform === selectedPost.platform
                          ? "text-brand-teal border-brand-teal bg-brand-teal/5"
                          : ""
                      }`}
                      onClick={() =>
                        handleCopy(
                          selectedPost.platform,
                          selectedPost.content,
                          selectedPost.hashtags
                        )
                      }
                    >
                      {copiedPlatform === selectedPost.platform ? (
                        <>
                          <Check className="h-3 w-3 mr-1.5" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 mr-1.5" />
                          Copy Post
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Post Content */}
                  <div className="flex-1 overflow-auto space-y-4">
                    <div className="p-4 rounded-lg border bg-muted/30">
                      <p className="text-sm whitespace-pre-wrap">{selectedPost.content}</p>
                    </div>

                    {/* Hashtags */}
                    {selectedPost.hashtags.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          Hashtags
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {selectedPost.hashtags.map((tag, i) => (
                            <Badge
                              key={i}
                              variant="secondary"
                              className="text-xs cursor-pointer hover:bg-brand-teal/10 hover:text-brand-teal"
                              onClick={() => {
                                navigator.clipboard.writeText(`#${tag}`);
                            }}
                          >
                            #{tag}
                          </Badge>
                        ))}
                        </div>
                      </div>
                    )}

                    {/* Tip */}
                    <div className="p-3 rounded-lg border bg-brand-amber/5 border-brand-amber/20">
                      <p className="text-xs font-medium text-brand-amber mb-1">Pro Tip</p>
                      <p className="text-xs text-muted-foreground">{selectedPost.tips}</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
