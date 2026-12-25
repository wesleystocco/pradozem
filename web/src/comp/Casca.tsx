/** Moldura do site: cabeçalho, rodapé e o canal de WhatsApp por assunto. */
import { Lock, Mail, Menu, MessageCircle, Phone, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { pagina } from '../../../shared/paginas.ts'
import { ESCRITORIOS } from '../../../shared/unidades.ts'
import { DEMO } from '../ambiente.ts'
import { useSite } from '../site.tsx'
import { cx, Ir, Logo } from './base.tsx'

const MENU = [
  ['/servicos', 'Serviços'],
  ['/unidades', 'Unidades'],
  ['/sobre', 'Sobre'],
  ['/trabalhe-conosco', 'Trabalhe conosco'],
] as const
export const ligar = (t: string) => `tel:+55${t.replace(/\D/g, '')}`
export const zap = (n: string, texto: string) => `https://wa.me/${n}?text=${encodeURIComponent(texto)}`
export const zapUnidade = (cidade: string) => `Olá! Acessei o site da Pradozem e gostaria de obter informações sobre a unidade de ${cidade}.`

function Cabecalho() {
  const [aberto, setAberto] = useState(false),
    { pathname } = useLocation(),
    [desceu, setDesceu] = useState(false),
    bt = useRef<HTMLButtonElement>(null)
  useEffect(() => setAberto(false), [pathname])
  useEffect(() => {
    const f = () => setDesceu(scrollY > 24)
    f()
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && (setAberto(false), bt.current?.focus())
    addEventListener('keydown', f)
    document.documentElement.classList.add('travado')
    return () => {
      removeEventListener('keydown', f)
      document.documentElement.classList.remove('travado')
    }
  }, [aberto])
  return (
    <header className={cx('topo', (desceu || aberto) && 'cheio')}>
      <a className="pular" href="#conteudo" onClick={e => { e.preventDefault(); const m = document.getElementById('conteudo'); m?.focus(); m?.scrollIntoView() }}>
        Ir para o conteúdo
      </a>
      <Link to="/" className="topo-logo" aria-label="Pradozem, página inicial">
        <Logo branca />
      </Link>
      <nav className={cx('topo-nav', aberto && 'aberto')} id="menu" aria-label="Principal">
        {MENU.map(([to, n]) => (
          <NavLink key={to} to={to}>
            {n}
          </NavLink>
        ))}
        <NavLink to="/contato" className="so-menu">
          Contato
        </NavLink>
        <Link to="/painel" className="so-menu" rel="nofollow">
          <Lock aria-hidden="true" /> Área do gestor
        </Link>
      </nav>
      <Ir to="/cotacao" tom="grao" className="topo-cta">
        Solicitar cotação
      </Ir>
      <button ref={bt} type="button" className="topo-menu" aria-expanded={aberto} aria-controls="menu" aria-label={aberto ? 'Fechar menu' : 'Abrir menu'} onClick={() => setAberto(!aberto)}>
        {aberto ? <X /> : <Menu />}
      </button>
    </header>
  )
}

function Rodape() {
  const { unidades, config } = useSite()
  return (
    <footer className="pe">
      <div className="lim pe-grade">
        <div className="pe-marca">
          <Logo branca />
          <p>Armazenagem, movimentação e transporte de grãos no Rio Grande do Sul desde 1960.</p>
          <a href={ligar(config.telefone)}>{config.telefone}</a>
        </div>
        <nav aria-label="Unidades">
          <h2>Unidades</h2>
          {unidades.map(u => (
            <Link key={u.slug} to={`/unidades/${u.slug}`}>
              {u.nome}
              {u.matriz && ' (matriz)'}
            </Link>
          ))}
        </nav>
        <nav aria-label="Site">
          <h2>Site</h2>
          {MENU.map(([to, n]) => (
            <Link key={to} to={to}>
              {n}
            </Link>
          ))}
          <Link to="/contato">Contato</Link>
        </nav>
        <nav aria-label="Privacidade e redes">
          <h2>Mais</h2>
          <Link to="/privacidade">Política de privacidade</Link>
          <Link to="/cookies">Cookies</Link>
          <Link to="/contato?assunto=privacidade">Pedidos sobre meus dados</Link>
          <a href="https://www.instagram.com/pradozem_ltda/" target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
          <a href="https://www.linkedin.com/company/pradozem-comercio-servicos-e-transporte" target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
        </nav>
      </div>
      <p className="lim pe-fim">
        Escritórios em {ESCRITORIOS.map(e => e.nome).join(' e ')}. Pradozem Comércio, Serviços e Transporte.{' '}
        <Link to="/painel" rel="nofollow">
          <Lock aria-hidden="true" /> Área do gestor
        </Link>
      </p>
    </footer>
  )
}

/** Botão flutuante: a pessoa escolhe o assunto e cai no contato certo, com a mensagem pronta. */
function Zap() {
  const { unidades, config } = useSite(),
    [aberto, setAberto] = useState(false),
    [tema, setTema] = useState<string | null>(null),
    [quieto, setQuieto] = useState(true),
    cx1 = useRef<HTMLDivElement>(null),
    bt = useRef<HTMLButtonElement>(null)
  // Não cobre a primeira tela: aparece quando a pessoa começa a descer.
  useEffect(() => {
    const f = () => setQuieto(scrollY < 260)
    f()
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  useEffect(() => {
    if (!aberto) return setTema(null)
    const f = (e: KeyboardEvent) => e.key === 'Escape' && (setAberto(false), bt.current?.focus()),
      g = (e: PointerEvent) => !cx1.current?.contains(e.target as Node) && setAberto(false)
    addEventListener('keydown', f)
    addEventListener('pointerdown', g)
    return () => {
      removeEventListener('keydown', f)
      removeEventListener('pointerdown', g)
    }
  }, [aberto])
  const oi = 'Olá! Acessei o site da Pradozem e gostaria de '
  const temas = [
    { id: 'armazenagem', nome: 'Armazenagem de grãos', msg: `${oi}falar com o comercial sobre armazenagem.`, n: config.whatsapp.armazenagem, e: config.email.armazenagem },
    { id: 'fretes', nome: 'Fretes e transporte', msg: `${oi}falar com o comercial sobre fretes.`, n: config.whatsapp.fretes, e: config.email.logistica },
    { id: 'rh', nome: 'Vagas e currículo', msg: `${oi}falar com o RH.`, n: config.whatsapp.rh, e: config.email.rh },
    { id: 'geral', nome: 'Outro assunto', msg: `${oi}mais informações.`, n: config.whatsapp.geral, e: config.email.geral },
  ]
  const un = unidades.find(u => `u:${u.slug}` === tema),
    alvo = un ? { nome: `Unidade ${un.nome}`, msg: zapUnidade(un.nome), n: un.whatsapp, e: un.email, tel: un.telefones[0] } : { ...temas.find(t => t.id === tema)!, tel: config.telefone }
  return (
    <div className={cx('zap', quieto && !aberto && 'quieto')} ref={cx1}>
      {aberto && (
        <div className="zap-cx" role="dialog" aria-label="Falar com a Pradozem">
          {!tema && (
            <>
              <h2>Sobre o que você quer falar?</h2>
              <div className="zap-lista">
                {temas.map(t => (
                  <button key={t.id} type="button" onClick={() => setTema(t.id)}>
                    {t.nome}
                  </button>
                ))}
              </div>
              <h3>Ou direto com uma unidade</h3>
              <div className="zap-cidades">
                {unidades.map(u => (
                  <button key={u.slug} type="button" onClick={() => setTema(`u:${u.slug}`)}>
                    {u.nome}
                  </button>
                ))}
              </div>
            </>
          )}
          {tema && (
            <>
              <button type="button" className="elo" onClick={() => setTema(null)}>
                Trocar assunto
              </button>
              <h2>{alvo.nome}</h2>
              {alvo.n ? (
                <>
                  <p className="zap-msg">{alvo.msg}</p>
                  <a className="bt bt-verde" href={zap(alvo.n, alvo.msg)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden="true" /> Abrir conversa no WhatsApp
                  </a>
                </>
              ) : (
                <p>Este setor atende por telefone e e-mail.</p>
              )}
              <a className="bt bt-fio" href={ligar(alvo.tel)}>
                <Phone aria-hidden="true" /> Ligar para {alvo.tel}
              </a>
              <a className="bt bt-fio" href={`mailto:${alvo.e}?subject=${encodeURIComponent(`Contato pelo site: ${alvo.nome}`)}&body=${encodeURIComponent(alvo.msg)}`}>
                <Mail aria-hidden="true" /> Enviar e-mail
              </a>
            </>
          )}
        </div>
      )}
      <button ref={bt} type="button" className="zap-bt" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        {aberto ? <X aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
        <span>{aberto ? 'Fechar' : 'Fale conosco'}</span>
      </button>
    </div>
  )
}

export function Casca() {
  const { pathname, hash } = useLocation(),
    { config } = useSite(),
    antes = useRef(pathname)
  useEffect(() => {
    const p = pagina(pathname)
    if (p) document.title = p.titulo
    if (hash && !DEMO) document.getElementById(hash.slice(1))?.scrollIntoView()
    else if (antes.current !== pathname) {
      scrollTo({ top: 0, behavior: 'instant' })
      document.getElementById('conteudo')?.focus({ preventScroll: true })
    }
    antes.current = pathname
  }, [pathname, hash])
  return (
    <>
      {DEMO && <p className="faixa-demo">Demonstração: nenhum formulário é enviado à Pradozem. <Link to="/painel">Abrir a área do gestor</Link></p>}
      {config.aviso && <p className="faixa-aviso">{config.aviso}</p>}
      <Cabecalho />
      <main id="conteudo" tabIndex={-1}>
        <Outlet />
      </main>
      <Rodape />
      <Zap />
    </>
  )
}
