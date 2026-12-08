# Encore

App personal per fer directes simulats davant de fans generats per IA, inspirada en Parallel Live. Té totes les funcions de pagament de Parallel Live obertes i sense subscripció, i es pot fer servir gratis del tot.

És una web app (PWA): s'obre a Safari, s'afegeix a la pantalla d'inici de l'iPhone i funciona a pantalla completa com una app. No passa per l'App Store i no cal compte de desenvolupador d'Apple.

## Què fa

- Directe amb la càmera frontal o posterior, comptador d'espectadors, temporitzador, cors i xat que puja.
- Els fans t'escolten (reconeixement de veu de Safari) i reaccionen al que dius. Els comentaris surten d'un banc gratuït, de Gemini (pla gratuït) o de Claude (de pagament). Vegeu [docs/BANC.md](docs/BANC.md).
- Els fans escriuen en castellà, en anglès o barrejats. Tu pots parlar en català, castellà o anglès.
- Si actives la visió, de tant en tant els fans reben un fotograma de la càmera i comenten el que veuen.
- Tu tries el màxim d'espectadors abans de cada directe, de 10 a 30.000.
- Regals amb animació (rosa, cor, cafè, estrella, corona, diamant, coet, univers) i monedes.
- Toques un comentari per fixar-lo i els fans reaccionen a la teva resposta.
- Pots escriure al xat si no vols parlar.
- Mode joc: apuntes la càmera posterior a una pantalla i els fans comenten la partida.
- Gravació del directe amb els comentaris sobreimpresos, desable a Fotos.
- Seguidors, nivells de fama, ratxa diària, rècord d'espectadors i historial.
- Resum de cada directe amb paraules per minut.
- Tres tipus de públic: fans que t'estimen, públic realista i públic exigent.
- Fans en català, castellà o anglès.

Sense cap clau, l'app funciona amb el banc de comentaris.

## Desenvolupament

```bash
npm install
npm run dev      # servidor local, també accessible des de la xarxa local
npm run build    # comprova tipus i genera dist/
npm run icons    # regenera les icones PNG
npm run harvest  # omple el banc de comentaris amb Gemini (cal GEMINI_API_KEY a .env)
```

Requereix Node 20 o posterior.

## Documentació

- [docs/INSTALLAR-IPHONE.md](docs/INSTALLAR-IPHONE.md): com tenir-la a l'iPhone.
- [docs/FUNCIONALITATS.md](docs/FUNCIONALITATS.md): comparació amb Parallel Live, funció per funció.
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): com està feta per dins.
- [docs/BANC.md](docs/BANC.md): el banc de comentaris i el mode gratuït.
