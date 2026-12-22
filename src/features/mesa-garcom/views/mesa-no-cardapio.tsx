"use client";

import { Bell, ReceiptText } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useId, useRef } from "react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import type { MotivoChamado } from "../models/chamados";
import { useMesaNaAba } from "../view-models/use-mesa-na-aba";
import { useChamarGarcom } from "../view-models/use-chamar-garcom";

/** Controle público da mesa na barra do restaurante. */
export function MesaNoCardapio({ slug }: { /** Endereço canônico do restaurante. */ slug: string }) {
  const busca = useSearchParams();
  const mesa = useMesaNaAba(slug, busca.get("mesa"), busca.get("t"));
  const { t } = useIdioma();
  if (!mesa) return null;
  return <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
    <span className="rounded-full border border-current px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">{t.mesa.etiqueta(mesa.mesa)}</span>
    {/* Sem token válido do QR impresso, o servidor recusa a mesa e o botão não aparece. */}
    {mesa.aceita && <BotaoGarcom key={`${slug}:${mesa.mesa}`} slug={slug} mesa={mesa.mesa} token={mesa.tokenMesa} />}
  </div>;
}

/** Controles e mensagens da folha de atendimento. */
const botaoFolha = "movimento-pressionar flex min-h-toque w-full cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco disabled:opacity-55";

/** Folha nativa com foco inicial e retorno ao controle de origem. */
function BotaoGarcom({ slug, mesa, token }: {
  /** Restaurante. */ slug: string; /** Mesa atual. */ mesa: number; /** Token do QR da mesa. */ token: string;
}) {
  const vm = useChamarGarcom(slug, mesa, token);
  const folha = useRef<HTMLDialogElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const titulo = useId();
  const status = useId();
  const bloqueado = vm.segundos > 0 || vm.pendente || vm.indisponivel;
  const { t } = useIdioma();
  const mensagem = vm.mensagem ? t.mesa.avisos[vm.mensagem] : "";
  const erro = vm.erro ? t.mesa.erros[vm.erro] : "";

  /** Fecha a folha devolvendo o foco ao botão. */
  function fechar() {
    folha.current?.close();
    gatilho.current?.focus();
  }

  /** Envia a opção selecionada e fecha quando o servidor a resolve. */
  async function pedir(motivo: MotivoChamado) {
    if (await vm.solicitar(motivo)) fechar();
  }

  return <>
    <button ref={gatilho} type="button" aria-haspopup="dialog" aria-disabled={bloqueado}
      // O nome acessível contém o texto visível, inclusive durante a trava.
      aria-label={vm.segundos ? t.mesa.aguardeRotulo(vm.segundos) : t.mesa.chamarGarcom} aria-describedby={status}
      className="movimento-pressionar min-h-toque min-w-toque shrink-0 rounded-controle border border-current px-1.5 text-xs leading-tight font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current aria-disabled:opacity-75 sm:px-2"
      onClick={() => { if (!bloqueado) folha.current?.showModal(); }}>
      {vm.segundos ? t.mesa.aguarde(vm.segundos) : <>{t.mesa.chamar}<br className="sm:hidden" /> <span>{t.mesa.garcom}</span></>}
    </button>
    <p id={status} role="status" className={mensagem ? "absolute top-full right-4 z-10 rounded-b-controle bg-marca-superficie px-3 py-2 text-sm text-marca-texto shadow-cartao" : "sr-only"}>{mensagem}</p>
    <p role="alert" className={vm.indisponivel ? "absolute top-full right-4 z-10 rounded-b-controle bg-status-erro-fundo px-3 py-2 text-sm text-status-erro-texto" : "sr-only"}>{vm.indisponivel ? erro : ""}</p>
    <dialog ref={folha} aria-labelledby={titulo}
      className="movimento-dialogo movimento-folha mx-auto mt-auto mb-0 w-full max-w-md rounded-t-folha bg-marca-superficie p-0 text-marca-texto shadow-flutuante backdrop:bg-black/60"
      onCancel={(evento) => { evento.preventDefault(); fechar(); }}
      onClick={(evento) => { if (evento.target === evento.currentTarget) fechar(); }}>
      <div className="grid gap-3 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <h2 id={titulo} className="text-xl font-bold">{t.mesa.atendimento(mesa)}</h2>
        <button type="button" className={`${botaoFolha} bg-marca-primaria text-marca-sobre-primaria`} disabled={vm.pendente}
          onClick={() => void pedir("garcom")}><Bell className="size-5" aria-hidden="true" />{t.mesa.motivos.garcom}</button>
        <button type="button" className={`${botaoFolha} border border-marca-borda-campo`} disabled={vm.pendente}
          onClick={() => void pedir("conta")}><ReceiptText className="size-5" aria-hidden="true" />{t.mesa.motivos.conta}</button>
        <p role="alert" className={erro && !vm.indisponivel ? "text-sm text-status-erro-texto" : "sr-only"}>{!vm.indisponivel && erro}</p>
        <button type="button" className={botaoFolha} onClick={fechar}>{t.mesa.fechar}</button>
      </div>
    </dialog>
  </>;
}
