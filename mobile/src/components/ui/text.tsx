import * as React from "react";
import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const textVariants = cva("text-foreground", {
  variants: {
    variant: {
      default: "text-sm font-normal",
      h1: "text-2xl font-bold tracking-tight",
      h2: "text-xl font-bold tracking-tight",
      h3: "text-base font-semibold",
      p: "text-sm leading-5",
      muted: "text-xs text-muted-foreground",
      small: "text-xs font-medium",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export interface TextProps
  extends RNTextProps,
    VariantProps<typeof textVariants> {}

export function Text({ className, variant, ...props }: TextProps) {
  return (
    <RNText className={cn(textVariants({ variant }), className)} {...props} />
  );
}
