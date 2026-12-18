import * as React from "react";
import { Text, View, type ViewProps } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "self-start rounded-full border px-2.5 py-0.5 flex-row items-center gap-1",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary",
        secondary: "border-transparent bg-secondary",
        destructive: "border-transparent bg-destructive",
        outline: "border-border bg-card",
        success: "border-transparent bg-emerald-100",
        warning: "border-transparent bg-amber-100",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

const badgeTextVariants = cva("text-[11px] font-semibold", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      secondary: "text-secondary-foreground",
      destructive: "text-destructive-foreground",
      outline: "text-foreground",
      success: "text-emerald-800",
      warning: "text-amber-800",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export interface BadgeProps
  extends ViewProps,
    VariantProps<typeof badgeVariants> {
  label?: string;
  children?: React.ReactNode;
  textClassName?: string;
}

export function Badge({
  className,
  textClassName,
  variant,
  label,
  children,
  ...props
}: BadgeProps) {
  const content = label ?? children;
  return (
    <View className={cn(badgeVariants({ variant }), className)} {...props}>
      {typeof content === "string" || typeof content === "number" ? (
        <Text className={cn(badgeTextVariants({ variant }), textClassName)}>
          {content}
        </Text>
      ) : (
        content
      )}
    </View>
  );
}
