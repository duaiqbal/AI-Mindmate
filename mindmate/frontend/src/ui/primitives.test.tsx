import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import i18n from "../i18n";
import * as icons from "./icons";
import { Button } from "./Button";
import { Disclosure } from "./Disclosure";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { Notice, type NoticeTone } from "./Notice";
import { RadioCards } from "./RadioCards";

describe("icons", () => {
  it("exports exactly the approved set", () => {
    const approved = [
      "MessageCircle", "ChartLine", "Bookmark", "Settings", "HandHeart", "Phone", "ExternalLink",
      "ChevronDown", "X", "Check", "Info", "WifiOff", "RefreshCw", "ArrowDown", "Download",
      "Trash2", "Pencil", "LogOut", "Languages", "Lock",
    ];
    expect(Object.keys(icons).sort()).toEqual([...approved].sort());
  });
});

describe("Button", () => {
  it("has a 44px minimum height", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" }).className).toContain("min-h-[44px]");
  });
});

describe("Disclosure", () => {
  it("toggles aria-expanded and renders the panel only when open", () => {
    render(<Disclosure summary="More">Panel text</Disclosure>);
    const btn = screen.getByRole("button", { name: "More" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Panel text")).toBeNull();
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Panel text")).toBeInTheDocument();
    expect(btn.getAttribute("aria-controls")).toBe(screen.getByRole("region").id);
    fireEvent.click(btn);
    expect(screen.queryByText("Panel text")).toBeNull();
  });
});

function DialogHarness({ busy = false, onClose }: { busy?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const inner = useRef<HTMLButtonElement>(null);
  return (
    <div>
      <button onClick={() => setOpen(true)}>Open</button>
      <p>Sibling</p>
      <Dialog
        open={open}
        titleId="t"
        busy={busy}
        initialFocus={inner}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
      >
        <h2 id="t">Title</h2>
        <button>First</button>
        <button ref={inner}>Second</button>
      </Dialog>
    </div>
  );
}

describe("Dialog", () => {
  it("focuses initial element, inerts siblings, closes on Escape, returns focus", () => {
    const { container } = render(<DialogHarness />);
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Title" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
    expect(container).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container).not.toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("");
    expect(opener).toHaveFocus();
  });

  it("does not close on Escape while busy", () => {
    const onClose = vi.fn();
    render(<DialogHarness busy onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("Field", () => {
  it("links label, hint, counter and error", () => {
    render(<Field id="f" label="Note" hint="A hint" error="Too short" maxLength={10} counterFrom={0} value="abc" onChange={() => {}} />);
    const input = screen.getByLabelText("Note");
    const ids = (input.getAttribute("aria-describedby") ?? "").split(" ");
    const text = ids.map((i) => document.getElementById(i)?.textContent);
    expect(text).toEqual(["A hint", "3 of 10 characters", "Too short"]);
    expect(screen.getByRole("alert")).toHaveTextContent("Too short");
  });

  it("writes the counter in the active language", async () => {
    await i18n.changeLanguage("roman_ur");
    try {
      render(<Field id="g" label="Note" maxLength={10} counterFrom={0} value="abc" onChange={() => {}} />);
      expect(screen.getByText("10 mein se 3 huroof")).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage("en");
    }
  });
});

describe("RadioCards", () => {
  it("is a labelled fieldset of native radios", () => {
    function H() {
      const [v, setV] = useState<string | null>("a");
      return <RadioCards name="x" legend="Pick" options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} value={v} onChange={setV} />;
    }
    render(<H />);
    expect(screen.getByRole("group", { name: "Pick" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.every((r) => r.type === "radio")).toBe(true);
    expect(radios[0]).toBeChecked();
    fireEvent.click(radios[1]);
    expect(radios[1]).toBeChecked();
    expect(radios[1].closest("label")?.querySelector("svg")).not.toBeNull();
    expect(radios[0].closest("label")?.querySelector("svg")).toBeNull();
  });
});

describe("Notice", () => {
  it.each<NoticeTone>(["info", "success", "error", "quiet"])("shows an icon and text for %s", (tone) => {
    const { container } = render(<Notice tone={tone}>Message</Notice>);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Message")).toBeInTheDocument();
  });
});
