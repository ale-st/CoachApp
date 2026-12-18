import React from "react";
import { CloudOff, RefreshCw } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../contexts/AuthContext";

export function OfflineBanner() {
  const { isOnline, pendingSyncCount, syncingOffline, syncNow } = useAuth();

  if (isOnline && pendingSyncCount === 0 && !syncingOffline) {
    return null;
  }

  return (
    <View
      className={`mx-4 mt-2 rounded-lg border px-3 py-2 flex-row items-center justify-between gap-2 ${
        !isOnline
          ? "border-amber-300 bg-amber-50"
          : "border-emerald-300 bg-emerald-50"
      }`}
    >
      <View className="flex-row items-center gap-2 flex-1">
        {!isOnline ? (
          <CloudOff size={16} color="#b45309" />
        ) : (
          <RefreshCw size={16} color="#047857" />
        )}
        <Text
          className={`text-xs font-medium flex-1 ${
            !isOnline ? "text-amber-900" : "text-emerald-900"
          }`}
        >
          {!isOnline
            ? `Modo offline · Rotinas e treinos salvos localmente${
                pendingSyncCount > 0 ? ` (${pendingSyncCount} pendente(s))` : ""
              }`
            : syncingOffline
              ? "Sincronizando treinos offline com o servidor..."
              : `${pendingSyncCount} item(ns) aguardando upload`}
        </Text>
      </View>

      {isOnline && pendingSyncCount > 0 && !syncingOffline && (
        <Pressable
          onPress={() => void syncNow()}
          className="rounded-md bg-emerald-700 px-2.5 py-1 active:opacity-80"
        >
          <Text className="text-[11px] font-semibold text-white">
            Sincronizar
          </Text>
        </Pressable>
      )}
    </View>
  );
}
