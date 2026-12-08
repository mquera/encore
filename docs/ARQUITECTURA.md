# Arquitectura

Web app estàtica feta amb Vite i TypeScript, sense framework. No hi ha servidor propi: el telèfon parla directament amb l'API d'Anthropic amb la clau que hi guardes.

```
src/
  main.ts            enrutador de pantalles
  styles.css         estil (tema fosc, pensat per a iPhone)
  ai/fans.ts         crida a Claude: genera tandes de comentaris en JSON estructurat
  live/media.ts      càmera, micròfon, fotogrames i reconeixement de veu
  live/audience.ts   simulació del nombre d'espectadors i m'agrades
  live/recorder.ts   gravació (MediaRecorder sobre un canvas)
  data/gifts.ts      catàleg de regals
  data/fans.ts       noms d'usuari i comentaris predefinits sense IA
  lib/store.ts       configuració, perfil i progrés a localStorage
  lib/videos.ts      gravacions a IndexedDB, compartir i desar
  lib/dom.ts         helper per crear elements i icones
  ui/*.ts            pantalles: benvinguda, inici, directe, resum, historial, configuració
public/
  manifest.webmanifest, sw.js, icons/   el que fa que sigui instal·lable
```

## Flux del directe

1. `live.ts` obre la càmera i el micròfon i arrenca el reconeixement de veu.
2. Cada segon, `Audience.tick` actualitza espectadors i m'agrades. Els espectadors creixen cap al màxim triat a l'inici (com a molt 30.000) i baixen si calles.
3. Quan la cua de comentaris té menys de 3 elements, o has dit més de 60 caràcters nous, o has fixat un comentari, es demana una tanda nova a `generateFanComments`.
4. La crida envia el que has dit recentment, un fragment del que vas dir abans, els últims comentaris (per no repetir-los), el tipus de públic, l'idioma i, de vegades, un fotograma JPEG de 512 px.
5. Claude retorna una llista `{user, text, gift, follows}` validada amb Zod. Els comentaris surten a poc a poc i el ritme depèn del nombre d'espectadors i de la velocitat del xat.
6. Si la crida falla o no hi ha clau, s'omple la cua amb comentaris predefinits de `data/fans.ts`.
7. En acabar es desa el resum a l'historial, s'actualitzen seguidors, monedes i ratxa, i la gravació es guarda a IndexedDB.

## Decisions

- **Clau al navegador.** L'SDK es crea amb `dangerouslyAllowBrowser: true`. Per a una app pública seria un error, però aquesta és d'un sol usuari i la clau no surt del seu telèfon. Si mai es comparteix, cal posar un servidor intermedi que guardi la clau.
- **Model.** Per defecte Claude Haiku 5.5 amb `effort: "low"`, el més ràpid i barat. Opus 5.5 i Sonnet 5.5 es poden triar a Configuració i porten activat el `fallbacks: "default"` del servidor per si un model declina una petició. Haiku no té aquest mecanisme.
- **Sortida estructurada.** `client.beta.messages.parse` amb `betaZodOutputFormat` garanteix JSON vàlid i evita haver de netejar text.
- **Sense historial de conversa.** Cada tanda és una crida independent amb el context resumit. Així el cost no creix amb la durada del directe.
