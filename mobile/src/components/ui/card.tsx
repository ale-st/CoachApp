import * as React from "react";
import { Text, View, type TextProps, type ViewProps } from "react-native";
import { cn } from "../../lib/utils";

export function Card({ className, style, ...props }: ViewProps) {
  return (
    <View
      className={cn(
        "rounded-xl border border-border bg-card",
        className
      )}
      style={[{ elevation: 1 }, style]}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ViewProps) {
  return <View className={cn("p-4 pb-2 gap-1", className)} {...props} />;
}

export function CardTitle({ className, ...props }: TextProps) {
  return (
    <Text
      className={cn("text-lg font-semibold text-card-foreground", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: TextProps) {
  return (
    <Text
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ViewProps) {
  return <View className={cn("p-4 pt-2", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn("flex-row items-center gap-2 p-4 pt-3", className)}
      {...props}
    />
  );
}
