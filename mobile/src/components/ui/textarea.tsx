import * as React from "react";
import { TextInput, type TextInputProps } from "react-native";
import { cn } from "../../lib/utils";

export function Textarea({
  className,
  placeholderTextColor = "#64748b",
  ...props
}: TextInputProps) {
  return (
    <TextInput
      multiline
      textAlignVertical="top"
      placeholderTextColor={placeholderTextColor}
      className={cn(
        "min-h-[76px] w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm text-foreground",
        className
      )}
      {...props}
    />
  );
}
