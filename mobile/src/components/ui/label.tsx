import * as React from "react";
import { Text, type TextProps } from "react-native";
import { cn } from "../../lib/utils";

export function Label({ className, ...props }: TextProps) {
  return (
    <Text
      className={cn("text-sm font-semibold text-foreground mb-1.5", className)}
      {...props}
    />
  );
}
