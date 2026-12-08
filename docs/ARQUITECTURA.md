# Arquitectura

Web app estàtica feta amb Vite i TypeScript, sense framework. No hi ha servidor propi: el telèfon parla directament amb Gemini o Claude amb la clau que hi guardes, o no parla amb ningú en el mode banc.

```
src/
  main.ts            enrutador de pantalles
  styles.css         estil (tema fosc, pensat per a iPhone)
  ai/schema.ts       format comú dels comentaris (Zod) i prompt
  ai/gemini.ts       comentaris amb Gemini (pla gratuït)
  ai/claude.ts       comentaris amb Claude
  bank/store.ts      banc de comentaris: llavor inclosa + IndexedDB
  bank/engine.ts     mode gratuït: analitza el que dius i tria del banc
  bank/builtin.ts    frases bàsiques escrites a mà
  bank/harvest.ts    prompts per omplir el banc amb Gemini
  data/topics.json   temes amb paraules clau (ca/es/en) i intencions
  live/media.ts      càmera, micròfon, fotogrames i reconeixement de veu
  live/audience.ts   simulació del nombre d'espectadors i m'agrades
  live/recorder.ts   gravació (MediaRecorder sobre un canvas)
  data/gifts.ts      catàleg de regals
  data/fans.ts       noms d'usuari i colors d'avatar
  lib/store.ts       configuració, perfil i progrés a localStorage
  lib/videos.ts      gravacions a IndexedDB, compartir i desar
  lib/dom.ts         helper per crear elements i icones
  ui/*.ts            pantalles: benvinguda, inici, directe, resum, historial, configuració
public/
  manifest.webmanifest, sw.js, icons/   el que fa que sigui instal·lable
  bank-seed.json     banc de comentaris inclòs a l'app
scripts/
  harvest.ts         omple bank-seed.json amb Gemini (npm run harvest)
```

## Flux del directe

1. `live.ts` obre la càmera i el micròfon i arrenca el reconeixement de veu.
2. Cada segon, `Audience.tick` actualitza espectadors i m'agrades. Els espectadors creixen cap al màxim triat a l'inici (com a molt 30.000) i baixen si calles.
3. Quan la cua de comentaris té menys de 3 elements, o has dit text nou, o has fixat un comentari, es demana una tanda nova al proveïdor triat (banc, Gemini o Claude).
4. La crida envia el que has dit recentment, un fragment del que vas dir abans, els últims comentaris (per no repetir-los), el tipus de públic, l'idioma i, de vegades, un fotograma JPEG de 512 px.
5. La IA retorna una llista `{user, text, lang, intent, topics, gift, follows}` validada amb Zod, i es guarda al banc. Els comentaris surten a poc a poc i el ritme depèn del nombre d'espectadors i de la velocitat del xat.
6. Si la crida falla, la clau no és bona o s'acaba la quota, el directe continua amb el banc.
7. En acabar es desa el resum a l'historial, s'actualitzen seguidors, monedes i ratxa, i la gravació es guarda a IndexedDB.

## Decisions

- **Clau al navegador.** L'SDK es crea amb `dangerouslyAllowBrowser: true`. Per a una app pública seria un error, però aquesta és d'un sol usuari i la clau no surt del seu telèfon. Si mai es comparteix, cal posar un servidor intermedi que guardi la clau.
- **Model.** Per defecte Claude Haiku 5.5 amb `effort: "low"`, el més ràpid i barat. Opus 5.5 i Sonnet 5.5 es poden triar a Configuració i porten activat el `fallbacks: "default"` del servidor per si un model declina una petició. Haiku no té aquest mecanisme.
- **Sortida estructurada.** `client.beta.messages.parse` amb `betaZodOutputFormat` garanteix JSON vàlid i evita haver de netejar text.
- **Sense historial de conversa.** Cada tanda és una crida independent amb el context resumit. Així el cost no creix amb la durada del directe.
