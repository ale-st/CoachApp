import * as React from "react";
import { TextInput, type TextInputProps } from "react-native";
import { cn } from "../../lib/utils";

export function Input({
  className,
  placeholderTextColor = "#64748b",
  style,
  ...props
}: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={placeholderTextColor}
      className={cn(
        "h-10 w-full rounded-lg border border-input bg-card px-3 py-0 text-sm text-foreground",
        className
      )}
      style={[
        { paddingVertical: 0, textAlignVertical: "center", includeFontPadding: false },
        style,
      ]}
      {...props}
    />
  );
}
