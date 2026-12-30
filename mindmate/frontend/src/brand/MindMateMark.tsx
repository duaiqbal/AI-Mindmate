import { MarkFrame, type MarkProps } from "./MarkFrame";

export function MindMateMark(props: MarkProps) {
  return (
    <MarkFrame {...props}>
      <path d="M7 18V12.5a3 3 0 0 1 6 0V18M13 12.5a3 3 0 0 1 6 0V18" />
      <circle cx={3.5} cy={9} r={1.25} fill="currentColor" stroke="none" />
    </MarkFrame>
  );
}
