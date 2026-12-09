// Lines for party use: the secret buttons (hype, laughs, "who is she?") and the
// comments about the people on camera with the streamer, by name.
// {name} is the person, {host} the streamer, {a}/{b} two girls on camera.

export type PersonKind = "her" | "him";

export interface Person {
  name: string;
  kind: PersonKind;
  addedAt: number;
}

type L = { es: string[]; en: string[] };

export const ASK: Record<PersonKind, L> = {
  her: {
    es: ["quien es ella??", "QUIEN ES ELLA", "y esa chica?", "preséntanosla!!", "como se llama??", "nombre de ella pls", "espera quien es", "presentala ya", "hola chica nueva", "quien es la chica de al lado", "nombre nombre nombre", "eh eh quien es"],
    en: ["who is she??", "WHO IS THAT", "introduce her!!", "what's her name", "name pls", "wait who's that", "who's the girl??", "hold on who is she", "we need a name", "intro her rn", "hi new girl", "ok but who is she"],
  },
  him: {
    es: ["y ese quien es?", "quien es tu amigo", "presenta a tu colega", "quien es ese jajaja", "nombre del amigo", "y este?", "quien ha invitado a este", "presentalo"],
    en: ["who's the guy?", "who is that lol", "introduce your friend", "who's your buddy", "name of the friend?", "and this guy?", "who invited him lol", "intro the bro"],
  },
};

export const HELLO: Record<PersonKind, L> = {
  her: {
    es: ["HOLA {NAME}", "hola {name}!!", "{name} que nombre más bonito", "{NAME}!!!", "bienvenida {name}", "{name} saluda!!", "hola {name} te queremos", "{name} ya es la favorita"],
    en: ["HI {NAME}", "hey {name}!!", "{name} pretty name", "{NAME}!!!", "welcome {name}", "{name} say hi!!", "we love you {name}", "{name} is already my fav"],
  },
  him: {
    es: ["HOLA {NAME}", "que pasa {name}", "{name} jajaja", "{NAME}!!!", "{name} saluda hombre", "ese {name}", "{name} el mejor"],
    en: ["YO {NAME}", "what's up {name}", "{name} lol", "{NAME}!!!", "{name} say hi bro", "{name} the legend", "hey {name}"],
  },
};

