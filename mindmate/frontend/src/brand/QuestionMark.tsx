import { MarkFrame, type MarkProps } from "./MarkFrame";

export function QuestionMark(props: MarkProps) {
  return (
    <MarkFrame {...props}>
      <circle cx={12} cy={12} r={9} />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" />
      <circle cx={12} cy={16.8} r={1} fill="currentColor" stroke="none" />
    </MarkFrame>
  );
}
