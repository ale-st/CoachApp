import * as gruposMuscularesRepository from "./gruposMusculares.repository";

export async function listAll() {
  return gruposMuscularesRepository.findAll();
}
