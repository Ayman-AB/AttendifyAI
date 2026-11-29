'use client';

import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:border-[#1f3a5f] focus-visible:ring-2 focus-visible:ring-[#1f3a5f]/25 [&:not([aria-haspopup])]:active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-[#1f3a5f] text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:bg-[#152740] dark:bg-[#2d476d] dark:hover:bg-[#1f3a5f]",
        outline:
          "border-[#e2e2de] bg-white text-[#1a1c1b] hover:bg-[#fafaf8] hover:border-[#1f3a5f] hover:text-[#1f3a5f] aria-expanded:bg-muted aria-expanded:text-foreground dark:border-[#363c44] dark:bg-[#22272d] dark:text-slate-100 dark:hover:bg-[#2b3138] dark:hover:border-[#8ba4cf] dark:hover:text-white",
        secondary:
          "bg-[#eeeeec] text-[#1a1c1b] hover:bg-[#e2e3e1] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground dark:bg-secondary dark:text-secondary-foreground",
        ghost:
          "text-[#5a6065] hover:bg-[#eeeeec] hover:text-[#1a1c1b] aria-expanded:bg-muted aria-expanded:text-foreground dark:text-slate-300 dark:hover:bg-muted/50",
        destructive:
          "bg-[#faf2f2] text-[#9b2c2c] border-[#9b2c2c]/30 hover:bg-[#f5e3e3] focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:text-red-300 dark:hover:bg-destructive/30",
        link: "text-[#1f3a5f] underline-offset-4 hover:underline dark:text-[#8ba4cf]",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3.5 has-[[data-icon=inline-end]]:pr-2.5 has-[[data-icon=inline-start]]:pl-2.5",
        xs: "h-6 gap-1 rounded px-2 text-xs [[data-slot=button-group]_&]:rounded has-[[data-icon=inline-end]]:pr-1.5 has-[[data-icon=inline-start]]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 rounded px-2.5 text-[0.8rem] [[data-slot=button-group]_&]:rounded has-[[data-icon=inline-end]]:pr-1.5 has-[[data-icon=inline-start]]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-1.5 px-4 has-[[data-icon=inline-end]]:pr-3 has-[[data-icon=inline-start]]:pl-3",
        icon: "size-9",
        "icon-xs":
          "size-6 rounded [[data-slot=button-group]_&]:rounded [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-8 rounded [[data-slot=button-group]_&]:rounded",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
