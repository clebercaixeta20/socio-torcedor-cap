# Sócio Torcedor CAP

Aplicação web/PWA do programa Sócio Torcedor do Clube Atlético Patrocinense.

## Tecnologias
- Next.js 16
- React 19
- Supabase Auth e banco de dados
- Deploy pela Vercel

## Variáveis de ambiente
Configure na Vercel:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY

A chave publishable do Supabase pode ser usada no campo NEXT_PUBLIC_SUPABASE_ANON_KEY. Nunca coloque a chave secret/service_role no navegador.

## Desenvolvimento
```bash
npm install
npm run dev
```

## Situação desta versão
Esta primeira etapa implementa a estrutura Next.js, cadastro e login pelo Supabase, leitura dos planos e benefícios públicos e área inicial do torcedor. Valores oficiais só aparecem quando forem cadastrados pelo clube.

Pagamentos, emissão/validação de QR Code, gestão de parceiros e painel administrativo ainda precisam de fluxos de servidor e políticas RLS específicas antes de serem ativados. Não processe pagamentos nem use esta versão como sistema de cobrança em produção.
