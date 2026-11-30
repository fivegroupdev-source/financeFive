# Mercado Pago Checkout

A integração usa pré-aprovação recorrente do Mercado Pago para assinaturas mensais.

## Secret do Supabase

Configure o token no projeto Supabase, sem colocá-lo no frontend:

```bash
supabase secrets set MERCADOPAGO_ACCESS_TOKEN=APP_USR-...
supabase secrets set PUBLIC_APP_URL=https://seu-dominio-publico.com
```

Use um Access Token de produção para cobranças reais. Nunca inclua o token em arquivos versionados.
`PUBLIC_APP_URL` deve ser o endereço público do aplicativo, com `https://`. Não use `localhost`.

## Deploy das funções

```bash
supabase functions deploy create-checkout-session
supabase functions deploy register-paid-checkout
supabase functions deploy mercadopago-webhook
```

## Webhook

Configure no Mercado Pago o endpoint:

`https://<project-ref>.supabase.co/functions/v1/mercadopago-webhook`

Habilite notificações de pagamentos e assinaturas/preapprovals.

O webhook consulta a assinatura diretamente na API do Mercado Pago antes de atualizar `subscriptions` e `profiles`.

## Verificação

Confirme que existem os planos `individual` e `familia` com `period = monthly` e `is_active = true`.

Os valores vêm da tabela `plans`. Depois do checkout, confirme:

- a assinatura autorizada no Mercado Pago;
- o registro correspondente em `subscriptions`;
- `profiles.subscription_status` como `authorized` ou `active`.

O cadastro pago usa `register-paid-checkout`. O frontend nunca recebe nem manipula o token do Mercado Pago.
