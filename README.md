# Camp Conecta

Diretório de networking criado para reunir as apresentações dos participantes de um evento. A comunidade pode buscar perfis, filtrar por segmento ou papel, marcar conexões e cadastrar ou atualizar perfis.

## Rodar localmente

Com Node.js 24 ou superior:

```sh
npm install --legacy-peer-deps
npm start
```

Abra [127.0.0.1:3000](http://127.0.0.1:3000). O painel carrega dois perfis fictícios de `data/example-directory.json`. As alterações feitas no formulário são salvas localmente em SQLite.

## Adaptar para seu evento

- Use o JSON de exemplo como referência para sua base, ajuste `eventTitle` e aponte `CAMP_DIRECTORY_PATH` para o arquivo. Copie `.env.example` para `.env` se quiser configurar isso localmente.
- Se você tiver uma exportação do WhatsApp, coloque o arquivo de texto em `.private/whatsapp-chat.txt` e rode `npm run export:directory`. Confira os perfis autorizados para publicação no JSON gerado em `data/public-directory.json`.
- Personalize os textos e a identidade visual em `src/App.tsx`, `src/components/HeroOverview.tsx` e `src/components/ui/CampLogo.tsx`.
- O formulário pede nome completo, cidade, segmento e papel (Especialista ou Estrategista). Instagram e LinkedIn são opcionais. Segmentos novos ficam disponíveis para quem preencher o formulário depois.
- O cadastro e a edição comunitária são abertos. Qualquer visitante pode editar os perfis do diretório, como no painel original.

## Publicar

Rode `npm run build` e inicie o servidor com `NODE_ENV=production npm start`. Configure `APP_URL` com a origem HTTPS do seu site e `CAMP_DATA_PATH` com o caminho do SQLite em um volume persistente.

## Licença

O código e os exemplos foram disponibilizados sob a [licença MIT](LICENSE). Você pode usar, adaptar e redistribuir o projeto mantendo o aviso de licença.
