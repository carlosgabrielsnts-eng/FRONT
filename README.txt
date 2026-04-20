FRONTEND ARGOS RJ

Hospedar esta pasta na Netlify.
Arquivos principais:
- index.html
- login.html
- loja.html
- checkout.html
- dashboard.html
- faq.html
- regras.html
- suporte.html
- auth/discord/callback/index.html

Antes de publicar:
1) Edite scripts/config.js
2) Troque __BACKEND_URL__ pela URL real do Render
3) Troque __DISCORD_CLIENT_ID__ pelo client id do seu app Discord
4) No Discord Developer Portal, configure a redirect URI exatamente como:
   http://argosrj.netlify.app/auth/discord/callback

Se o Discord reclamar de mismatch, cadastre também a versão HTTPS:
https://argosrj.netlify.app/auth/discord/callback

AJUSTE NOVO DO LOGIN DISCORD:
- redirectUri agora usa automaticamente o dominio atual do frontend (ex.: https://argosrj.netlify.app/auth/discord/callback)
- callback ganhou fallback de state em localStorage
- pagina da callback foi corrigida para carregar assets corretamente
