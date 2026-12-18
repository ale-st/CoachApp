import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  Activity,
  ClipboardList,
  Dumbbell,
  LayoutDashboard,
  User,
  Users,
} from "lucide-react-native";
import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { DashboardScreen } from "../screens/DashboardScreen";
import { ExercicioFormScreen } from "../screens/ExercicioFormScreen";
import { ExerciciosScreen } from "../screens/ExerciciosScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { PerfilScreen } from "../screens/PerfilScreen";
import { RotinaDetalheScreen } from "../screens/RotinaDetalheScreen";
import { RotinasScreen } from "../screens/RotinasScreen";
import { TreinoDetalheScreen } from "../screens/TreinoDetalheScreen";
import { TreinosScreen } from "../screens/TreinosScreen";
import { UsuarioFormScreen } from "../screens/UsuarioFormScreen";
import { UsuariosScreen } from "../screens/UsuariosScreen";
import type {
  AdminTabParamList,
  RootStackParamList,
  UserTabParamList,
} from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const UserTab = createBottomTabNavigator<UserTabParamList>();
const AdminTab = createBottomTabNavigator<AdminTabParamList>();

function UserTabs() {
  return (
    <UserTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0d9468",
        tabBarInactiveTintColor: "#64748b",
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarItemStyle: { paddingVertical: 4 },
      }}
    >
      <UserTab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard size={size} color={color} />
          ),
        }}
      />
      <UserTab.Screen
        name="Exercicios"
        component={ExerciciosScreen}
        options={{
          title: "Exercícios",
          tabBarIcon: ({ color, size }) => (
            <Dumbbell size={size} color={color} />
          ),
        }}
      />
      <UserTab.Screen
        name="Rotinas"
        component={RotinasScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <ClipboardList size={size} color={color} />
          ),
        }}
      />
      <UserTab.Screen
        name="Treinos"
        component={TreinosScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Activity size={size} color={color} />
          ),
        }}
      />
      <UserTab.Screen
        name="Perfil"
        component={PerfilScreen}
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </UserTab.Navigator>
  );
}

function AdminTabs() {
  return (
    <AdminTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0d9468",
        tabBarInactiveTintColor: "#64748b",
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarItemStyle: { paddingVertical: 4 },
      }}
    >
      <AdminTab.Screen
        name="Exercicios"
        component={ExerciciosScreen}
        options={{
          title: "Exercícios",
          tabBarIcon: ({ color, size }) => (
            <Dumbbell size={size} color={color} />
          ),
        }}
      />
      <AdminTab.Screen
        name="Usuarios"
        component={UsuariosScreen}
        options={{
          title: "Usuários",
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
    </AdminTab.Navigator>
  );
}

function MainTabs() {
  const { user } = useAuth();
  return user?.admin ? <AdminTabs /> : <UserTabs />;
}

export function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 bg-background items-center justify-center gap-3">
        <ActivityIndicator size="large" color="#0d9468" />
        <Text className="text-xs text-muted-foreground">
          Carregando CoachApp...
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {!user ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name="MainTabs"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="RotinaDetalhe"
              component={RotinaDetalheScreen}
              options={{ title: "Modelo da Rotina" }}
            />
            <Stack.Screen
              name="TreinoDetalhe"
              component={TreinoDetalheScreen}
              options={{ title: "Treino" }}
            />
            <Stack.Screen
              name="ExercicioForm"
              component={ExercicioFormScreen}
              options={{ title: "Exercício" }}
            />
            <Stack.Screen
              name="UsuarioForm"
              component={UsuarioFormScreen}
              options={{ title: "Usuário" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
