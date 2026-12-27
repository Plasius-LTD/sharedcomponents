import axe from "axe-core";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Header } from "../src/components/header/Header.js";
import type { SharedComponentsMetadataInput } from "../src/metadata/white-label.js";
import { __resetSharedComponentsAnalyticsClientsForTests } from "../src/analytics/tracker.js";
import { analyticsTrackSpy, resetAnalyticsMocks } from "./analytics-mocks.js";

const fakeMetadata: SharedComponentsMetadataInput = {
  organizationName: "Metadata Org",
  contactEmail: "metadata@example.com",
};

describe("Header", () => {
  afterEach(() => {
    resetAnalyticsMocks();
    __resetSharedComponentsAnalyticsClientsForTests();
    vi.restoreAllMocks();
  });

  it("renders navigation items and custom brand content", () => {
    render(
      <Header
        metadata={fakeMetadata}
        brand={<span>Brand</span>}
        items={[
          { name: "About", url: "/about" },
          { name: "Docs", url: "https://example.com/docs", external: true },
        ]}
      />
    );

    expect(screen.getByText("Brand")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Brand Home" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "About" }).getAttribute("href")).toBe(
      "/about"
    );
    expect(screen.getByRole("link", { name: "Docs" }).getAttribute("target")).toBe(
      "_blank"
    );
  });

  it("keeps translated home navigation available with image-only branding", () => {
    const { rerender } = render(
      <Header items={[]} metadata={fakeMetadata} brand={<img alt="Orbit" src="/logo.svg" />} />
    );
    expect(screen.getByRole("link", { name: "Orbit Home" })).toBeTruthy();
    rerender(<Header items={[]} metadata={fakeMetadata} brand={<img alt="" src="/logo.svg" />} />);
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
  });

  it("supports polished metal appearance and active navigation state", () => {
    const { container } = render(
      <Header
        metadata={fakeMetadata}
        brand={<span>Acme Shell</span>}
        appearance="polishedMetal"
        activeHref="/about"
        items={[
          { name: "About", url: "/about" },
          { name: "Contact", url: "/contact" },
        ]}
      />
    );

    expect(container.querySelector("[class*='polishedMetal']")).toBeTruthy();
    expect(screen.getByText("Acme Shell")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "About" }).getAttribute("aria-current")
    ).toBe("page");
    expect(
      screen.getByRole("link", { name: "Contact" }).getAttribute("aria-current")
    ).toBeNull();
    screen.getByRole("link", { name: "About" }).focus();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "About" }));
  });

  it("opens mobile context menu and executes external link command", () => {
    const openSpy = vi
      .spyOn(window, "open")
      .mockImplementation(() => null as unknown as Window);

    render(
      <Header
        metadata={fakeMetadata}
        items={[{ name: "External", url: "https://example.com", external: true }]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Toggle navigation menu" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "External" }));

    expect(openSpy).toHaveBeenCalledWith(
      "https://example.com",
      "_blank",
      "noopener,noreferrer"
    );
  });

  it("closes the mobile context menu on Escape", () => {
    render(
      <Header
        metadata={fakeMetadata}
        items={[{ name: "Internal", url: "/internal" }]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Toggle navigation menu" }));
    expect(screen.getByRole("menu")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("names and relates the mobile menu and restores its opener on Escape", async () => {
    const { container } = render(
      <Header
        metadata={fakeMetadata}
        items={[{ name: "Internal", url: "/internal" }]}
      />,
    );

    expect(screen.getByRole("link", { name: "Metadata Org Home" })).toBeTruthy();
    const toggle = screen.getByRole("button", {
      name: "Toggle navigation menu",
    });
    expect(toggle.getAttribute("aria-haspopup")).toBe("menu");
    expect(toggle.getAttribute("aria-controls")).toBe("header-mobile-menu");
    toggle.focus();
    fireEvent.click(toggle);

    expect(
      screen.getByRole("menu", { name: "Toggle navigation menu" }),
    ).toBeTruthy();
    expect((await axe.run(container)).violations).toEqual([]);

    fireEvent.keyDown(
      screen.getByRole("menuitem", { name: "Internal" }),
      { key: "Escape" },
    );
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it("runs internal mobile navigation commands", () => {
    render(
      <Header
        metadata={fakeMetadata}
        items={[{ name: "Internal", url: "/internal" }]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Toggle navigation menu" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Internal" }));

    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("requires branding metadata reference", () => {
    expect(() =>
      render(<Header items={[{ name: "About", url: "/about" }]} />)
    ).toThrow(/requires branding metadata/i);
  });

  it("tracks desktop and mobile navigation interactions", () => {
    const metadataWithAnalytics: SharedComponentsMetadataInput = {
      ...fakeMetadata,
      analytics: {
        endpoint: "https://analytics.example.com/collect",
      },
    };

    const openSpy = vi
      .spyOn(window, "open")
      .mockImplementation(() => null as unknown as Window);

    render(
      <Header
        metadata={metadataWithAnalytics}
        items={[
          { name: "About", url: "/about" },
          { name: "Docs", url: "https://example.com/docs", external: true },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("link", { name: "Metadata Org Home" }));
    expect(analyticsTrackSpy).toHaveBeenCalledWith(
      expect.objectContaining({ component: "Header", action: "brand_click", label: "Home" })
    );
    fireEvent.click(screen.getByRole("link", { name: "About" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle navigation menu" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Docs" }));

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(analyticsTrackSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        component: "Header",
        action: "nav_click",
        label: "About",
        variant: "desktop",
      })
    );
    expect(analyticsTrackSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        component: "Header",
        action: "mobile_menu_toggle",
        variant: "open",
      })
    );
    expect(analyticsTrackSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        component: "Header",
        action: "nav_click",
        label: "Docs",
        variant: "mobile",
      })
    );
  });
});
