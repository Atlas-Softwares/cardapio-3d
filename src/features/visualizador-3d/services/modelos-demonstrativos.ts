import type { Modelo3D } from "@/shared/types/modelo-3d";

/** Cadastro usado na prova funcional, com dimensões em centímetros. */
export const modelosDemonstrativos = [
  {
    nome: "Prato de teste de 28 cm",
    modelo: {
      glbUrl: "/modelos/demo/prato-teste-28cm.glb",
      posterUrl: "/modelos/demo/prato-teste-28cm-capa.svg",
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
      validacaoEscala: "validada-arquivo",
      origem: "demonstrativo",
      arHabilitado: true,
    },
  },
  {
    nome: "Abacate",
    modelo: {
      glbUrl: "/modelos/demo/abacate.glb",
      posterUrl: "/modelos/demo/abacate-capa.svg",
      // Medidas cadastradas pela frente de preparo em public/modelos/demo/medidas.json.
      dimensoes: { larguraCm: 10, profundidadeCm: 6.8, alturaCm: 4.4 },
      validacaoEscala: "validada-arquivo",
      origem: "demonstrativo",
      arHabilitado: true,
      credito: "Khronos glTF-Sample-Assets (Microsoft, CC0)",
    },
  },
] satisfies { nome: string; modelo: Modelo3D }[];
