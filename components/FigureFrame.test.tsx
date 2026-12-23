// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { stepAddress } from "../lib/player/address";
import { type FrameStep, FigureFrame } from "./FigureFrame";

function stepsOf(count: number): FrameStep[] {
  return Array.from({ length: count }, (_, i) => ({ caption: `caption ${i + 1}` }));
}

const renderStep = (s: FrameStep, _p: FrameStep | null, reduced: boolean) => (
  <span data-testid="stage">{`${s.caption}|${reduced}`}</span>
);

/** A frame named `fig` with three steps, unless the test says otherwise. */
function Frame(props: Partial<Parameters<typeof FigureFrame<FrameStep>>[0]>) {
  return <FigureFrame name="fig" title="Building a table" steps={stepsOf(3)} renderStep={renderStep} {...props} />;
}

// jsdom has no scrollIntoView, so each test gets a fresh stand-in that records which figure it was called on.
let scrolls: Mock<(options?: ScrollIntoViewOptions) => void>;
beforeEach(() => {
  scrolls = vi.fn();
  HTMLElement.prototype.scrollIntoView = scrolls;
});

afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

const button = (name: string, root: HTMLElement = document.body) =>
  within(root).getByRole("button", { name }) as HTMLButtonElement;
const caption = (root: HTMLElement = document.body) => root.querySelector("[aria-live]")!;
const stepLabel = (root: HTMLElement = document.body) => caption(root).querySelector("b")!.textContent;

/** Sets the address without the browser announcing it, as a page loaded at that address would have it. */
function loadAt(hash: string) {
  window.history.replaceState(null, "", `/${hash}`);
}

