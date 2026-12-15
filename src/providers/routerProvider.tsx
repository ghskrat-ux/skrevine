import React from "react";
import type { RouterProvider } from "@refinedev/core";

export const routerProvider: RouterProvider = {
  go: () => {
    return ({ to, type }) => {
      if (!to) return;
      if (type === "path") return to;
      if (type === "replace") {
        window.history.replaceState({}, "", `#${to}`);
      } else {
        window.history.pushState({}, "", `#${to}`);
      }
    };
  },
  back: () => {
    return () => {
      window.history.back();
    };
  },
  parse: () => {
    return () => {
      const hash = window.location.hash.replace(/^#/, "") || "/posts";
      const [pathname] = hash.split("?");
      return {
        pathname,
        params: {},
      };
    };
  },
  Link: ({ to, children, ...props }) => (
    <a href={`#${to}`} {...props}>
      {children}
    </a>
  ),
};
