'use client';

import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-[22px] w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded border border-transparent px-2 py-0.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 has-[[data-icon=inline-end]]:pr-1.5 has-[[data-icon=inline-start]]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-[#1f3a5f] text-white [a]:hover:bg-[#152740]",
        secondary:
          "border-[#e2e2de] bg-[#f4f4f2] text-[#43474e] [a]:hover:bg-[#e8e8e6] dark:border-[#2c3138] dark:bg-secondary dark:text-secondary-foreground",
        destructive:
          "border-[#9b2c2c]/40 bg-[#faf2f2] text-[#9b2c2c] focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:text-red-300",
        outline:
          "border-[#e2e2de] bg-white text-[#43474e] [a]:hover:bg-[#fafaf8] dark:border-[#2c3138] dark:bg-transparent dark:text-slate-300",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
