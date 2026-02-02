/**
 * TA Vertical - Chat Component Registry
 *
 * Maps tool names to components for inline chat rendering.
 */

import type { ComponentType } from "react";
import type { ToolComponentProps } from "@/lib/vertical-components";
import {
  CandidateCard,
  CandidateCards,
  JobSummaryCard,
  InterviewSlots,
  ActionConfirmation,
} from "./components/chat-tool-cards";

// Wrapper to adapt chat-tool-cards to ToolComponentProps interface
function wrapComponent<P>(
  Component: ComponentType<P>,
  dataMapper: (data: any) => P
): ComponentType<ToolComponentProps> {
  return function WrappedComponent({ data }: ToolComponentProps) {
    const props = dataMapper(data);
    return <Component {...props} />;
  };
}

export const chatComponents: Record<string, ComponentType<ToolComponentProps>> = {
  // Candidate tools - matches tool_{entity}_{action} pattern
  tool_candidates_query: wrapComponent(CandidateCards, (data) => ({
    candidates: data?.rows || data?.candidates || data,
  })),
  tool_candidates_select: wrapComponent(CandidateCards, (data) => ({
    candidates: data?.rows || data?.candidates || data,
  })),

  // Job tools
  tool_jobs_query: wrapComponent(JobSummaryCard, (data) => ({
    ...(data?.rows?.[0] || data),
  })),
  tool_jobs_select: wrapComponent(JobSummaryCard, (data) => ({
    ...(data?.rows?.[0] || data),
  })),

  // Interview tools
  get_interview_slots: wrapComponent(InterviewSlots, (data) => ({
    candidateName: data?.candidateName,
    slots: data?.slots,
  })),

  // Action confirmations
  tool_candidates_update: wrapComponent(ActionConfirmation, (data) => ({
    action: "updated",
    name: data?.name || data?.candidateName,
    nextSteps: data?.nextSteps || [],
  })),
  tool_candidates_insert: wrapComponent(ActionConfirmation, (data) => ({
    action: "added",
    name: data?.name || data?.candidateName,
    nextSteps: [],
  })),

  // Legacy names for compatibility
  find_candidates: wrapComponent(CandidateCards, (data) => ({
    candidates: data?.candidates || data,
  })),
  get_candidate: wrapComponent(CandidateCard, (data) => data),
};
