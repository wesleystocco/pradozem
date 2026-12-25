import { ArrowLeft, FileText, Package, Truck, Warehouse } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { cotacao, errosPorCampo, LISTA_SERVICOS } from '../../../shared/esquemas.ts'
import { encaminharCotacao } from '../../../shared/encaminhar.ts'
import { type Servico, SERVICOS } from '../../../shared/unidades.ts'
import { api, ErroApi } from '../api.ts'
import { Bt, cx } from '../comp/base.tsx'
import { Aceite, Area, Campo, Falha, focarErro, Isca, Lista } from '../comp/Campos.tsx'
import { EscolheGrao } from '../comp/EscolheGrao.tsx'
import { type Grao, LISTA_GRAOS } from '../dados/graos.ts'
import { useSite } from '../site.tsx'

const ICONES = { armazenagem: Warehouse, logistica: Truck, warrant: FileText, fertilizantes: Package }
const TEXTO: Record<Servico, string> = {
  armazenagem: 'Receber, limpar, secar e guardar grãos.',
  logistica: 'Levar carga por caminhão, trem ou barcaça.',
  warrant: 'Usar o grão depositado como garantia.',
  fertilizantes: 'Comprar, armazenar, misturar ou ensacar adubo.',
}
const ETAPAS = ['Serviço', 'Operação', 'Seus dados'] as const