export const ABOUT: Record<PersonKind, L> = {
  her: {
    es: [
      "{name} tiene mejor vibe que tú", "{name} habla tú, que el directo es mejor", "{host} y {name} hacen buena pareja",
      "shippeo {host} y {name}", "{name} pásate al directo más a menudo", "que alguien le de un micro a {name}",
      "{name} di algo!!", "{name} sálvanos de este directo jajaja", "{name} es la main character ahora",
      "{name} qué sonrisa", "{name} queremos saber tu opinión", "{name} no le hagas caso jajaja",
      "{host} te estás poniendo nervioso con {name}", "{name} > todos", "team {name}", "{name} es un 10",
      "{host} no la dejes escapar", "{name} pon tu insta", "{name} que pinta de buena gente",
      "{host} mírala cuando te habla jaja", "{name} ríete otra vez", "{name} tiene que salir en todos los directos",
      "se nota que {name} te gusta", "{name} cuéntanos algo de {host}", "ok {name} manda aquí",
      "{name} no te vayas!!", "{host} invita a {name} a algo ya", "{name} cuánto aguantas a {host}",
      "{name} ha mejorado el directo un 200%", "{name} quédate que contigo hay más gente", "{name} tú eres la estrella hoy", "{host} hoy no eres el protagonista, es {name}", "{name} cuéntanos de qué os conocéis", "{name} qué opinas de {host} de verdad", "{name} sonríe otra vez a cámara", "{name} saluda a los de méxico", "{name} saluda a los de argentina", "otro directo con {name} ya", "{host} estás rojo jajaja", "{name} y {host} parecen de peli", "{name} tiene más carisma que todo el chat junto", "{name} enséñale a {host} a hablar jaja", "{name} el directo es tuyo", "{name} qué buen rollo transmites", "{host} disimula un poco que se nota", "{name} ignora a {host} y habla con nosotros", "{name} tienes tiktok?", "{name} vuelve mañana porfa", "{name} eres la mejor invitada", "{name} cuántos años os conocéis?", "{name} di hola a mi madre que nos ve", "se nota que {name} es la lista del grupo", "{name} no te rías que se pone nervioso", 
    ],
    en: [
      "{name} has better vibes than you", "{name} talk more pls", "{host} and {name} are cute together",
      "i ship {host} and {name}", "{name} come back every stream", "someone give {name} a mic",
      "{name} say something!!", "{name} save this stream lol", "{name} is the main character now",
      "{name} that smile", "{name} we want your opinion", "{name} don't listen to him lol",
      "{host} is getting nervous around {name}", "{name} > everyone", "team {name}", "{name} is a 10",
      "{host} don't let her go", "{name} drop your insta", "{name} seems so nice",
      "{host} look at her when she talks lol", "{name} laugh again", "{name} needs to be in every stream",
      "we can tell you like {name}", "{name} tell us something about {host}", "ok {name} is in charge now",
      "{name} don't leave!!", "{host} take {name} out already", "{name} how do you put up with him",
      "{name} is way out of your league bro", "chat is in love with {name}",
      "{name} made this stream 200% better", "{name} stay, viewers went up when you came", "{name} is the star tonight", "{host} you're not the main character anymore, {name} is", "{name} how did you two meet?", "{name} what do you really think of {host}", "{name} smile at the camera again", "{name} say hi to the uk", "{name} say hi to texas", "stream with {name} again pls", "{host} you're blushing lol", "{name} and {host} look like a movie couple", "{name} has more charisma than the whole chat", "{name} teach {host} how to talk lol", "{name} the stream is yours now", "{name} such good energy", "{host} be cool bro we can tell", "{name} ignore him and talk to us", "{name} do you have tiktok?", "{name} come back tomorrow pls", "{name} best guest ever", "{name} how long have you known him?", "{name} say hi to my mom she's watching", "{name} is clearly the smart one", "{name} stop laughing he's getting nervous", "{name} hi from brazil", "petition for {name} to get her own stream", "{name} you're glowing", 
    ],
  },
  him: {
    es: [
      "{name} está fatal jajaja", "{name} di algo", "quién invitó a {name}", "{name} parece que no ha dormido",
      "{name} el mejor del directo", "{name} canta algo", "{name} baila!!", "{name} tiene cara de liarla",
      "{name} vs {host}", "{name} necesita su propio directo", "{name} está robando el directo",
      "{name} cuenta un chiste", "{name} qué haces jajaja", "{name} cállate un poco jaja", "{name} el payaso del grupo",
      "{name} sal de la cámara jajaja", "{name} tiene más carisma que {host}", "{name} haz un saludo a tu madre",
      "{name} ese no es tu sitio", "{name} lleva 3 copas mínimo", "{name} vete a por bebida",
      "{name} enseña tus pasos de baile", "{name} quién te ha vestido hoy jajaja", "{name} pide perdón al chat", "{name} di tu frase mítica", "{name} cuántos cubatas llevas", "{name} haz una imitación de {host}", "{name} no te duermas", "{name} el que más grita siempre", "{name} danos un consejo para ligar jaja", "{name} y {host} quién es más pesado?", "{name} saluda a la cámara bien", "mañana {name} no se acuerda de nada", "{name} reto: 10 flexiones ya", "{name} pon una canción", "{name} el dj de la noche", 
    ],
    en: [
      "{name} is a mess lol", "{name} say something", "who invited {name}", "{name} looks like he didn't sleep",
      "{name} best part of the stream", "{name} sing something", "{name} dance!!", "{name} looks like trouble",
      "{name} vs {host}", "{name} needs his own stream", "{name} is stealing the stream",
      "{name} tell a joke", "{name} what are you doing lol", "{name} chill a bit lol", "{name} the clown of the group",
      "{name} get out of the frame lol", "{name} has more rizz than {host}", "{name} say hi to your mom",
      "{name} is at least 3 drinks in", "{name} go get drinks",
      "{name} show us your dance moves", "{name} who dressed you today lol", "{name} apologize to chat", "{name} say your famous line", "{name} how many drinks so far", "{name} do an impression of {host}", "{name} don't fall asleep", "{name} is always the loudest", "{name} give us dating advice lol", "{name} or {host}, who's more annoying?", "{name} wave properly", "{name} won't remember any of this tomorrow", "{name} challenge: 10 pushups now", "{name} play a song", "{name} dj of the night", 
    ],
  },
};

// Two or more girls on camera.
export const TWO_HER: L = {
  es: ["{a} y {b} las mejores", "team {a} o team {b}?", "{a} o {b}? no puedo elegir", "{a} y {b} se tienen que quedar", "{host} con {a} y {b}?? suerte", "{a} y {b} mejor que el directo entero", "{b} dile algo a {a}"],
  en: ["{a} and {b} are the best", "team {a} or team {b}?", "{a} or {b}? can't choose", "{a} and {b} have to stay", "{host} with {a} and {b}?? lucky", "{a} and {b} carrying this stream", "{a} and {b} duo is elite"],
};

