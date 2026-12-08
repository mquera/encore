# Banc de comentaris i mode gratuït

Encore té tres maneres de generar el xat, i es trien a Configuració:

| Mode | Cost | Com funciona |
|---|---|---|
| Gratis, sense IA | 0 € | Tria comentaris del banc segons el que dius |
| Gemini | 0 € (pla gratuït amb límit diari) | Gemini escriu cada tanda en directe |
| Claude | Uns cèntims cada 10 minuts amb Haiku | Claude escriu cada tanda en directe |

Amb Gemini o Claude, cada comentari que escriu la IA es guarda al banc del telèfon amb el seu idioma, la seva intenció (salutació, pregunta, resposta, broma…) i els seus temes. Així el mode gratuït té cada vegada més material.

## Com tria comentaris el mode gratuït

1. Agafa el que has dit en els darrers segons (o el que has escrit al xat).
2. Busca paraules clau de 31 temes en català, castellà i anglès (`src/data/topics.json`): música, menjar, viatges, futbol, feina, etc.
3. Mira si has saludat, t'has acomiadat, has fet una pregunta, has rigut o portes més de 12 segons callat.
4. Tria comentaris que encaixin: si preguntes sobre menjar, respostes sobre menjar; si saludes, salutacions; si calles, "hola? se congeló?".
5. No repeteix cap comentari dins del mateix directe fins que se n'acaben.

Els comentaris surten només en anglès, en castellà o barrejats (per defecte, 75% anglès i 25% castellà), segons el que triïs. L'idioma de cada comentari no depèn del que parlis tu: si parles en castellà, també et poden respondre en anglès, i al revés. Tu pots parlar en català, castellà o anglès; ho tries a "Idioma en què parles tu".

## Omplir el banc

Hi ha dos bancs:

- **El banc inclòs a l'app** (`public/bank-seed.json`). Es puja a GitHub i el té qualsevol instal·lació. S'omple des de l'ordinador:

  ```bash
  # una vegada: crea el fitxer .env (no es puja a GitHub) amb la teva clau
  echo GEMINI_API_KEY=la_teva_clau > .env

  npm run harvest                    # 50 peticions, unes 3.000 frases
  npm run harvest -- --rounds 200    # més, si la quota ho permet
  ```

  Cada petició demana 60 comentaris per a una situació a l'atzar (idioma, tipus de públic, tema i què està fent el streamer). Entre peticions espera 13 segons per no passar el límit per minut del pla gratuït. Quan s'acaba la quota del dia, s'atura i desa el que tingui. Després cal fer commit i push perquè l'app publicada el tingui.

- **El banc del telèfon** (IndexedDB). S'omple sol als directes amb Gemini o Claude, i també amb el botó "Omplir el banc amb Gemini" de Configuració. Es pot exportar en JSON.

## Límits del pla gratuït de Gemini

Google no publica límits fixos per al pla gratuït; es consulten a AI Studio, a la pàgina de límits del projecte. Segons guies d'octubre de 2026, Flash tenia uns 20 peticions al dia i Flash-Lite bastants més. Per això el model per defecte és `gemini-3.5-flash-lite`. Amb el pla gratuït, Google pot fer servir el contingut que envies per millorar els seus productes (segons la seva pàgina de preus).
