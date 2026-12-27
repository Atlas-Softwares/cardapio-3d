import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const acoes = vi.hoisted(() => ({ editarPainel: vi.fn(), motivoDoEnvioRecusado: vi.fn() }));
vi.mock("../services/acoes-painel", () => acoes);
const envio = vi.hoisted(() => ({ enviarArquivosDaEdicao: vi.fn() }));
vi.mock("../services/envio-direto", async (original) => ({
  ...(await original<typeof import("../services/envio-direto")>()), ...envio,
}));

import type { DadosPainel, EdicaoPainel } from "../models/painel";
import { PainelProvider, usePainel } from "./painel-store";

const base = { restaurante: { slug: "casa-a" } } as unknown as DadosPainel;
const edicao: EdicaoPainel = { tipo: "identidade", valor: {} as never, logo: new File(["l"], "l.png", { type: "image/png" }) };

/** Monta o store com ou sem envio direto. */
const montar = (envioDireto?: boolean) => renderHook(() => usePainel(), {
  wrapper: ({ children }: { children: ReactNode }) => <PainelProvider base={base} envioDireto={envioDireto}>{children}</PainelProvider>,
});

beforeEach(() => {
  acoes.editarPainel.mockReset().mockResolvedValue({});
  acoes.motivoDoEnvioRecusado.mockReset().mockResolvedValue(undefined);
  envio.enviarArquivosDaEdicao.mockReset().mockResolvedValue({ tipo: "identidade", valor: {}, logo: { temporario: "t" } });
});

describe("PainelProvider: envio direto", () => {
  it("sem envio direto, manda o File para a ação", async () => {
    const { result } = montar();
    await act(async () => { await result.current.editar(edicao); });
    expect(envio.enviarArquivosDaEdicao).not.toHaveBeenCalled();
    expect(acoes.editarPainel).toHaveBeenCalledWith("casa-a", edicao);
  });

  it("com envio direto, sobe antes e manda só a referência", async () => {
    const { result } = montar(true);
    await act(async () => { await result.current.editar(edicao); });
    expect(envio.enviarArquivosDaEdicao).toHaveBeenCalledWith("casa-a", edicao);
    expect(acoes.editarPainel).toHaveBeenCalledWith("casa-a", { tipo: "identidade", valor: {}, logo: { temporario: "t" } });
  });

  it("falha no envio avisa e não chama a ação", async () => {
    envio.enviarArquivosDaEdicao.mockRejectedValueOnce(new Error("rede"));
    const { result } = montar(true);
    let erro: string | undefined;
    await act(async () => { erro = await result.current.editar(edicao); });
    expect(erro).toBe("Não foi possível enviar o arquivo. Confira a conexão e tente de novo.");
    expect(acoes.editarPainel).not.toHaveBeenCalled();
    expect(result.current.salvando).toBe(false);
  });

  it("envio recusado pelo limite do admin mostra a mensagem do limite", async () => {
    envio.enviarArquivosDaEdicao.mockRejectedValueOnce(new Error("Failed to retrieve the client token"));
    acoes.motivoDoEnvioRecusado.mockResolvedValueOnce("Limite de envios: 120 arquivos por hora. Tente de novo em 5 minutos.");
    const { result } = montar(true);
    let erro: string | undefined;
    await act(async () => { erro = await result.current.editar(edicao); });
    expect(acoes.motivoDoEnvioRecusado).toHaveBeenCalledWith("casa-a", 1, 1);
    expect(erro).toBe("Limite de envios: 120 arquivos por hora. Tente de novo em 5 minutos.");
    expect(acoes.editarPainel).not.toHaveBeenCalled();
  });
});
