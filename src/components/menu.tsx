"use client";

import * as Radix from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

export function Menu({ trigger, children, align = "start" }: { trigger: ReactNode; children: ReactNode; align?: "start" | "end" }) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content align={align} sideOffset={6} collisionPadding={12} className="menu">
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

export function Item(props: { children: ReactNode; detail?: string; checked?: boolean; danger?: boolean; onSelect: () => void }) {
  return (
    <Radix.Item className="menu-item" data-danger={props.danger} onSelect={props.onSelect}>
      <span className="min-w-0 flex-1 truncate" dir="auto">{props.children}</span>
      {props.detail && <span className="shrink-0 text-xs text-muted">{props.detail}</span>}
      {props.checked !== undefined && <Check aria-label={props.checked ? "Shown" : undefined} aria-hidden={!props.checked} className={props.checked ? "size-4" : "size-4 opacity-0"} />}
    </Radix.Item>
  );
}

export const Separator = () => <Radix.Separator className="my-1 h-px bg-line" />;
export const Heading = ({ children }: { children: ReactNode }) => <Radix.Label className="px-2.5 py-1.5 text-xs text-muted">{children}</Radix.Label>;
