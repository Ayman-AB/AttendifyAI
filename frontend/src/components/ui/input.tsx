'use client';

import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded border border-[#e2e2de] bg-white px-3 py-1.5 text-sm text-[#1a1c1b] transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[#7e848a] focus-visible:border-[#1f3a5f] focus-visible:ring-2 focus-visible:ring-[#1f3a5f]/15 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[#f4f4f2] disabled:opacity-60 aria-invalid:border-[#9b2c2c] aria-invalid:ring-2 aria-invalid:ring-[#9b2c2c]/15 dark:border-[#363c44] dark:bg-[#181b1f] dark:text-slate-100 dark:focus-visible:border-[#8ba4cf] dark:disabled:bg-input/80",
        className
      )}
      {...props}
    />
  )
}

export { Input }
