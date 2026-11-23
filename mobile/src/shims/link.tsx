import type { ComponentProps } from "react";
import { Link as RouterLink } from "react-router-dom";

/** Substitui `next/link` no app standalone (HashRouter). */
export default function Link({ href, prefetch: _p, scroll: _s, ...rest }: Omit<ComponentProps<"a">, "href"> & { href: string; prefetch?: boolean; scroll?: boolean }) {
  void _p; void _s;
  return <RouterLink to={href} {...rest} />;
}
