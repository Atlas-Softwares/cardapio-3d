"use client";

import { useEffect } from "react";
import type { ProdutoDoEvento, TipoEvento } from "../models/evento";
import { enviarEvento } from "../services/enviar-evento";

/** Ações de AR relevantes para o registro anônimo. */
type DiagnosticoAr = "ar-indisponivel" | "ar-falhou";

/** Registra uma ação apenas quando a view corresponde a um produto público. */
export function registrarAcaoProduto(contexto: ProdutoDoEvento | undefined, tipo: TipoEvento) {
  if (contexto) enviarEvento({ ...contexto, tipo });
}

/** Envia vistas e diagnósticos após a montagem no navegador. */
export function useEventoProduto(contexto: ProdutoDoEvento | undefined, tipo: "ver-produto" | DiagnosticoAr | undefined) {
  const restaurante = contexto?.restaurante;
  const produto = contexto?.produto;
  useEffect(() => {
    if (!restaurante || !produto || !tipo) return;
    if (tipo === "ar-indisponivel") {
      // DECISÃO: o visualizador consulta suporte tardio por até cinco segundos.
      const espera = setTimeout(() => enviarEvento({ restaurante, produto, tipo }), 5_250);
      return () => clearTimeout(espera);
    }
    enviarEvento({ restaurante, produto, tipo });
  }, [restaurante, produto, tipo]);
}
