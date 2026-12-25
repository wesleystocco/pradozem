# Pradozem: novo site

Duas partes que não se misturam:

- **Site público**: serviços, unidades, mapa com rotas, cotação, vagas e contato. Não mostra nada da operação.
- **Área do gestor** (`/painel`, com senha): silos, temperatura, esteiras, fila, expedição, caminhões na estrada e alertas, além de pedidos, currículos e acessos. No celular pode ser instalada como aplicativo.

## Rodar

Precisa de Node 22 ou mais novo.

```bash
npm install
cp .env.example .env   # defina ADMIN_EMAIL e ADMIN_SENHA (12 caracteres ou mais)
npm run dev            # site em http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run build` | Monta o site em `dist/`, com um HTML pronto por página, sitemap e robots |
| `npm start` | Sobe o servidor (site montado, API e painel) na porta `PORT` |
| `npm run build:demo` | Gera `dist-demo/index.html`, um arquivo só, com dados fictícios e sem servidor |
| `npm run teste` / `npm run tipos` | Testes e checagem de tipos |

## Publicar

1. Confira com a empresa cada item de `docs/CONFIRMAR.md`.
2. Num serviço que rode Node (Render, Railway, VPS), use `npm ci --include=dev && npm run build` e `npm start`.
3. Crie um Postgres e informe `DATABASE_URL`. Enquanto ela faltar em produção, o site abre, mas o painel e os envios ficam fechados, para nada se perder. O banco embutido (`DADOS`) serve para desenvolvimento ou para uma máquina com disco permanente.
4. Defina `NODE_ENV=production` (cookie seguro e HSTS), `PROXY=1` se houver proxy, e o canal de aviso por e-mail.
5. Só então `PUBLICO=1`. Sem isso, o site pede ao Google para não aparecer.

## Onde fica cada coisa

| Pasta | Conteúdo |
|---|---|
| `web/src/telas`, `comp` | Páginas e componentes do site público |
| `web/src/gestor` | Central de silos, estrada e alertas |
| `web/src/painel` | Entrada, menu e módulos do escritório |
| `web/src/mapa` | Mapa do estado, rotas, distâncias e veículos |
| `server/operacao/real.ts` | A operação da empresa, gravada no banco |
| `server/operacao/simulador.ts` | Dados de exemplo, para treinar e apresentar |
| `shared` | Unidades, regras dos formulários e encaminhamento, usados pelo site e pelo servidor |
| `server` | API, banco, login, envio de avisos |

## Quem vê o quê

| Perfil | Acesso |
|---|---|
| Administração | Tudo, inclusive criar e remover acessos |
| Gestão da operação | Silos, estrada e alertas das seis unidades |
| Operação de uma unidade | O mesmo, só da unidade dele |
| Comercial | Pedidos do site |
| Recursos humanos | Vagas e currículos |
| Conteúdo | Unidades e contatos do site |

A regra é aplicada no servidor: sem sessão a resposta é 401, e perfil sem permissão recebe 403. Os dados de silo nunca vão para o navegador de quem não tem acesso. Todo comando fica no registro com data e autor.

## Dados reais

No primeiro acesso o painel mostra um exemplo e pergunta se é para usar os dados da empresa. A troca fica em **Dados**, e uma coisa não apaga a outra. Com os dados da empresa:

1. Em **Dados**, ajuste a divisão dos silos de cada unidade. O número de silos das filiais é ilustrativo.
2. Em **Silos**, lance o estoque de cada bateria.
3. No dia a dia, registre a chegada do caminhão, escolha o silo e confirme o peso da balança. A saída segue o mesmo caminho.
4. Lance a temperatura à mão ou ligue a termometria (`docs/SENSORES.md`). O alerta de ponto quente sai sozinho.
5. Em **Estrada**, registre as viagens. Sem rastreador, a posição é estimada pela hora de saída.

Aeração e linha parada são anotações: o painel não aciona equipamento. Use uma única instância do servidor, porque os lançamentos são postos em fila na memória dele.

Créditos em `docs/CREDITOS.md`.
