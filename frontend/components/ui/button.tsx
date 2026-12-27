import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-12 items-center justify-center rounded-[3px] px-6 py-2.5 text-center font-bold leading-tight transition-colors disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default:
          "bg-tinta text-folha hover:bg-tinta-ativa disabled:bg-mesa disabled:text-lapis",
        outline:
          "border-2 border-tinta bg-transparent text-tinta hover:bg-tinta hover:text-folha disabled:opacity-60",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
