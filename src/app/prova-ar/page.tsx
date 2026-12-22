import { modelosDemonstrativos } from "@/features/visualizador-3d/services/modelos-demonstrativos";
import { Visualizador3D } from "@/features/visualizador-3d/views/visualizador-3d";

/**
 * O que cada arquivo é. O prato de 28 cm é um recurso de teste de escala (sem
 * comida), não um alimento demonstrativo; o contrato Modelo3D não tem uma origem
 * "teste", por isso o rótulo fica aqui, pelo arquivo.
 */
const ROTULO_POR_ARQUIVO: Record<string, string> = {
  "/modelos/demo/prato-teste-28cm.glb": "Recurso de teste de escala",
};

/** Rótulo do modelo: recurso de teste quando listado acima; senão, modelo demonstrativo. */
function rotuloDoModelo(glbUrl: string): string {
  return ROTULO_POR_ARQUIVO[glbUrl] ?? "Modelo demonstrativo";
}

/** Apresenta os dois modelos usados na prova de posicionamento e escala. */
export default function ProvaArPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="mb-6 text-3xl font-bold">Prova de realidade aumentada</h1>
      <div className="grid gap-5 md:grid-cols-2">
        {modelosDemonstrativos.map(({ nome, modelo }, indice) => {
          const idTitulo = `modelo-demonstrativo-${indice}`;
          const { larguraCm, profundidadeCm, alturaCm } = modelo.dimensoes;
          const medidas = [larguraCm, profundidadeCm, alturaCm]
            .map((medida) => medida.toLocaleString("pt-BR"))
            .join(" × ");

          return (
            <article key={modelo.glbUrl} aria-labelledby={idTitulo} className="space-y-2 rounded-xl border border-stone-200 bg-white p-4 text-stone-900">
              <h2 id={idTitulo} className="text-xl font-semibold">{nome}</h2>
              <p>{rotuloDoModelo(modelo.glbUrl)}</p>
              <p className="text-sm">{medidas} cm (largura × profundidade × altura)</p>
              {modelo.credito && <p className="text-sm">{modelo.credito}</p>}
              <Visualizador3D modelo={modelo} nome={nome} />
            </article>
          );
        })}
      </div>
    </main>
  );
}
