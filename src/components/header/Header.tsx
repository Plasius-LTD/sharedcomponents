import { useInteractionMarkers } from "../../analytics/interaction-markers.js";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useI18n } from "@plasius/translations";
import { ContextMenu } from "../context-menu/index.js";
import type { SharedComponentsMetadataInput } from "../../metadata/white-label.js";
import { useSharedComponentsBrandingMetadata } from "../../metadata/provider.js";
import { trackSharedComponentsInteraction } from "../../analytics/tracker.js";
import {
  createSharedComponentTranslationResolver,
  sharedComponentTranslationKeys,
} from "../../i18n.js";
import styles from "./Header.module.css";

export interface HeaderNavItem {
  name: string;
  url: string;
  folder?: string;
  external?: boolean;
}

export type HeaderAppearance = "default" | "polishedMetal";

export interface HeaderProps {
  items: HeaderNavItem[];
  metadata?: SharedComponentsMetadataInput;
  brand?: ReactNode;
  homeHref?: string;
  profileSlot?: ReactNode;
  appearance?: HeaderAppearance;
  activeHref?: string;
  className?: string;
  onNavigate?: (
    item: HeaderNavItem,
    href: string,
    event: MouseEvent<HTMLAnchorElement>
  ) => void;
}

function resolveHref(item: HeaderNavItem): string {
  if (item.folder) {
    return `/${item.folder}/${item.url}`;
  }
  return item.url;
}

export function Header({
  items,
  metadata,
  brand,
  homeHref = "/",
  profileSlot,
  appearance = "default",
  activeHref,
  className,
  onNavigate,
}: HeaderProps) {
  const markers = useInteractionMarkers();
  const { t } = useI18n();
  const translate = createSharedComponentTranslationResolver(t);
  const resolvedMetadata = useSharedComponentsBrandingMetadata("Header", metadata);
  const mobileMenuToggleRef = useRef<HTMLButtonElement | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(
    null
  );
  const primaryNavigationLabel = translate(
    sharedComponentTranslationKeys.header.primaryNavigation
  );
  const brandId = useId();
  const homeLabel = translate(sharedComponentTranslationKeys.header.home);
  const toggleMenuLabel = translate(sharedComponentTranslationKeys.header.toggleMenu);

  const links = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        href: resolveHref(item),
      })),
    [items]
  );

  const menuOpen = menuPosition !== null;
  const headerClasses = [
    styles.header,
    appearance === "polishedMetal" ? styles.polishedMetal : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const closeMenu = () => setMenuPosition(null);
  const closeMenuAndRestoreFocus = () => {
    closeMenu();
    mobileMenuToggleRef.current?.focus();
  };

  const trackInteraction = (
    action: string,
    details?: {
      label?: string;
      href?: string;
      variant?: string;
      context?: Record<string, unknown>;
    }
  ) => {
    if (markers) return;
    trackSharedComponentsInteraction(resolvedMetadata, {
      component: "Header",
      action,
      label: details?.label,
      href: details?.href,
      variant: details?.variant,
      context: details?.context,
    });
  };

  const toggleMobileMenu = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuPosition((previous: { x: number; y: number } | null) => {
      const next = previous ? null : { x: rect.left, y: rect.bottom + 4 };
      trackInteraction("mobile_menu_toggle", {
        variant: next ? "open" : "close",
      });
      return next;
    });
  };

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleResize = () => closeMenu();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenuAndRestoreFocus();
      }
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("fullscreenchange", handleResize);
    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("fullscreenchange", handleResize);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  return (
    <header className={headerClasses}>
      <nav className={styles.headerBar} aria-label={primaryNavigationLabel}>
        <a
          href={homeHref}
          {...markers?.navigation}
          className={styles.brandLink}
          id={brandId}
          aria-labelledby={`${brandId} ${brandId}-home`}
          onClick={() =>
            trackInteraction("brand_click", {
              label: homeLabel,
              href: homeHref,
              variant: "desktop",
            })
          }
        >
          {brand ?? (
            <span className={styles.brandText}>{resolvedMetadata.organizationName}</span>
          )}
        </a>
        <span hidden id={`${brandId}-home`}>{homeLabel}</span>

        <div className={styles.headerItems}>
          {links.map((item: HeaderNavItem & { href: string }, index: number) => (
            <a
              key={`${item.name}-${index}`}
              href={item.href}
              {...markers?.navigation}
              className={[
                styles.headerButton,
                activeHref === item.href ? styles.activeHeaderButton : undefined,
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={activeHref === item.href ? "page" : undefined}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                trackInteraction("nav_click", {
                  label: item.name,
                  href: item.href,
                  variant: "desktop",
                  context: { external: !!item.external },
                });
                onNavigate?.(item, item.href, event);
              }}
            >
              {item.name}
            </a>
          ))}
        </div>

        <div className={styles.rightRail}>
          {profileSlot}
          <button
            ref={mobileMenuToggleRef}
            type="button"
            className={styles.mobileMenuToggle}
            {...(menuOpen ? markers?.closeMenu : markers?.openMenu)}
            onClick={toggleMobileMenu}
            aria-label={toggleMenuLabel}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls="header-mobile-menu"
          >
            <span />
            <span />
            <span />
          </button>
        </div>

        {menuPosition ? (
          <ContextMenu
            commands={links.map((item: HeaderNavItem & { href: string }) => ({
              name: item.name,
              semanticActivation: "navigation",
              action: () => {
                trackInteraction("nav_click", {
                  label: item.name,
                  href: item.href,
                  variant: "mobile",
                  context: { external: !!item.external },
                });
                if (item.external) {
                  window.open(item.href, "_blank", "noopener,noreferrer");
                  return;
                }
                window.location.href = item.href;
              },
            }))}
            position={menuPosition}
            onClose={closeMenu}
            onEscape={closeMenuAndRestoreFocus}
            label={toggleMenuLabel}
            id="header-mobile-menu"
          />
        ) : null}
      </nav>
    </header>
  );
}

export default Header;
