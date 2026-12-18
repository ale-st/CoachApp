import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const ACTIVE_NOTIF_IDS_KEY = "coachapp_active_workout_notifs";
const REST_NOTIF_ID_KEY = "coachapp_rest_timer_notif";
const CHANNEL_ID = "coachapp-treino";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Treino em andamento",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 100, 200],
        lightColor: "#0d9468",
      });
    } catch {
      // Ignore in unsupported environments
    }
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    await ensureChannel();
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

export async function showActiveWorkoutNotification(
  treinoId: string,
  rotinaNome?: string | null
): Promise<void> {
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    await cancelActiveWorkoutNotification();

    const title = "Treino em andamento";
    const label = rotinaNome || "Treino Livre";

    const immediateId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: `${label} ativo no CoachApp. Não esqueça de registrar suas séries!`,
        sticky: Platform.OS === "android",
        data: { treinoId },
      },
      trigger: null,
    });

    const reminderId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Seu treino ainda está aberto",
        body: `${label} está em andamento há 45 minutos. Toque para concluir quando terminar.`,
        data: { treinoId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 45 * 60,
        repeats: false,
        channelId: Platform.OS === "android" ? CHANNEL_ID : undefined,
      },
    });

    await AsyncStorage.setItem(
      ACTIVE_NOTIF_IDS_KEY,
      JSON.stringify([immediateId, reminderId])
    );
  } catch {
    // Silencioso em dispositivos/simuladores sem suporte
  }
}

export async function cancelActiveWorkoutNotification(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_NOTIF_IDS_KEY);
    if (raw) {
      const ids = JSON.parse(raw) as string[];
      for (const id of ids) {
        await Notifications.cancelScheduledNotificationAsync(id).catch(
          () => undefined
        );
        await Notifications.dismissNotificationAsync(id).catch(() => undefined);
      }
      await AsyncStorage.removeItem(ACTIVE_NOTIF_IDS_KEY);
    }
  } catch {
    // Ignore
  }
}

export async function scheduleRestTimerNotification(
  seconds: number,
  exercicioNome: string
): Promise<void> {
  try {
    await cancelRestTimerNotification();
    if (seconds <= 0) return;

    const granted = await requestNotificationPermissions();
    if (!granted) return;

    const notifId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Descanso finalizado!",
        body: `Hora da próxima série de ${exercicioNome}.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        repeats: false,
        channelId: Platform.OS === "android" ? CHANNEL_ID : undefined,
      },
    });

    await AsyncStorage.setItem(REST_NOTIF_ID_KEY, notifId);
  } catch {
    // Ignore
  }
}

export async function cancelRestTimerNotification(): Promise<void> {
  try {
    const id = await AsyncStorage.getItem(REST_NOTIF_ID_KEY);
    if (id) {
      await Notifications.cancelScheduledNotificationAsync(id).catch(
        () => undefined
      );
      await Notifications.dismissNotificationAsync(id).catch(() => undefined);
      await AsyncStorage.removeItem(REST_NOTIF_ID_KEY);
    }
  } catch {
    // Ignore
  }
}