/** Moves the address the way following a link does, announcing it to the page. */
function followLink(hash: string) {
  act(() => {
    window.history.replaceState(null, "", `/${hash}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

describe("FigureFrame", () => {
  it("is a figure named by its title, with its name as its id and its number of steps", () => {
    render(<Frame />);
    const figure = screen.getByRole("figure", { name: "Figure: Building a table" });
    expect(figure.id).toBe("fig");
    expect(figure.getAttribute("data-figure")).toBe("");
    expect(figure.getAttribute("data-steps")).toBe("3");
    expect(figure.getAttribute("tabindex")).toBe("0");
    expect(figure.className).toBe("figure");
    expect(figure.querySelector(".fig-top")!.textContent).toBe("Building a table");
    expect(figure.querySelector(".stage")!.textContent).toBe("caption 1|false");
  });

  it("starts at step 1, with the step number and the first caption, announced politely", () => {
    render(<Frame />);
    const p = caption();
    expect(p.tagName).toBe("P");
    expect(p.className).toBe("cap");
    expect(p.getAttribute("aria-live")).toBe("polite");
    expect(p.firstElementChild!.tagName).toBe("B");
    expect(stepLabel()).toBe("Step 1 of 3");
    expect(p.textContent).toBe("Step 1 of 3caption 1");
  });

  it("shows Back, the step dots and Next, with the arrows hidden from screen readers", () => {
    render(<Frame />);
    const back = button("Back");
    const next = button("Next");
    expect(back.textContent).toBe("◀ Back");
    expect(next.textContent).toBe("Next ▶");
    expect(back.querySelector("[aria-hidden='true']")!.textContent).toBe("◀");
    expect(next.querySelector("[aria-hidden='true']")!.textContent).toBe("▶");
    expect(next.className).toBe("primary");
    expect(back.className).toBe("");
    expect([back.type, next.type]).toEqual(["button", "button"]);
    const ctl = screen.getByRole("figure").querySelector(".ctl")!;
    expect(Array.from(ctl.children).map((el) => el.className)).toEqual(["", "dots", "primary"]);
  });

  it("Next, then Back, move one step each, and the stage and caption follow", () => {
    render(<Frame />);
    fireEvent.click(button("Next"));
    expect(stepLabel()).toBe("Step 2 of 3");
    expect(caption().textContent).toBe("Step 2 of 3caption 2");
    expect(screen.getByTestId("stage").textContent).toBe("caption 2|false");
    fireEvent.click(button("Back"));
    expect(stepLabel()).toBe("Step 1 of 3");
    expect(screen.getByTestId("stage").textContent).toBe("caption 1|false");
  });

  it("at the last step marks Next aria-disabled, and pressing it changes nothing and keeps focus", () => {
    render(<Frame />);
    const next = button("Next");
    next.focus();
    fireEvent.click(next);
    expect(next.getAttribute("aria-disabled")).toBe("false");
    expect(button("Back").getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(next);
    expect(stepLabel()).toBe("Step 3 of 3");
    expect(next.getAttribute("aria-disabled")).toBe("true");
    expect(button("Back").getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(next);
    expect(stepLabel()).toBe("Step 3 of 3");
    expect(next.disabled).toBe(false);
    expect(document.activeElement).toBe(next);
  });

  it("at the first step marks Back aria-disabled, and pressing it changes nothing and keeps focus", () => {
    render(<Frame />);
    const back = button("Back");
    expect(back.getAttribute("aria-disabled")).toBe("true");
    expect(button("Next").getAttribute("aria-disabled")).toBe("false");
    back.focus();
    fireEvent.click(back);
    expect(stepLabel()).toBe("Step 1 of 3");
    expect(back.disabled).toBe(false);
    expect(document.activeElement).toBe(back);
  });

  it("lights the dots up to and including the current step, and hides them from screen readers", () => {
    render(<Frame />);
    const dots = screen.getByRole("figure").querySelector(".dots")!;
    expect(dots.getAttribute("aria-hidden")).toBe("true");
    const reached = () => Array.from(dots.children).map((dot) => [dot.className, dot.getAttribute("data-reached")]);
    expect(reached()).toEqual([["dot", "true"], ["dot", "false"], ["dot", "false"]]);
    fireEvent.click(button("Next"));
    expect(reached()).toEqual([["dot", "true"], ["dot", "true"], ["dot", "false"]]);
    fireEvent.click(button("Next"));
    expect(reached()).toEqual([["dot", "true"], ["dot", "true"], ["dot", "true"]]);
  });

  it("ArrowRight and ArrowLeft on the focused figure move a step, and stop the page scrolling", () => {
    render(<Frame />);
    const figure = screen.getByRole("figure");
    figure.focus();
    expect(fireEvent.keyDown(figure, { key: "ArrowRight" })).toBe(false);
    expect(stepLabel()).toBe("Step 2 of 3");
    expect(fireEvent.keyDown(figure, { key: "ArrowLeft" })).toBe(false);
    expect(stepLabel()).toBe("Step 1 of 3");
  });

  it("the arrow keys also work while a button inside the figure has focus", () => {
    render(<Frame />);
    fireEvent.keyDown(button("Back"), { key: "ArrowRight" });
    expect(stepLabel()).toBe("Step 2 of 3");
    fireEvent.keyDown(button("Next"), { key: "ArrowLeft" });
    expect(stepLabel()).toBe("Step 1 of 3");
  });

  it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])("an arrow pressed with %s held does nothing", (modifier) => {
    render(<Frame />);
    const figure = screen.getByRole("figure");
    fireEvent.click(button("Next"));
    expect(fireEvent.keyDown(figure, { key: "ArrowRight", [modifier]: true })).toBe(true);
    expect(fireEvent.keyDown(figure, { key: "ArrowLeft", [modifier]: true })).toBe(true);
    expect(stepLabel()).toBe("Step 2 of 3");
  });

  it.each(["Home", "End", " ", "Enter", "a"])("the %j key does nothing and is left to the browser", (key) => {
    render(<Frame />);
    fireEvent.click(button("Next"));
    expect(fireEvent.keyDown(screen.getByRole("figure"), { key })).toBe(true);
    expect(stepLabel()).toBe("Step 2 of 3");
  });

  it.each([
    ["a text box", <textarea key="t" aria-label="Field" />],
    ["a text field", <input key="i" aria-label="Field" />],
    ["a list box", <select key="s" aria-label="Field" />],
  ])("leaves keys typed into %s inside the figure to it", (_, field) => {
    render(<Frame code={() => field} />);
    fireEvent.click(button("Show code"));
    expect(fireEvent.keyDown(screen.getByLabelText("Field"), { key: "ArrowRight" })).toBe(true);
    expect(stepLabel()).toBe("Step 1 of 3");
  });

  it("two figures on a page: the arrow keys move only the one that has focus", () => {
    render(
      <>
        <Frame name="first" />
        <Frame name="second" />
      </>,
    );
    const [first, second] = screen.getAllByRole("figure") as [HTMLElement, HTMLElement];
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(stepLabel(first)).toBe("Step 2 of 3");
    expect(stepLabel(second)).toMatch(/^Step 1 of/);
    fireEvent.click(button("Next", second));
    expect(stepLabel(first)).toBe("Step 2 of 3");
    expect(stepLabel(second)).toBe("Step 2 of 3");
  });

  it("renders no Play button, no speed control and no range input", () => {
    render(<Frame />);
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "◀ Back",
      "Next ▶",
    ]);
    expect(screen.queryByRole("button", { name: /play|pause/i })).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByLabelText(/speed/i)).toBeNull();
    expect(document.querySelector("input, select")).toBeNull();
  });

  it("passes the previous step to the drawing, and null on the first", () => {
    const seen: (FrameStep | null)[] = [];
    render(
      <Frame
        renderStep={(s, p) => {
          seen.push(p);
          return <span>{s.caption}</span>;
        }}
      />,
    );
    expect(seen.at(-1)).toBeNull();
    fireEvent.click(button("Next"));
    expect(seen.at(-1)).toEqual({ caption: "caption 1" });
    fireEvent.click(button("Next"));
    expect(seen.at(-1)).toEqual({ caption: "caption 2" });
  });

  describe("the Show code switch", () => {
    it("is absent when the figure has no code", () => {
      render(<Frame />);
      expect(screen.queryByRole("button", { name: "Show code" })).toBeNull();
      expect(document.querySelector(".fig-code")).toBeNull();
    });

    it("is off on load, shows the step's code when pressed, follows the step, and hides it again", () => {
      const code = vi.fn((s: FrameStep) => <span>{`code for ${s.caption}`}</span>);
      render(<Frame code={code} />);
      const show = button("Show code");
      expect(show.type).toBe("button");
      expect(show.className).toBe("switch");
      expect(show.getAttribute("aria-pressed")).toBe("false");
      expect(document.querySelector(".fig-code")).toBeNull();
      expect(code).not.toHaveBeenCalled();

      fireEvent.click(show);
      expect(show.getAttribute("aria-pressed")).toBe("true");
      expect(document.querySelector(".fig-code")!.textContent).toBe("code for caption 1");
      fireEvent.click(button("Next"));
      expect(document.querySelector(".fig-code")!.textContent).toBe("code for caption 2");

      fireEvent.click(show);
      expect(show.getAttribute("aria-pressed")).toBe("false");
      expect(document.querySelector(".fig-code")).toBeNull();
      expect(screen.queryByText(/code for/)).toBeNull();
    });

    it("sits after Next in the controls, with the code below them", () => {
      render(<Frame code={(s) => <span>{s.caption}</span>} />);
      fireEvent.click(button("Show code"));
      const figure = screen.getByRole("figure");
      expect(Array.from(figure.querySelector(".ctl")!.children).map((el) => el.className)).toEqual([
        "",
        "dots",
        "primary",
        "switch",
      ]);
      expect(Array.from(figure.children).map((el) => el.className)).toEqual(["fig-top", "stage", "cap", "ctl", "fig-code"]);
    });
  });

  describe("the link", () => {
    it("is absent unless given", () => {
      render(<Frame />);
      expect(screen.queryByRole("link")).toBeNull();
    });

    it("sits last in the controls, with its text and address", () => {
      render(<Frame code={() => null} link={{ href: "/guides/lucene/1/", text: "Read the part →" }} />);
      const link = screen.getByRole("link", { name: "Read the part →" });
      expect(link.getAttribute("href")).toBe("/guides/lucene/1/");
      expect(link.className).toBe("more");
      expect(link.parentElement!.lastElementChild).toBe(link);
      expect(link.parentElement!.className).toBe("ctl");
    });
  });

  describe("the address", () => {
    it("opens at the step the address names", () => {
      loadAt("#fig-2");
      render(<Frame />);
      expect(stepLabel()).toBe("Step 2 of 3");
      expect(screen.getByTestId("stage").textContent).toBe("caption 2|false");
    });

    it("opens at the last step when the address names it", () => {
      loadAt("#fig-3");
      render(<Frame />);
      expect(stepLabel()).toBe("Step 3 of 3");
      expect(button("Next").getAttribute("aria-disabled")).toBe("true");
    });

    it.each(["#fig-99", "#fig-4", "#fig-0", "#fig-x", "#fig-02", "#fig-", "#fig", "#other-2", "#figure-2", ""])(
      "opens at step 1 for %j",
      (hash) => {
        loadAt(hash);
        render(<Frame />);
        expect(stepLabel()).toBe("Step 1 of 3");
      },
    );

    it("writes nothing before the reader presses anything", () => {
      loadAt("");
      render(<Frame />);
      expect(window.location.hash).toBe("");
      loadAt("#fig-2");
      cleanup();
      render(<Frame />);
      expect(window.location.hash).toBe("#fig-2");
    });

    it("after a press, holds the step's address in place of the old one, so history does not grow", () => {
      render(<Frame />);
      const length = window.history.length;
      fireEvent.click(button("Next"));
      expect(window.location.hash).toBe(stepAddress("fig", 1));
      expect(window.location.hash).toBe("#fig-2");
      fireEvent.keyDown(screen.getByRole("figure"), { key: "ArrowRight" });
      expect(window.location.hash).toBe("#fig-3");
      fireEvent.click(button("Back"));
      expect(window.location.hash).toBe("#fig-2");
      expect(window.history.length).toBe(length);
    });

    it("writes nothing when a press changes nothing", () => {
      render(<Frame />);
      fireEvent.click(button("Back"));
      fireEvent.keyDown(screen.getByRole("figure"), { key: "ArrowLeft" });
      expect(window.location.hash).toBe("");
    });

    it("keeps the history entry's state when it writes the address, and passes the empty unused title", () => {
      window.history.replaceState({ kept: "by the router" }, "", "/");
      const replace = vi.spyOn(window.history, "replaceState");
      render(<Frame />);
      fireEvent.click(button("Next"));
      expect(window.history.state).toEqual({ kept: "by the router" });
      expect(replace.mock.calls).toEqual([[{ kept: "by the router" }, "", "#fig-2"]]);
    });

    it("follows the address to one of its steps, and ignores one that names no step of it", () => {
      render(<Frame />);
      followLink("#fig-3");
      expect(stepLabel()).toBe("Step 3 of 3");
      for (const hash of ["#other-2", "#fig-99", "#fig-0", "#fig-x", ""]) {
        followLink(hash);
        expect(stepLabel()).toBe("Step 3 of 3");
      }
      followLink("#fig-1");
      expect(stepLabel()).toBe("Step 1 of 3");
    });

    it("two figures on a page: an address moves only the figure it names", () => {
      loadAt("#second-2");
      render(
        <>
          <Frame name="first" />
          <Frame name="second" />
        </>,
      );
      const [first, second] = screen.getAllByRole("figure") as [HTMLElement, HTMLElement];
      expect(stepLabel(first)).toBe("Step 1 of 3");
      expect(stepLabel(second)).toBe("Step 2 of 3");
      followLink("#first-3");
      expect(stepLabel(first)).toBe("Step 3 of 3");
      expect(stepLabel(second)).toBe("Step 2 of 3");
    });

    it("follows the address under its new name when its name changes", () => {
      loadAt("#later-2");
      const { rerender } = render(<Frame name="first" />);
      expect(stepLabel()).toBe("Step 1 of 3");
      rerender(<Frame name="later" />);
      expect(stepLabel()).toBe("Step 2 of 3");
      followLink("#later-3");
      expect(stepLabel()).toBe("Step 3 of 3");
      followLink("#first-1");
      expect(stepLabel()).toBe("Step 3 of 3");
    });

    it("reads the address again when its number of steps changes", () => {
      loadAt("#fig-4");
      const { rerender } = render(<Frame steps={stepsOf(3)} />);
      expect(stepLabel()).toBe("Step 1 of 3");
      rerender(<Frame steps={stepsOf(5)} />);
      expect(stepLabel()).toBe("Step 4 of 5");
    });

    describe("brings the figure into view", () => {
      it("once on load, at once and with its top at the top, when the address names one of its steps", () => {
        loadAt("#fig-2");
        render(<Frame />);
        expect(scrolls.mock.calls).toEqual([[{ block: "start", behavior: "instant" }]]);
        expect(scrolls.mock.contexts).toEqual([screen.getByRole("figure")]);
      });

      it("when a followed link names one of its steps", () => {
        render(<Frame />);
        expect(scrolls).not.toHaveBeenCalled();
        followLink("#fig-3");
        expect(scrolls.mock.calls).toEqual([[{ block: "start", behavior: "instant" }]]);
        expect(scrolls.mock.contexts).toEqual([screen.getByRole("figure")]);
      });

      it.each(["#fig-99", "#fig-0", "#fig-x", "#other-2", ""])("never for %j, on load or from a link", (hash) => {
        loadAt(hash);
        render(<Frame />);
        followLink(hash);
        expect(scrolls).not.toHaveBeenCalled();
      });

      it("never when the reader presses Next, Back or an arrow key", () => {
        render(<Frame />);
        fireEvent.click(button("Next"));
        fireEvent.keyDown(screen.getByRole("figure"), { key: "ArrowRight" });
        fireEvent.click(button("Back"));
        fireEvent.keyDown(screen.getByRole("figure"), { key: "ArrowLeft" });
        expect(window.location.hash).toBe("#fig-1");
        expect(scrolls).not.toHaveBeenCalled();
      });

      it("two figures on a page: only the one the address names", () => {
        loadAt("#second-2");
        render(
          <>
            <Frame name="first" />
            <Frame name="second" />
          </>,
        );
        const [first, second] = screen.getAllByRole("figure");
        expect(scrolls.mock.contexts).toEqual([second]);
        followLink("#first-3");
        expect(scrolls.mock.contexts).toEqual([second, first]);
      });
    });

    it("stops following the address when it is removed from the page", () => {
      const remove = vi.spyOn(window, "removeEventListener");
      const { unmount } = render(<Frame />);
      unmount();
      expect(remove).toHaveBeenCalledWith("hashchange", expect.any(Function));
    });
  });

  it("a single-step figure: both buttons aria-disabled, one dot, and nothing moves it", () => {
    render(<Frame steps={stepsOf(1)} />);
    expect(stepLabel()).toBe("Step 1 of 1");
    expect(screen.getByTestId("stage").textContent).toBe("caption 1|false");
    expect(button("Back").getAttribute("aria-disabled")).toBe("true");
    expect(button("Next").getAttribute("aria-disabled")).toBe("true");
    expect(Array.from(document.querySelectorAll(".dots > *")).map((dot) => dot.getAttribute("data-reached"))).toEqual(["true"]);
    fireEvent.click(button("Next"));
    fireEvent.keyDown(screen.getByRole("figure"), { key: "ArrowRight" });
    expect(stepLabel()).toBe("Step 1 of 1");
    expect(window.location.hash).toBe("");
  });

  it("zero steps: an empty frame, without calling renderStep or code", () => {
    const drawing = vi.fn();
    const code = vi.fn();
    render(<Frame steps={[]} renderStep={drawing} code={code} />);
    expect(stepLabel()).toBe("Step 0 of 0");
    expect(caption().textContent).toBe("Step 0 of 0");
    expect(screen.getByRole("figure").getAttribute("data-steps")).toBe("0");
    expect(document.querySelectorAll(".dots > *")).toHaveLength(0);
    expect(button("Back").getAttribute("aria-disabled")).toBe("true");
    expect(button("Next").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button("Show code"));
    fireEvent.click(button("Next"));
    expect(stepLabel()).toBe("Step 0 of 0");
    expect(drawing).not.toHaveBeenCalled();
    expect(code).not.toHaveBeenCalled();
    expect(document.querySelector(".fig-code")).toBeNull();
    expect(screen.getByRole("figure").querySelector(".stage")!.childNodes).toHaveLength(0);
  });

  describe("reduced motion", () => {
    /** A media query list the test can flip, like the browser's when the setting changes. */
    function preference(matches: boolean) {
      const listeners = new Set<() => void>();
      const query = {
        matches,
        flip(to: boolean) {
          query.matches = to;
          for (const listener of listeners) listener();
        },
        listeners,
      };
      vi.stubGlobal("matchMedia", (text: string) => ({
        get matches() {
          return text === "(prefers-reduced-motion: reduce)" && query.matches;
        },
        addEventListener: (type: string, listener: () => void) => type === "change" && listeners.add(listener),
        removeEventListener: (type: string, listener: () => void) => type === "change" && listeners.delete(listener),
      }));
      return query;
    }

    it("is off in a browser without matchMedia", () => {
      render(<Frame />);
      expect(screen.getByTestId("stage").textContent).toBe("caption 1|false");
    });

    it("tells renderStep true when prefers-reduced-motion: reduce matches", () => {
      preference(true);
      render(<Frame />);
      expect(screen.getByTestId("stage").textContent).toBe("caption 1|true");
      fireEvent.click(button("Next"));
      expect(screen.getByTestId("stage").textContent).toBe("caption 2|true");
    });

    it("follows the setting when it changes, and stops listening on unmount", () => {
      const query = preference(false);
      const { unmount } = render(<Frame />);
      expect(screen.getByTestId("stage").textContent).toBe("caption 1|false");
      act(() => query.flip(true));
      expect(screen.getByTestId("stage").textContent).toBe("caption 1|true");
      expect(query.listeners.size).toBe(1);
      unmount();
      expect(query.listeners.size).toBe(0);
    });

    it("renders on the server as off, so the first render in the browser matches", () => {
      preference(true);
      expect(renderToString(<Frame />)).toContain("caption 1|false");
    });
  });
});
