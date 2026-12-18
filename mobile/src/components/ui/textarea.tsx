import * as React from "react";
import { TextInput, type TextInputProps } from "react-native";
import { cn } from "../../lib/utils";

export function Textarea({
  className,
  placeholderTextColor = "#64748b",
  style,
  ...props
}: TextInputProps) {
  return (
    <TextInput
      multiline
      textAlignVertical="top"
      placeholderTextColor={placeholderTextColor}
      className={cn(
        "min-h-[88px] w-full rounded-lg border border-input bg-card px-3.5 py-3 text-base text-foreground",
        className
      )}
      style={[{ includeFontPadding: false }, style]}
      {...props}
    />
  );
}
