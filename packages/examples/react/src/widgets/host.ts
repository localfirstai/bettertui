import type { BoxProps } from "@bettertui/react";
import { createElement, type Ref } from "react";

/**
 * The public shape of a reconciler host instance. Refs on intrinsic elements
 * receive the internal host instance, which exposes the native engine node id.
 */
export interface HostInstance {
  nativeId: number;
}

export type HostRef = Ref<HostInstance | null>;

interface HostBoxProps extends BoxProps {
  hostRef: HostRef;
}

/**
 * A plain `<box>` that forwards a host ref.
 *
 * The reconciler attaches refs to host instances at runtime, but the element
 * prop types do not declare `ref` yet, so this helper applies the ref through
 * a single documented cast. All other props pass straight through.
 */
export function HostBox({ hostRef, ...props }: HostBoxProps) {
  // biome-ignore lint/suspicious/noExplicitAny: host refs are typed loosely until the renderer exposes them
  return createElement("box", { ...props, ref: hostRef } as any);
}
