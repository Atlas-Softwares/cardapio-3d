import { expect, it } from "vitest";

import { situacaoEndereco } from "./endereco-teste";

it("separa endereço seguro, local e sem HTTPS", () => {
  expect(situacaoEndereco("https://cardapio.exemplo.com/demo/abacate")).toBe("seguro");
  expect(situacaoEndereco("http://localhost:3000/demo/abacate")).toBe("local");
  expect(situacaoEndereco("http://127.0.0.1:3000/demo")).toBe("local");
  expect(situacaoEndereco("http://[::1]:3000/demo")).toBe("local");
  expect(situacaoEndereco("http://painel.localhost/demo")).toBe("local");
  expect(situacaoEndereco("https://localhost:3000/demo")).toBe("local");
  expect(situacaoEndereco("http://192.168.0.10:3000/demo/abacate")).toBe("sem-https");
  expect(situacaoEndereco("não é url")).toBe("local");
});
