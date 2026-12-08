// Small hand-written bank so the free mode works even before any AI harvest.

import type { BankEntry } from "./store";

const raw: Record<"es" | "en", Record<string, string[]>> = {
  es: {
    greeting: ["holaaa", "hola!! acabo de llegar", "saludos desde Madrid", "hola desde México", "buenas buenas", "primera vez que te veo", "hola desde Sevilla", "llegué tarde, qué me perdí?"],
    silence: ["holaa? se congeló?", "no se te oye", "estás ahí?", "di algo jaja", "cuenta algo", "se fue el audio?", "hola?? sigues?"],
    goodbye: ["nooo no te vayas", "byee", "gracias por el directo, hasta mañana", "nos vemos en el próximo!!", "chao chao", "vuelve pronto"],
    laugh: ["jajajaja", "jajaja me muero", "jaja no puedo", "JAJAJA", "xd", "me partoo"],
    compliment: ["me encanta cómo hablas", "qué energía!", "eres muy natural", "tienes mucho carisma", "estás brillante hoy", "me alegraste el día", "qué buen rollo", "esto es contenido de calidad"],
    agree: ["totalmente de acuerdo", "eso es verdad", "100% razón", "lo mismo digo", "tal cual", "exacto"],
    disagree: ["pues yo no estoy de acuerdo", "eso no es así jaja", "mmm no lo veo", "discrepo", "no sé yo"],
    answer: ["yo sí", "yo no la verdad", "depende", "obvio que sí", "ni de broma", "a mí me pasa igual", "yo también!!"],
    question: ["y tú qué opinas?", "de dónde eres?", "cuántos años tienes?", "qué hiciste hoy?", "a qué hora haces directo mañana?", "qué música escuchas?"],
    tease: ["venga que te duermes", "más ritmo!!", "no me convences", "esto es aburrido, sorpréndeme", "no te lo crees ni tú"],
    reaction: ["interesante", "ok ok", "mmm", "en serio?", "nooo", "qué fuerte", "wow", "te estoy escuchando"],
    request: ["saluda!!", "cuenta una historia", "pon música", "haz un reto", "lee los comentarios", "un saludo para mí porfa"],
  },
  en: {
    greeting: ["heyyy", "hi!! just got here", "hello from London", "hi from Texas", "first time catching your live", "hey hey", "late but here!"],
    silence: ["hello?? frozen?", "can't hear you", "are you there?", "say something lol", "audio gone?", "you still there?"],
    goodbye: ["noo don't go", "byee", "thanks for the stream, see you tomorrow", "see you next live!!", "come back soon"],
    laugh: ["lmaooo", "hahaha", "i'm dead", "LOL", "can't stop laughing"],
    compliment: ["love how you talk", "the energy!", "you're so natural", "so much charisma", "you're glowing today", "made my day", "great vibes", "quality content"],
    agree: ["totally agree", "facts", "so true", "same tbh", "exactly"],
    disagree: ["nah i don't agree", "hmm not sure about that", "that's not it lol", "hard disagree"],
    answer: ["yes!", "nope lol", "depends", "obviously yes", "no way", "same here", "me too!!"],
    question: ["what do you think?", "where are you from?", "what did you do today?", "when's the next live?", "what music do you like?"],
    tease: ["wake up lol", "faster!!", "not convinced", "boring, surprise me", "you don't even believe that"],
    reaction: ["interesting", "ok ok", "hmm", "fr?", "nooo", "wild", "wow", "listening"],
    request: ["say hi to me!!", "tell a story", "play some music", "do a challenge", "read the chat", "shoutout pls"],
  },
};

export const BUILTIN: BankEntry[] = (["es", "en"] as const).flatMap((l) =>
  Object.entries(raw[l]).flatMap(([i, texts]) => texts.map((t) => ({ t, l, i, k: ["general"] }))),
);
