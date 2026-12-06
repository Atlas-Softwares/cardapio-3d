import { describe, expect, it } from "vitest";
import { comCompartilhamento } from "./metadados-compartilhamento";

/** Metadados como os que o view-model do cardápio devolve. */
const base = {
  title: "Pudim — Bistrô",
  description: "Fatia de pudim de leite.",
  openGraph: { title: "Pudim — Bistrô", siteName: "Bistrô", locale: "pt_BR", type: "website" as const },
};

describe("comCompartilhamento", () => {
  it("acrescenta canônico, URL do Open Graph e cartão grande do X sem perder o que já havia", () => {
    expect(comCompartilhamento(base, "/bistro/pudim", "https://cardapio.com.br")).toEqual({
      ...base,
      metadataBase: new URL("https://cardapio.com.br"),
      alternates: { canonical: "/bistro/pudim" },
      openGraph: { ...base.openGraph, url: "/bistro/pudim" },
      twitter: { card: "summary_large_image" },
    });
  });

  it("sem domínio configurado não define metadataBase", () => {
    expect(comCompartilhamento(base, "/bistro/pudim", undefined)).not.toHaveProperty("metadataBase");
  });

  it("sem Open Graph de origem ainda define a URL e o cartão", () => {
    const resultado = comCompartilhamento({ title: "X" }, "/x", undefined);
    expect(resultado.openGraph).toEqual({ url: "/x" });
    expect(resultado.twitter).toEqual({ card: "summary_large_image" });
  });
});
