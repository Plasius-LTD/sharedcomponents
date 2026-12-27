import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmationDialog } from "../src/components/confirmation-dialog/ConfirmationDialog.js";

describe("ConfirmationDialog", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a two-step confirmation challenge and blocks confirm until typed value matches", async () => {
    const onConfirm = vi.fn(async () => {});

    render(
      <ConfirmationDialog
        open={true}
        title="Delete feature flag?"
        description="This action is destructive."
        summaryItems={["Impact A", "Impact B"]}
        challengeLabel='Type "DELETE FEATURE FLAG" to continue'
        challengeValue="DELETE FEATURE FLAG"
        confirmLabel="Delete"
        tone="danger"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole("alertdialog", { name: /delete feature flag/i })).toBeTruthy();
    expect(screen.getByText("Impact A")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const confirmButton = screen.getByRole("button", { name: "Delete" });
    const input = screen.getByLabelText(/Type "DELETE FEATURE FLAG" to continue/i);

    expect(confirmButton.hasAttribute("disabled")).toBe(true);

    fireEvent.change(input, {
      target: {
        value: "delete feature flag",
      },
    });
    expect(confirmButton.hasAttribute("disabled")).toBe(true);

    fireEvent.change(input, {
      target: {
        value: "DELETE FEATURE FLAG",
      },
    });
    expect(confirmButton.hasAttribute("disabled")).toBe(false);

    fireEvent.click(confirmButton);
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  it("supports one-step confirm when no challenge value is provided", async () => {
    const onConfirm = vi.fn(async () => {});

    render(
      <ConfirmationDialog
        open={true}
        title="Archive item?"
        confirmLabel="Archive"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  it("cancels on Escape when dialog is open and not busy", () => {
    const onCancel = vi.fn();

    render(
      <ConfirmationDialog
        open={true}
        title="Confirm action"
        confirmLabel="Confirm"
        onCancel={onCancel}
        onConfirm={vi.fn()}
      />,
    );

    fireEvent.keyDown(window, {
      key: "Escape",
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("ConfirmationDialog keyboard navigation", () => {
  const props = {
    open: true,
    title: "Remove item?",
    confirmLabel: "Remove",
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };

  function tab(from: HTMLElement, to: HTMLElement, shiftKey = false) {
    from.focus();
    expect(fireEvent.keyDown(from, { key: "Tab", shiftKey })).toBe(false);
    expect(document.activeElement).toBe(to);
  }

  it("wraps in both directions and restores focus on actual close and unmount", () => {
    const view = (open: boolean) => (
      <>
        <button>Open</button>
        <ConfirmationDialog {...props} open={open} />
        <button>Outside</button>
      </>
    );
    const { rerender } = render(view(false));
    const opener = screen.getByText("Open");
    opener.focus();
    rerender(view(true));
    const cancel = screen.getByText("Cancel");
    const confirm = screen.getByText("Remove");
    expect(document.activeElement).toBe(cancel);
    tab(cancel, confirm, true);
    tab(confirm, cancel);
    fireEvent.keyDown(cancel, { key: "Escape" });
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(cancel);
    rerender(view(false));
    expect(document.activeElement).toBe(opener);
    const outside = screen.getByText("Outside");
    outside.focus();
    rerender(view(true));
    rerender(<><button>Open</button>{null}<button>Outside</button></>);
    expect(document.activeElement).toBe(outside);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it("wraps around the enabled controls as the challenge changes", () => {
    render(<ConfirmationDialog {...props} challengeValue="REMOVE" />);
    const cancel = screen.getByText("Cancel");
    const next = screen.getByText("Continue");
    tab(cancel, next, true);
    tab(next, cancel);
    fireEvent.click(next);
    const input = screen.getByRole("textbox");
    tab(input, cancel, true);
    tab(cancel, input);
    fireEvent.change(input, { target: { value: "REMOVE" } });
    const confirm = screen.getByText("Remove");
    tab(input, confirm, true);
    tab(confirm, input);
  });

  it("keeps focus while busy and restores Cancel when actions return", () => {
    const onCancel = vi.fn();
    const view = (busy: boolean) => <ConfirmationDialog {...props} onCancel={onCancel} busy={busy} />;
    const { rerender } = render(view(false));
    const dialog = screen.getByRole("alertdialog");
    rerender(view(true));
    expect(document.activeElement).toBe(dialog);
    tab(dialog, dialog);
    tab(dialog, dialog, true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
    rerender(view(false));
    expect(document.activeElement).toBe(screen.getByText("Cancel"));
  });

  it("returns to the invoking region if the opener was removed", () => {
    const view = (open: boolean, removed = false) => (
      <section tabIndex={-1}>
        {!removed && <button>Open</button>}
        <ConfirmationDialog {...props} open={open} />
      </section>
    );
    const { rerender } = render(view(false));
    screen.getByText("Open").focus();
    rerender(view(true));
    rerender(view(true, true));
    rerender(view(false));
    expect(document.activeElement).toBe(screen.getByText("Open").parentElement);
  });
});

describe("ConfirmationDialog pending confirmation", () => {
  it("keeps focus until the host handles a failed submission", async () => {
    const { promise, reject } = Promise.withResolvers<void>();
    const onConfirm = vi.fn(() => promise.catch(() => undefined));
    const onCancel = vi.fn();
    render(<ConfirmationDialog open title="Remove?" confirmLabel="Remove" onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.click(screen.getByText("Remove"));
    expect(document.activeElement).toBe(screen.getByRole("alertdialog"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();
    reject(new Error("Rejected"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
