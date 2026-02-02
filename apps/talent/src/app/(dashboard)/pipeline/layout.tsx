import { PipelineBoard } from "./components/pipeline-board";

export default function PipelineLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full">
      <PipelineBoard />
      {children}
    </div>
  );
}
