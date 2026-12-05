import * as React from "react";

import { getIcon } from "@/components/landing/icon-map";

/**
 * Renders an icon referenced by name in the content file. Keeping the lookup
 * inside this component avoids creating a new component type on every render.
 */
export function LandingIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return React.createElement(getIcon(name), {
    className,
    "aria-hidden": true,
  });
}
