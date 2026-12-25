import { useLocation } from 'react-router'
import { DEMO } from '../ambiente.ts'
import { FotoUnidade, Ir } from '../comp/base.tsx'

export function Enviado() {
  const s = useLocation().state as { protocolo: string; setor: string; tipo: string } | null
  return (
    <div className="lim vazia">
      {!s ? (
        <>
          <h1>Nenhum envio recente</h1>
          <p>Esta página mostra a confirmação logo depois de um envio.</p>
        </>
      ) : DEMO ? (
        <>
          <h1>Teste concluído</h1>
          <p>Esta é uma demonstração: a Pradozem não recebeu nada. No site publicado, este pedido iria para {s.setor}.</p>
          <p className="protocolo">
            Protocolo de teste <b>{s.protocolo}</b>
          </p>
        </>
      ) : (
        <>
          <h1>{s.tipo === 'candidatura' ? 'Currículo recebido' : s.tipo === 'cotacao' ? 'Pedido de cotação recebido' : 'Mensagem recebida'}</h1>
          <p>
            Foi encaminhado para {s.setor}. {s.tipo === 'candidatura' ? 'Se houver uma etapa seguinte, a equipe entra em contato.' : 'A resposta vem pelo contato que você informou.'}
          </p>
          <p className="protocolo">
            Guarde o protocolo <b>{s.protocolo}</b>
          </p>
        </>
      )}
      <div className="fila">
        <Ir to="/">Voltar ao início</Ir>
        <Ir to="/unidades" tom="fio">
          Ver as unidades
        </Ir>
      </div>
      <FotoUnidade slug="passo-fundo" nome="Passo Fundo" />
    </div>
  )
}
