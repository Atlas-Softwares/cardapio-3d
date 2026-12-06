"use client";

import { useActionState, useState } from "react";
import { classesPainel as css } from "@/features/admin/views/classes-painel";
import { lerMesa, MOTIVOS, tempoDeEspera, type ChamadoAberto, type ConfiguracaoMesas } from "../models/chamados";
import { configurarMesas, concluirChamado } from "../services/acoes-chamados";

/** Dados e operações da seção de chamados. */
type PropsChamadosView = {
  /** Restaurante em edição. */
  slug: string;
  /** Configuração atual no servidor. */
  configuracao: ConfiguracaoMesas;
  /** Fila aberta, do mais antigo ao mais novo. */
  chamados: ChamadoAberto[];
  /** Horário da última leitura. */
  agora: number;
  /** Se houve falha na leitura da fila. */
  falhou: boolean;
  /** Solicita uma nova leitura da fila. */
  recarregar: () => void;
};

/** Formulário de mesas e fila de atendimento do restaurante. */
export function ChamadosView({ slug, configuracao, chamados, agora, falhou, recarregar }: PropsChamadosView) {
  const [estado, salvar, salvando] = useActionState(async (_estado: string, dados: FormData) => {
    const quantidade = lerMesa(dados.get("quantidade"));
    if (quantidade === null) return "Informe de 1 a 999 mesas.";
    try {
      await configurarMesas(slug, { quantidade, habilitado: dados.get("habilitado") === "on" });
      recarregar();
      return "Configuração salva.";
    } catch {
      return "Não foi possível salvar a configuração.";
    }
  }, "");
  const [quantidade, setQuantidade] = useState(String(configuracao.quantidade));
  const [habilitado, setHabilitado] = useState(configuracao.habilitado);
  const [pendente, setPendente] = useState<string>();
  const [resposta, setResposta] = useState<{ texto: string; erro: boolean }>();
  const [concluidos, setConcluidos] = useState<string[]>([]);
  const fila = chamados.filter((chamado) => !concluidos.includes(chamado.id));
  const erroQuantidade = estado === "Informe de 1 a 999 mesas.";

  /** Finaliza o chamado e atualiza o contador e a fila. */
  async function atender(id: string) {
    setPendente(id);
    try {
      const atendido = await concluirChamado(slug, id);
      setConcluidos((anteriores) => [...anteriores, id]);
      setResposta({ texto: atendido ? "Chamado atendido." : "O chamado já saiu da fila.", erro: false });
      recarregar();
    } catch {
      setResposta({ texto: "Não foi possível atender o chamado. Tente novamente.", erro: true });
    } finally {
      setPendente(undefined);
    }
  }

  return <section aria-labelledby="chamados-titulo" className="grid gap-5">
    <h2 id="chamados-titulo" className={css.titulo}>Chamados</h2>
    <div className={css.colunas}>
      <section className={css.secao} aria-labelledby="fila-titulo">
        <h3 id="fila-titulo" className={css.subtitulo}>Fila de atendimento</h3>
        <p role="status" className={css.mensagem}>{fila.length} {fila.length === 1 ? "chamado aberto" : "chamados abertos"}.</p>
        {falhou && <p role="alert" className={css.erro}>A fila não foi atualizada. Tentando novamente.</p>}
        <p role="status" className={css.mensagem}>{!resposta?.erro && resposta?.texto}</p>
        <p role="alert" className={css.erro}>{resposta?.erro && resposta.texto}</p>
        {fila.length === 0 ? <p className="mt-3">Nenhuma mesa está aguardando atendimento.</p> :
          <ol className={css.lista}>{fila.map((chamado) => <li key={chamado.id} className={css.linha}>
            <div>
              <p className="font-bold">Mesa {chamado.mesa}</p>
              <p>{MOTIVOS[chamado.motivo]} <span className={css.mensagem}>· {tempoDeEspera(chamado.criado, agora)}</span></p>
            </div>
            <button type="button" className={css.secundario} disabled={pendente !== undefined}
              aria-label={`Atendido: mesa ${chamado.mesa}, ${MOTIVOS[chamado.motivo]}`}
              onClick={() => void atender(chamado.id)}>{pendente === chamado.id ? "Salvando…" : "Atendido"}</button>
          </li>)}</ol>}
      </section>
      <section className={css.secao} aria-labelledby="config-mesas-titulo">
        <h3 id="config-mesas-titulo" className={css.subtitulo}>Configuração das mesas</h3>
        <form className={css.formulario} action={salvar}>
          <label className={css.rotulo}>Quantidade de mesas
            <input className={css.campo} name="quantidade" type="number" min="1" max="999" required value={quantidade}
              aria-invalid={erroQuantidade || undefined} aria-describedby={erroQuantidade ? "erro-total-mesas" : undefined}
              onChange={(evento) => setQuantidade(evento.target.value)} />
          </label>
          <label className="flex min-h-toque cursor-pointer items-center gap-3">
            <input type="checkbox" className="size-5 accent-marca-primaria" name="habilitado" checked={habilitado}
              onChange={(evento) => setHabilitado(evento.target.checked)} />
            Permitir chamados no cardápio
          </label>
          <button className={css.botao} disabled={salvando}>{salvando ? "Salvando…" : "Salvar configuração"}</button>
          <p id="erro-total-mesas" role="alert" className={estado && estado !== "Configuração salva." ? css.erro : "sr-only"}>
            {estado !== "Configuração salva." && estado}
          </p>
          <p role="status" className={estado === "Configuração salva." ? css.mensagem : "sr-only"}>{estado === "Configuração salva." && estado}</p>
        </form>
      </section>
    </div>
  </section>;
}
