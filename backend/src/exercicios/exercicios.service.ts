import * as exerciciosRepository from "./exercicios.repository";

export async function listAll() {
    return exerciciosRepository.findAll();
}
