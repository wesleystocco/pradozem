# Ligar sensores e rastreadores

Gere a chave em **Dados > Sensores e rastreadores**. Ela aparece uma vez só; o banco guarda apenas o resumo. Trocar ou cancelar a chave corta o acesso na hora.

Os dois endereços só gravam. Eles nunca devolvem dados da operação.

## Temperatura

```bash
curl -X POST https://ENDERECO/api/sensores/temperatura \
  -H "Authorization: Bearer CHAVE" -H "Content-Type: application/json" \
  -d '{"unidade":"passo-fundo","silo":"B3","temp":[19.8,20.1,20.4,20.2,20.0,19.9,19.7]}'
```

`temp` vai do piso para o topo, com 7 valores por nível (um por cabo) e até 9 níveis. O silo precisa ter estoque lançado. Se a termometria tiver outro número de cabos ou níveis, ajuste `CABOS` e `NIVEIS` em `shared/operacao.ts` antes de começar.

## Posição do caminhão

```bash
curl -X POST https://ENDERECO/api/sensores/posicao \
  -H "Authorization: Bearer CHAVE" -H "Content-Type: application/json" \
  -d '{"placa":"IAB1C23","lat":-29.1,"lon":-52.6}'
```

A placa precisa ter uma viagem aberta em **Estrada**. O ponto é encaixado no trecho mais próximo da rota.

Unidades: `passo-fundo`, `rio-grande`, `cachoeira-do-sul`, `bage`, `cruz-alta`, `lagoa-vermelha`.

## O que pedir a cada fornecedor

| Dado | De onde costuma vir |
|---|---|
| Temperatura por cabo e nível | Sistema de termometria (API, Modbus TCP, OPC UA ou arquivo exportado) |
| Posição dos caminhões | Rastreador da frota (webhook ou API) |

Um programa pequeno na rede da unidade lê o equipamento e chama o endereço. Não abra o CLP para a internet.

## Limites

- O painel não liga ventilador, correia nem secador: aeração e linha parada são anotações da equipe. Acionamento remoto exige intertravamento no CLP, projeto elétrico e aprovação da segurança do trabalho.
- O alerta de ponto quente dispara 5 °C acima da média do silo e o de atenção, 3 °C. O valor fica em `PONTO_QUENTE`, em `shared/operacao.ts`, e deve ser revisto pelo responsável técnico.
