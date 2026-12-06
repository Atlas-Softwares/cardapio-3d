// @vitest-environment node
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { criarArmazenamentoLocal, interpretarChave } from "./local";

const restauranteId = "11111111-1111-1111-1111-111111111111";
const produtoId = "22222222-2222-2222-2222-222222222222";
let raiz: string;

beforeEach(async () => {
  raiz = await mkdtemp(join(tmpdir(), "cardapio-arquivos-"));
});

afterEach(async () => {
  await rm(raiz, { recursive: true, force: true });
});

it("versiona pelo conteúdo, preserva os bytes e limpa o temporário", async () => {
  const disco = criarArmazenamentoLocal(raiz);
  const bytes = Uint8Array.of(1, 2, 3);
  const chave = await disco.salvar(restauranteId, produtoId, "glb", bytes);
  expect(interpretarChave(chave)).toEqual({ restauranteId, produtoId, extensao: "glb" });
  expect(disco.url(chave)).toBe(`/arquivos/${chave}`);
  expect(new Uint8Array(await disco.ler(chave))).toEqual(bytes);
  await expect(disco.salvar(restauranteId, produtoId, "glb", bytes)).resolves.toBe(chave);
  const outra = await disco.salvar(restauranteId, produtoId, "glb", Uint8Array.of(4));
  expect(outra).not.toBe(chave);
  expect((await readdir(join(raiz, restauranteId, produtoId))).sort()).toEqual(
    [chave, outra].map((arquivo) => arquivo.split("/").at(-1)).sort(),
  );
});

it("recusa chaves inválidas antes de ler ou gravar", async () => {
  const disco = criarArmazenamentoLocal(raiz);
  expect(interpretarChave("invalida")).toBeNull();
  expect(() => disco.ler("invalida")).toThrow("Chave de arquivo inválida.");
  expect(() => disco.url("invalida")).toThrow("Chave de arquivo inválida.");
  await expect(disco.salvar("invalido", produtoId, "glb", Uint8Array.of(1))).rejects.toThrow("Chave de arquivo inválida.");
  expect(await readdir(raiz)).toEqual([]);
});

it("remove em lote, ignora chave já ausente e recusa o lote com chave inválida", async () => {
  const disco = criarArmazenamentoLocal(raiz);
  const fica = await disco.salvar(restauranteId, produtoId, "glb", Uint8Array.of(1));
  const sai = await disco.salvar(restauranteId, produtoId, "png", Uint8Array.of(2));
  const ausente = `${restauranteId}/${produtoId}/${"f".repeat(64)}.webp`;
  await expect(disco.remover(["../fora", sai])).rejects.toThrow("Chave de arquivo inválida.");
  expect((await readdir(join(raiz, restauranteId, produtoId))).length).toBe(2);
  await disco.remover([sai, ausente]);
  await disco.remover([]);
  expect(await readdir(join(raiz, restauranteId, produtoId))).toEqual([fica.split("/").at(-1)]);
});