export function Cotacao() {
  const [q] = useSearchParams(),
    { unidades, config } = useSite(),
    nav = useNavigate(),
    nome = (s: string | null) => unidades.find(u => u.slug === s)?.nome,
    serv0 = LISTA_SERVICOS.find(s => s === q.get('servico')),
    [etapa, setEtapa] = useState(serv0 ? 1 : 0),
    [servico, setServico] = useState<Servico | null>(serv0 ?? null),
    [o, setO] = useState({ grao: (LISTA_GRAOS.find(g => g === q.get('grao')) ?? '') as Grao | '', produto: '', volume: q.get('t') ?? '', medida: 't', unidade: q.get('unidade') ?? '', origem: nome(q.get('de')) ?? '', destino: nome(q.get('para')) ?? '', previsao: '', info: '' }),
    [c, setC] = useState({ nome: '', empresa: '', telefone: '', email: '', cidade: '', preferencia: 'telefone' }),
    [aceite, setAceite] = useState(false),
    [isca, setIsca] = useState(''),
    [erros, setErros] = useState<Record<string, string>>({}),
    [falha, setFalha] = useState(''),
    [indo, setIndo] = useState(false),
    titulo = useRef<HTMLHeadingElement>(null),
    primeira = useRef(true)
  useEffect(() => {
    if (primeira.current) primeira.current = false
    else titulo.current?.focus()
  }, [etapa])
  const limpo = (x: object) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== '')),
    dados = () => ({ servico, operacao: { ...limpo(o), volume: o.volume ? Number(o.volume.replace(/\./g, '').replace(',', '.')) : undefined }, contato: limpo(c), aceite, isca }),
    conferir = (prefixo: string) => {
      const r = cotacao.safeParse(dados()),
        e = r.success ? {} : Object.fromEntries(Object.entries(errosPorCampo(r.error)).filter(([k]) => k.startsWith(prefixo)))
      // O zod só roda as regras cruzadas quando o resto já está certo; aqui elas valem por etapa.
      if (prefixo === 'operacao') {
        if (!o.volume) e['operacao.volume'] = 'Informe o volume, mesmo que aproximado.'
        if ((servico === 'armazenagem' || servico === 'warrant') && !o.grao) e['operacao.grao'] = 'Escolha o grão.'
        if (servico === 'logistica' && !o.origem.trim()) e['operacao.origem'] = 'Informe de onde sai a carga.'
        if (servico === 'logistica' && !o.destino.trim()) e['operacao.destino'] = 'Informe para onde vai a carga.'
        if (servico === 'fertilizantes' && !o.produto.trim()) e['operacao.produto'] = 'Informe o produto ou a formulação.'
      }
      setErros(e)
      if (Object.keys(e).length) focarErro()
      return !Object.keys(e).length
    }
  const enviar = async (ev: FormEvent) => {
    ev.preventDefault()
    if (etapa === 1) return conferir('operacao') && setEtapa(2)
    if (!conferir('')) return
    setIndo(true)
    setFalha('')
    try {
      const r = await api<{ protocolo: string; setor: string }>('/cotacoes', 'POST', dados())
      nav('/enviado', { state: { ...r, tipo: 'cotacao' } })
    } catch (e) {
      const x = e as ErroApi
      setErros(x.campos ?? {})
      setFalha(x.message)
      if (Object.keys(x.campos ?? {}).some(k => k.startsWith('operacao'))) setEtapa(1)
    } finally {
      setIndo(false)
    }
  }
  /** A mensagem some assim que a pessoa mexe no campo. */
  const corrigiu = (k: string) => setErros(({ [k]: _, ...e }) => e)
  const mo = (k: keyof typeof o) => (e: { target: { value: string } }) => (setO({ ...o, [k]: e.target.value }), corrigiu(`operacao.${k}`)),
    mc = (k: keyof typeof c) => (e: { target: { value: string } }) => (setC({ ...c, [k]: e.target.value }), corrigiu(`contato.${k}`)),
    atendem = unidades.filter(u => servico && u.servicos.includes(servico)),
    vai = servico && encaminharCotacao({ servico, operacao: { ...(limpo(o) as object), medida: 't' }, contato: { ...c, preferencia: 'telefone' } }, unidades, config).setor
  return (
    <div className="lim cot">
      <header>
        <h1>Solicitar cotação</h1>
        <ol className="cot-etapas" style={{ '--n': `${((etapa + 1) / 3) * 100}%` } as object}>
          {ETAPAS.map((n, i) => (
            <li key={n} className={cx(i <= etapa && 'cheio')} aria-current={i === etapa ? 'step' : undefined}>
              {n}
            </li>
          ))}
        </ol>
      </header>
      <form onSubmit={enviar} noValidate>
        {etapa === 0 && (
          <>
            <h2 ref={titulo} tabIndex={-1}>
              Do que você precisa?
            </h2>
            <div className="cot-serv">
              {LISTA_SERVICOS.map(s => {
                const I = ICONES[s]
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={servico === s}
                    onClick={() => {
                      setServico(s)
                      setErros({})
                      setEtapa(1)
                    }}
                  >
                    <I aria-hidden="true" />
                    <b>{SERVICOS[s]}</b>
                    <span>{TEXTO[s]}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}
        {etapa === 1 && servico && (
          <>
            <h2 ref={titulo} tabIndex={-1}>
              {SERVICOS[servico]}
            </h2>
            <div className="campos">
              {servico === 'fertilizantes' ? (
                <Campo nome="produto" rotulo="Produto ou formulação" placeholder="Ex.: NPK 05-20-20" value={o.produto} onChange={mo('produto')} erro={erros['operacao.produto']} largo />
              ) : (
                <div className={cx('largo', erros['operacao.grao'] && 'com-erro')}>
                  <EscolheGrao valor={o.grao as Grao} mudar={g => (setO({ ...o, grao: g }), corrigiu('operacao.grao'))} nome={servico === 'logistica' ? 'Grão (se a carga for outra, descreva nas observações)' : 'Qual grão?'} />
                  {erros['operacao.grao'] && <p className="erro">{erros['operacao.grao']}</p>}
                </div>
              )}
              <Campo nome="volume" rotulo="Volume aproximado" inputMode="decimal" placeholder="Ex.: 1200" value={o.volume} onChange={mo('volume')} erro={erros['operacao.volume']} />
              <Lista nome="medida" rotulo="Medida" value={o.medida} onChange={mo('medida')}>
                <option value="t">Toneladas</option>
                <option value="sacas">Sacas</option>
              </Lista>
              {servico === 'logistica' ? (
                <>
                  <Campo nome="origem" rotulo="De onde sai" placeholder="Cidade ou unidade" value={o.origem} onChange={mo('origem')} erro={erros['operacao.origem']} />
                  <Campo nome="destino" rotulo="Para onde vai" placeholder="Cidade, unidade ou porto" value={o.destino} onChange={mo('destino')} erro={erros['operacao.destino']} />
                </>
              ) : (
                <>
                  <Lista nome="unidade" rotulo="Unidade de preferência" opcional value={o.unidade} onChange={mo('unidade')} ajuda={o.unidade && !atendem.some(u => u.slug === o.unidade) ? 'Esta unidade não divulga este serviço. O comercial indica a melhor opção.' : undefined}>
                    <option value="">Ainda não sei</option>
                    {unidades.map(u => (
                      <option key={u.slug} value={u.slug}>
                        {u.nome}
                      </option>
                    ))}
                  </Lista>
                  <Campo nome="origem" rotulo={servico === 'fertilizantes' ? 'Cidade de entrega' : 'Cidade de origem da carga'} opcional value={servico === 'fertilizantes' ? o.destino : o.origem} onChange={mo(servico === 'fertilizantes' ? 'destino' : 'origem')} />
                </>
              )}
              <Campo nome="previsao" rotulo="Quando" opcional type="month" value={o.previsao} onChange={mo('previsao')} />
              <Area nome="info" rotulo="Observações" opcional value={o.info} onChange={mo('info')} largo maxLength={2000} />
            </div>
          </>
        )}
        {etapa === 2 && (
          <>
            <h2 ref={titulo} tabIndex={-1}>
              Para quem respondemos?
            </h2>
            {vai && <p className="cot-vai">Este pedido vai para: {vai}.</p>}
            <div className="campos">
              <Campo nome="nome" rotulo="Nome" autoComplete="name" value={c.nome} onChange={mc('nome')} erro={erros['contato.nome']} />
              <Campo nome="empresa" rotulo="Empresa ou propriedade" opcional autoComplete="organization" value={c.empresa} onChange={mc('empresa')} />
              <Campo nome="telefone" rotulo="Telefone com DDD" type="tel" autoComplete="tel" value={c.telefone} onChange={mc('telefone')} erro={erros['contato.telefone']} />
              <Campo nome="email" rotulo="E-mail" type="email" autoComplete="email" value={c.email} onChange={mc('email')} erro={erros['contato.email']} />
              <Campo nome="cidade" rotulo="Sua cidade" opcional autoComplete="address-level2" value={c.cidade} onChange={mc('cidade')} />
              <Lista nome="preferencia" rotulo="Prefere resposta por" value={c.preferencia} onChange={mc('preferencia')}>
                <option value="telefone">Telefone</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">E-mail</option>
              </Lista>
            </div>
            <Aceite marcado={aceite} mudar={v => (setAceite(v), corrigiu('aceite'))} erro={erros.aceite} para="responder a este pedido" />
            <Isca valor={isca} mudar={setIsca} />
          </>
        )}
        <Falha texto={falha} />
        {etapa > 0 && (
          <div className="fila cot-pe">
            <Bt tom="fio" onClick={() => setEtapa(etapa - 1)}>
              <ArrowLeft aria-hidden="true" /> Voltar
            </Bt>
            <button type="submit" className="bt bt-grao" disabled={indo}>
              {etapa === 1 ? 'Continuar' : indo ? 'Enviando' : 'Enviar pedido de cotação'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
