import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import Sidebar from "../Dashcomponents/Sidebar";

function renderSidebar(activeSection = "home") {
  const onSectionChange = vi.fn();
  render(
    <Sidebar
      activeSection={activeSection}
      onSectionChange={onSectionChange}
    />
  );
  return { onSectionChange };
}

function discoverButton() {
  return screen.getByRole("button", { name: /Discover Music/ });
}

describe("Sidebar", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows a Discover Music navigation button", () => {
    renderSidebar();

    expect(discoverButton()).toBeTruthy();
  });

  it("switches to the discover section when Discover Music is clicked", () => {
    const { onSectionChange } = renderSidebar();

    fireEvent.click(discoverButton());

    expect(onSectionChange).toHaveBeenCalledWith("discover");
  });

  it("marks Discover Music as the current page when it is active", () => {
    renderSidebar("discover");

    expect(discoverButton().getAttribute("aria-current")).toBe("page");
  });

  it("does not mark Discover Music as current when another section is active", () => {
    renderSidebar("home");

    expect(discoverButton().getAttribute("aria-current")).toBeNull();
  });
});
