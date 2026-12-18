import type { Exercicio, Usuario } from "../types/api";

export type RootStackParamList = {
  Login: undefined;
  MainTabs: undefined;
  RotinaDetalhe: { rotinaId: string; rotinaNome?: string };
  TreinoDetalhe: { treinoId: string; rotinaNome?: string };
  ExercicioForm: { exercicio?: Exercicio };
  UsuarioForm: { usuario?: Usuario };
};

export type UserTabParamList = {
  Dashboard: undefined;
  Exercicios: undefined;
  Rotinas: undefined;
  Treinos: undefined;
  Perfil: undefined;
};

export type AdminTabParamList = {
  Exercicios: undefined;
  Usuarios: undefined;
};
