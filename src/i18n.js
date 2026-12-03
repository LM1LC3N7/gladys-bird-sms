// -----------------------------------------------------------------------------
// Texts shown to the user (status, buttons, scene errors), English and
// French. None of them ever holds the API key, a whole phone number or what
// Bird answered word for word.
// -----------------------------------------------------------------------------

const two = (n) => String(n).padStart(2, '0');

/** "14:05 UTC": the module serves every country, so the status names UTC. */
export function utcTime(t) {
  const d = new Date(t);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
}

export const T = {
  status: {
    no_key: {
      en: 'Type the Bird API key (bk_...) in the configuration.',
      fr: "Saisissez la clé d'API Bird (bk_...) dans la configuration.",
    },
    bad_key: {
      en: 'The API key does not read as a Bird key (bk_ then its region, no space nor accent): copy it again from the Bird dashboard.',
      fr: "La clé d'API ne se lit pas comme une clé Bird (bk_ puis sa région, sans espace ni accent) : copiez-la à nouveau depuis le tableau de bord Bird.",
    },
    bad_region: {
      en: 'The API key names a Bird region this integration does not know (only us1 and eu1): nothing is sent.',
      fr: "La clé d'API désigne une région Bird que cette intégration ne connaît pas (seulement us1 et eu1) : rien n'est envoyé.",
    },
    bad_sender: {
      en: 'The sender must be 3 to 11 letters or digits (at least one letter), or a number starting with +: nothing is sent until it is fixed.',
      fr: "L'émetteur doit faire 3 à 11 lettres ou chiffres (dont au moins une lettre), ou être un numéro commençant par + : rien n'est envoyé tant qu'il n'est pas corrigé.",
    },
    bad_profile: {
      en: 'The messaging profile id does not read (letters, digits, _ and -): nothing is sent until it is fixed.',
      fr: "L'identifiant de profil de messagerie est illisible (lettres, chiffres, _ et -) : rien n'est envoyé tant qu'il n'est pas corrigé.",
    },
    no_sender: {
      en: 'Type a sender, or the messaging profile that gives one: Bird needs a sender for a free text.',
      fr: 'Saisissez un émetteur, ou le profil de messagerie qui en donne un : Bird exige un émetteur pour un texte libre.',
    },
    no_recipients: {
      en: 'Type the allowed numbers in the configuration: messages go only to them.',
      fr: 'Saisissez les numéros autorisés dans la configuration : les messages ne partent que vers eux.',
    },
    bad_recipients: {
      en: 'The allowed numbers do not read (international format with + or 00, 10 at most): nothing is sent until they are fixed.',
      fr: "Les numéros autorisés sont illisibles (format international avec + ou 00, 10 au plus) : rien n'est envoyé tant qu'ils ne sont pas corrigés.",
    },
    config_unread: (seconds) => ({
      en: `The configuration could not be read from Gladys: new try in ${seconds} s.`,
      fr: `La configuration n'a pas pu être lue depuis Gladys : nouvel essai dans ${seconds} s.`,
    }),
    refused: {
      en: 'Bird refused the API key at the last send (401): no scene uses it any more. Type another one, or check it with "Send a test SMS" or "Check the key".',
      fr: "Bird a refusé la clé d'API au dernier envoi (401) : plus aucune scène ne l'utilise. Saisissez-en une autre, ou vérifiez-la avec « Envoyer un SMS de test » ou « Vérifier la clé ».",
    },
    paused: (time, why) => ({
      en: `Bird ${why === 'rate_limited' ? 'asked to slow down (429)' : 'is failing (5xx)'}: nothing is sent before ${time}.`,
      fr: `Bird ${why === 'rate_limited' ? 'a demandé de ralentir (429)' : 'est en panne (5xx)'} : rien n'est envoyé avant ${time}.`,
    }),
    credit: {
      en: 'Bird answered 402 at the last send (no wallet balance or payment method): top up the wallet of your Bird workspace.',
      fr: 'Bird a répondu 402 au dernier envoi (portefeuille vide ou sans moyen de paiement) : rechargez le portefeuille de votre espace Bird.',
    },
    forbidden: {
      en: 'Bird refused the rights of the key at the last send (403): give it the "sms" scope in write, and the messaging profile of the sender if the key is limited to some.',
      fr: "Bird a refusé les droits de la clé au dernier envoi (403) : donnez-lui le droit « sms » en écriture, et le profil de messagerie de l'émetteur si la clé est limitée à certains.",
    },
    region: {
      en: 'Bird answered that the key belongs to another region (421): create a key again in the Bird dashboard.',
      fr: 'Bird a répondu que la clé appartient à une autre région (421) : recréez une clé dans le tableau de bord Bird.',
    },
    ready: (cap) => ({
      en: `Ready: messages leave only from a scene action or the test button, to the allowed numbers, ${cap} SMS per 24 hours at most.`,
      fr: `Prêt : un message ne part que d'une action de scène ou du bouton de test, vers les numéros autorisés, ${cap} SMS par 24 heures au plus.`,
    }),
    data_unwritable: {
      en: ' /data could not be written: until it is, 2 SMS per 24 hours at most leave.',
      fr: " /data n'a pas pu être écrit : tant qu'il ne l'est pas, 2 SMS par 24 heures au plus partent.",
    },
    data_unreadable: {
      en: ' /data is unreadable: until it is read, 2 SMS per 24 hours at most leave.',
      fr: " /data est illisible : tant qu'il n'est pas lu, 2 SMS par 24 heures au plus partent.",
    },
  },

  // Why a message did not leave, or may have left.
  reason: {
    no_key: { en: 'no API key', fr: "pas de clé d'API" },
    bad_key: { en: 'the API key does not read', fr: "la clé d'API est illisible" },
    bad_region: { en: 'unknown region of the API key', fr: "région de la clé d'API inconnue" },
    bad_sender: { en: 'the sender does not read', fr: "l'émetteur est illisible" },
    bad_profile: {
      en: 'the messaging profile id does not read',
      fr: "l'identifiant de profil de messagerie est illisible",
    },
    no_sender: { en: 'no sender nor messaging profile', fr: 'ni émetteur ni profil de messagerie' },
    data_pending: { en: '/data is not read yet', fr: "/data n'est pas encore lu" },
    data_unsafe: {
      en: '/data is unreadable or could not be written: 2 SMS per 24 hours at most',
      fr: "/data est illisible ou n'a pas pu être écrit : 2 SMS par 24 heures au plus",
    },
    config_unread: {
      en: 'the configuration is not read yet',
      fr: "la configuration n'est pas encore lue",
    },
    no_recipients: {
      en: 'no allowed number in the configuration',
      fr: 'aucun numéro autorisé dans la configuration',
    },
    bad_recipients: {
      en: 'the allowed numbers of the configuration do not read',
      fr: 'les numéros autorisés de la configuration sont illisibles',
    },
    bad_number: {
      en: 'a number does not read (international format with + or 00)',
      fr: 'un numéro est illisible (format international avec + ou 00)',
    },
    national: {
      en: 'a number is written without its country code (start it with + or 00)',
      fr: 'un numéro est écrit sans son indicatif de pays (commencez-le par + ou 00)',
    },
    not_listed: {
      en: 'a number is not among the allowed numbers of the configuration',
      fr: "un numéro n'est pas parmi les numéros autorisés de la configuration",
    },
    empty_text: { en: 'the text is empty', fr: 'le texte est vide' },
    queue_full: {
      en: 'too many messages waiting for their turn',
      fr: 'trop de messages attendent leur tour',
    },
    time: { en: 'no time left for the request', fr: 'plus le temps de faire la requête' },
    stopped: { en: 'the integration stopped', fr: "l'intégration s'est arrêtée" },
    paused: { en: 'Bird asked for a pause', fr: 'Bird a demandé une pause' },
    cap: {
      en: 'the cap of SMS per 24 hours is reached',
      fr: 'le plafond de SMS par 24 heures est atteint',
    },
    refused: { en: 'the API key was refused (401)', fr: "la clé d'API a été refusée (401)" },
    credit: {
      en: 'no balance in the Bird wallet (402)',
      fr: 'portefeuille Bird vide (402)',
    },
    forbidden: { en: 'key rights refused (403)', fr: 'droits de la clé refusés (403)' },
    invalid: { en: 'refused by Bird (400 or 422)', fr: 'refusé par Bird (400 ou 422)' },
    country: {
      en: 'destination country not enabled in the workspace (SMSDestinationNotEnabled)',
      fr: "pays de destination non activé dans l'espace (SMSDestinationNotEnabled)",
    },
    spend_limit: {
      en: 'daily spend limit of the destination reached (SMSDestinationDailySpendExceeded)',
      fr: 'limite de dépense quotidienne de la destination atteinte (SMSDestinationDailySpendExceeded)',
    },
    region: { en: 'key of another region (421)', fr: "clé d'une autre région (421)" },
    rate_limited: {
      en: 'Bird asked to slow down (429)',
      fr: 'Bird a demandé de ralentir (429)',
    },
    server: { en: 'Bird failed (5xx)', fr: 'Bird en panne (5xx)' },
    timeout: { en: 'Bird did not answer in time', fr: "Bird n'a pas répondu à temps" },
    network: { en: 'network error', fr: 'erreur réseau' },
    redirect: { en: 'unexpected redirect', fr: 'redirection inattendue' },
    http: { en: 'unexpected answer', fr: 'réponse inattendue' },
    too_large: { en: 'answer too large', fr: 'réponse trop grande' },
    unreadable: { en: 'answer that does not read', fr: 'réponse illisible' },
    unknown_status: { en: 'unknown message status', fr: 'état de message inconnu' },
  },

  /** The summary of a send, for the scene log and the test button. */
  summary({ accepted, uncertain, notSent, reasons, truncated }) {
    const why = (lang) => [...reasons].map((r) => T.reason[r]?.[lang] ?? r).join(', ');
    const parts = { en: [], fr: [] };
    if (accepted) {
      parts.en.push(`${accepted} SMS accepted by Bird`);
      parts.fr.push(`${accepted} SMS accepté(s) par Bird`);
    }
    if (uncertain) {
      parts.en.push(
        `${uncertain} sent without confirmation (may have left: not tried again, to avoid a second paid message)`,
      );
      parts.fr.push(
        `${uncertain} envoyé(s) sans confirmation (a pu partir : pas de nouvel essai, pour éviter un second message payant)`,
      );
    }
    if (notSent) {
      parts.en.push(`${notSent} not sent`);
      parts.fr.push(`${notSent} non envoyé(s)`);
    }
    let en = parts.en.join('; ');
    let fr = parts.fr.join(' ; ');
    if (reasons.size) {
      en += ` (${why('en')})`;
      fr += ` (${why('fr')})`;
    }
    if (truncated) {
      en += '. The text was cut to the maximum number of parts per message.';
      fr += '. Le texte a été coupé au nombre maximal de parties par message.';
    }
    return { en: `${en}.`.replace('..', '.'), fr: `${fr}.`.replace('..', '.') };
  },

  check: {
    ok: {
      en: 'Bird accepted the API key (its region and the read scope of SMS). No message was sent.',
      fr: "Bird a accepté la clé d'API (sa région et le droit de lecture des SMS). Aucun message n'est parti.",
    },
    refused: {
      en: 'Bird refused the API key on the SMS log (401). This alone does not block sending: the "Send a test SMS" button tells whether it can send.',
      fr: "Bird a refusé la clé d'API sur le journal des SMS (401). Cela seul ne bloque pas l'envoi : le bouton « Envoyer un SMS de test » dit si elle peut envoyer.",
    },
    refused_blocked: {
      en: 'Bird refused the API key on the SMS log (401), and Bird had already refused it for sending: scenes still do not use it. Type another one, or check it with "Send a test SMS".',
      fr: "Bird a refusé la clé d'API sur le journal des SMS (401), et Bird l'avait déjà refusée à l'envoi : les scènes ne l'utilisent toujours pas. Saisissez-en une autre, ou vérifiez-la avec « Envoyer un SMS de test ».",
    },
    no_read: {
      en: 'Bird accepted the API key; it may not read the SMS log (403), which sending does not need.',
      fr: "Bird a accepté la clé d'API ; elle ne peut pas lire le journal des SMS (403), ce dont l'envoi n'a pas besoin.",
    },
  },

  testText: 'Gladys: test SMS from the Bird SMS integration.',
};

/** An Error for a scene log: English first, then French. */
export function sceneError(message) {
  return new Error(`${message.en} | ${message.fr}`);
}

/** A reason alone, as a two-language message. */
export function reasonMessage(code, prefix = { en: 'Nothing sent', fr: 'Rien envoyé' }) {
  const r = T.reason[code] ?? { en: code, fr: code };
  return { en: `${prefix.en}: ${r.en}.`, fr: `${prefix.fr} : ${r.fr}.` };
}
