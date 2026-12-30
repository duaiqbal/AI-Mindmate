import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MindMateMark } from "./MindMateMark";
import { MoodShape, MOOD_PATHS, type MoodLevel } from "./MoodShape";
import { QuestionMark } from "./QuestionMark";

describe("brand marks", () => {
  it("five mood shapes have different outlines", () => {
    expect(new Set(Object.values(MOOD_PATHS)).size).toBe(5);
  });

  it("are aria-hidden without a label", () => {
    const { container } = render(
      <>
        <MindMateMark />
        <QuestionMark />
        <MoodShape level={3} />
      </>,
    );
    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(3);
    svgs.forEach((s) => {
      expect(s).toHaveAttribute("aria-hidden", "true");
      expect(s).not.toHaveAttribute("role");
      expect(s).toHaveAttribute("viewBox", "0 0 24 24");
      expect(s).toHaveAttribute("stroke", "currentColor");
      expect(s).toHaveAttribute("stroke-width", "2");
    });
  });

  it("is role=img with a label", () => {
    render(<MoodShape level={5 as MoodLevel} label="Great" />);
    const img = screen.getByRole("img", { name: "Great" });
    expect(img).not.toHaveAttribute("aria-hidden");
  });
});