export const HYPE: L = {
  es: ["VAMOOOOS", "ESTO ES HISTORIA", "el mejor directo del año", "no me lo creo", "QUE ALGUIEN LO GRABE", "fuegoooo", "ESTO SE DESCONTROLA", "brutal brutal brutal", "clip clip clip", "LEYENDA", "me he levantado del sofá"],
  en: ["LETS GOOOO", "THIS IS HISTORY", "best stream of the year", "no way", "SOMEONE CLIP THAT", "insane", "CHAT IS GOING CRAZY", "W STREAM", "clip it clip it", "LEGEND", "im screaming", "HUGE"],
};

export const LAUGH_LINES: L = {
  es: ["JAJAJAJAJA", "jajajaja no puedo", "me muero jajaja", "JAJAJ QUE", "llorando de risa", "jajajajajajaja", "no puedo más jajaja", "XDDD", "me ha dado algo jajaja"],
  en: ["LMAOOO", "HAHAHAHA", "im dead", "crying lmao", "LMAO WHAT", "hahahaha no way", "i can't breathe", "dying rn", "LOL LOL LOL"],
};

export const JOIN: L = {
  es: ["acabo de llegar", "quien viene del clip?", "me lo han pasado por whatsapp", "vengo de tiktok", "esto está petado", "cuánta gente!!", "llegué tarde, qué me he perdido"],
  en: ["just got here", "who came from the clip?", "my friend sent me this", "came from tiktok", "this is blowing up", "so many people!!", "late, what did i miss", "algorithm brought me here"],
};

const STOP = new Set(
  (
    "a al el la lo los las un una uno de del y o que es soy sóc soc se si no sí yo tu tú ella ell el ellos mi mis my me i im i'm you she he her his " +
    "is it its this that the an and or hi hola hey hello bueno pues vale ok okay amiga amigo novia friend girlfriend girl chica chico guy " +
    "qué tal bien guay mola genial claro pues ya venga dale bro tío tio tía tia nena wow cool nice good fine mira look espera wait chicos guys gente people aqui aquí here nada nothing perdon sorry eh ah oh mm hmm sí yes yeah yep nope gracias thanks thank llama dic diu name"
  ).split(" "),
);

// "se llama Laura", "me llamo Laura", "her name is Laura", "és la Laura", "this is Laura"...
const NAME_AFTER =
  /(?:se llama|me llamo|em dic|es diu|her name is|his name is|my name is|name is|name'?s|called|named|llamada|llamado|nombre es|el seu nom és|el seu nom es|call me|llamadme|soy|sóc|soc|i'?m|this is|esta es|este es|aquesta és|aquest és|aquesta es|aquest es|es la|es el|és la|és el|it'?s|she'?s|he'?s)\s+([\p{L}][\p{L}'-]+)/iu;

/** Finds a person's name in what was said or typed after the chat asked "who is she?". */
export function extractName(text: string, allowBare: boolean): string | undefined {
  const t = text.trim();
  const m = t.match(NAME_AFTER);
  if (m && valid(m[1])) return tidy(m[1]);
  if (!allowBare) return undefined;
  // A short answer like "Laura" or "Laura!"
  const words = t.split(/[\s,.!?¡¿]+/).filter(Boolean);
  if (words.length && words.length <= 3) {
    const w = words.find((x) => valid(x));
    if (w) return tidy(w);
  }
  // The iPhone writes names with a capital letter: "vale pues Laura claro".
  const capital = words.slice(1).find((x) => /^\p{Lu}\p{Ll}+$/u.test(x) && valid(x) && !COMMON_CAPS.has(x.toLowerCase()));
  return capital ? tidy(capital) : undefined;
}

// Capitalised words the recogniser writes that are not people's names.
const COMMON_CAPS = new Set(["instagram", "tiktok", "whatsapp", "barcelona", "madrid", "españa", "espanya", "catalunya", "dios", "god", "ok"]);

function valid(w: string): boolean {
  return w.length >= 2 && w.length <= 16 && !STOP.has(w.toLowerCase()) && /^[\p{L}'-]+$/u.test(w);
}

function tidy(w: string): string {
  return w[0].toUpperCase() + w.slice(1).toLowerCase();
}

/** Fills a template; names come lowercase, capitalised or shouted, like real chat. */
export function fill(line: string, vars: { name?: string; host: string; a?: string; b?: string }): string {
  const style = (n: string) => (Math.random() < 0.6 ? n.toLowerCase() : n);
  return line
    .replace(/\{NAME\}/g, (vars.name ?? "").toUpperCase())
    .replace(/\{name\}/g, style(vars.name ?? ""))
    .replace(/\{host\}/g, style(vars.host))
    .replace(/\{a\}/g, style(vars.a ?? ""))
    .replace(/\{b\}/g, style(vars.b ?? ""));
}
