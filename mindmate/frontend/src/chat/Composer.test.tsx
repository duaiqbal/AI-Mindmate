import { fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "../i18n";
import { Composer, MAX_CHARS } from "./Composer";

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

function Harness({
  sending = false,
  initial = "",
  onSend,
}: {
  sending?: boolean;
  initial?: string;
  onSend: () => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <Composer value={value} onChange={setValue} onSend={onSend} sending={sending} inputRef={createRef()} />
  );
}

describe("Composer", () => {
  it("labels the textarea and names the Send button", () => {
    render(<Harness onSend={() => {}} />);
    expect(screen.getByRole("textbox", { name: "Your message" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("Enter sends; Shift+Enter does not", () => {
    const onSend = vi.fn();
    render(<Harness initial="hello" onSend={onSend} />);
    const box = screen.getByRole("textbox");
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("does not send while an IME composition is active", () => {
    const onSend = vi.fn();
    render(<Harness initial="hello" onSend={onSend} />);
    const box = screen.getByRole("textbox");
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    fireEvent.keyDown(box, { key: "Enter", keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("shows the counter only near the limit", () => {
    const { rerender } = render(<Harness initial={"a".repeat(100)} onSend={() => {}} />);
    expect(screen.queryByText(/of 4,000 characters/)).not.toBeInTheDocument();
    rerender(<Harness key="near" initial={"a".repeat(3612)} onSend={() => {}} />);
    expect(screen.getByText("3,612 of 4,000 characters")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-describedby", "chat-counter");
  });

  it("cannot exceed 4000 characters", () => {
    render(<Harness onSend={() => {}} />);
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "x".repeat(MAX_CHARS + 50) } });
    expect(box).toHaveValue("x".repeat(MAX_CHARS));
  });

  it("is read-only with Send disabled while sending, and Enter does nothing", () => {
    const onSend = vi.fn();
    render(<Harness sending initial="hello" onSend={onSend} />);
    const box = screen.getByRole("textbox");
    expect(box).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("adds a newline instead of sending on a coarse pointer", () => {
    const onSend = vi.fn();
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("coarse") })) as typeof window.matchMedia;
    try {
      render(<Harness initial="hello" onSend={onSend} />);
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
      expect(onSend).not.toHaveBeenCalled();
    } finally {
      window.matchMedia = original;
    }
  });
});
