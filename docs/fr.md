# Bird SMS pour Gladys Assistant

**Non officiel**, sans lien avec Bird. Jamais testé avec un vrai compte Bird : le format de l'API vient
de la documentation publique de la plateforme Bird (`bird.com/docs`, lue le 3 décembre 2026) ; les tests
tournent sur un faux serveur construit d'après elle.

Cette intégration envoie des SMS depuis vos scènes Gladys par votre propre espace
[Bird](https://bird.com/) (ex-MessageBird). Chaque message est payé sur votre portefeuille Bird.

- **Envoi seulement** : rien n'est reçu, aucune réponse n'est lue.
- Un message ne part que de **l'action de scène** « Envoyer un SMS (Bird) » ou d'un clic sur le bouton
  « Envoyer un SMS de test ». Rien au démarrage, à une reconnexion, ni quand vous enregistrez la
  configuration.
- Les messages ne partent **que vers les numéros autorisés** saisis dans la configuration.

## Quelle API Bird

Bird a trois générations d'API. Cette intégration utilise la plateforme actuelle
(`https://us1.platform.bird.com` ou `https://eu1.platform.bird.com`, `POST /v1/sms/messages`, clés
commençant par `bk_`), la seule qu'obtient un nouveau compte : les inscriptions sur la plateforme
précédente (app.bird.com, « Channels API » sur `api.bird.com`) sont fermées, et l'API MessageBird
(`rest.messagebird.com`, clés « AccessKey ») reste aux anciens comptes MessageBird. Une clé d'une
plateforme ne marche pas sur une autre.

## Avant de commencer

1. Créez un espace sur [bird.com](https://bird.com/) et rechargez son portefeuille.
2. Dans le tableau de bord Bird : activez les **pays de destination** des SMS (Bird refuse un pays non
   activé), et ajoutez un **émetteur** (un nom alphanumérique là où le pays l'accepte, ou un numéro de
   votre espace), ou un **profil de messagerie** qui en donne un.
3. Créez une **clé d'API** avec le droit `sms` en **écriture** (ajoutez `sms` en lecture si vous voulez
   que le bouton « Vérifier la clé » lise le journal des SMS). Copiez-la : Bird ne l'affiche qu'une
   fois. Elle commence par `bk_us1_` ou `bk_eu1_`, sa région.
4. Dans Gladys, installez l'intégration, saisissez la clé, les numéros autorisés et l'émetteur (ou le
   profil de messagerie), enregistrez.
5. Cliquez sur **Vérifier la clé** : Bird dit s'il accepte la clé. Ce bouton n'envoie aucun message.
6. Si vous le souhaitez, cliquez sur **Envoyer un SMS de test** (un SMS payant, compté dans le plafond)
   vers le premier numéro autorisé ou un autre numéro autorisé.

## Configuration

| Réglage                               | Rôle                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clé d'API Bird                        | `bk_us1_…` ou `bk_eu1_…`. Gardée par Gladys dans sa base, jamais réaffichée, envoyée seulement à Bird (en-tête `Authorization: Bearer`, à l'hôte de sa région).     |
| Numéros autorisés                     | Obligatoire. Les seuls numéros vers lesquels un message peut partir, format international, séparés par des virgules, 10 au plus.                                    |
| Émetteur                              | Un émetteur alphanumérique (3 à 11 lettres ou chiffres, dont au moins une lettre) ou un numéro avec + de votre espace. Vide : celui du profil de messagerie.        |
| Profil de messagerie                  | Facultatif : l'identifiant d'un profil de messagerie Bird. Nécessaire si la clé est limitée à certains profils, ou si l'émetteur est vide. L'un des deux est exigé. |
| Nombre maximal de SMS par 24 heures   | Plafond de sécurité, de 1 à 200 (20 par défaut). Voir plus bas.                                                                                                     |
| Nombre maximal de parties par message | De 1 à 10 (3 par défaut) : au-delà, le texte est coupé et se termine par « ... ».                                                                                   |
| Accents                               | « Les garder » (par défaut) ou « Simplifier » (voir plus bas).                                                                                                      |

Chaque message part avec `category: "transactional"` (alertes d'une maison) et `reference: "gladys"`
(visible et filtrable dans le journal des SMS de Bird).

### Numéros acceptés

Seulement le format international : `+` ou `00`, puis l'indicatif du pays et le numéro (8 à 15
chiffres), par exemple `+33 6 12 34 56 78`, `0044 7700 900123`. Un numéro national (`06 12 34 56 78`)
est refusé : le module sert tous les pays et ne peut pas deviner lequel. Espaces, points, tirets et
parenthèses sont ignorés.

Un numéro n'est jamais écrit en entier dans les journaux ni dans les messages : seuls les 3 premiers et
les 2 derniers chiffres apparaissent (`+336******78`).

## L'action de scène

« Envoyer un SMS (Bird) » a deux champs :

- **Texte** (obligatoire) : Gladys y remplace les variables de la scène.
- **Numéros** (facultatif) : certains des numéros autorisés, séparés par des virgules ; vide, tous. Un
  numéro hors de la liste, ou une valeur qui n'est pas du texte (une liste, un nombre), refuse toute
  l'action (rien n'est envoyé).

Sorties, pour les actions suivantes de la scène :

- `sent` : SMS acceptés par Bird ;
- `not_sent` : destinataires non atteints (refusés, non essayés, ou sans confirmation) ;
- `message_ids` : identifiants Bird des messages acceptés (`sms_…`), séparés par des virgules ;
- `truncated` : vrai quand le texte a été coupé.

Quand rien n'est accepté, l'action échoue avec la raison dans le journal de la scène (« Rien envoyé : le
plafond de SMS par 24 heures est atteint », …) ; la scène continue. Les destinataires sont servis l'un
après l'autre, une requête chacun : un numéro refusé par Bird (un 400 ou 422,
`SMSDestinationNotEnabled`) n'arrête pas le suivant ; une clé refusée (401), un portefeuille vide (402),
des droits refusés (403), une clé d'une autre région (421), une limite de dépense quotidienne atteinte,
une pause, une panne ou un délai dépassé arrêtent les suivants.

Gladys accorde une minute à une action, sa propre attente de la connexion comprise ; le module en prend
40 secondes. Une requête dure 10 secondes au plus ; un destinataire à qui il reste moins de 16,5
secondes (la requête et les deux écritures de `/data` autour) n'est pas essayé.

## Les garde-fous

- **Numéros autorisés seulement** : un numéro hors de la liste est refusé avant toute requête. La liste
  est relue juste avant chaque requête : un numéro retiré pendant que son message attend n'est pas
  servi.
- **Plafond quotidien** (24 heures glissantes) : un envoi qui porterait les parties de SMS facturées sur
  les 24 dernières heures au-dessus du réglage est refusé (un texte de 2 parties compte 2, chaque
  destinataire compte). Le nombre de parties est celui que calcule le module ; quand Bird en annonce
  plus dans sa réponse (`segments.count`), le compte est relevé ensuite. Un message est compté et écrit
  dans `/data` avant que sa requête parte ; il n'est rendu que si Bird ne l'a sûrement pas pris : une
  erreur que Bird documente comme un refus à la requête (400, 401, 402, 403, 404, 421, 422),
  serveur introuvable, connexion refusée. Toute autre erreur 4xx (408, 409, 413, 418…) et un 429 (Bird
  ne dit pas que le message n'a pas été traité) comptent comme
  « a pu partir ». Un redémarrage ne remet donc pas le compte à zéro. Au démarrage, un envoi attend la
  lecture de `/data` (3 secondes au plus) ; une entrée abîmée de `/data` compte comme un message envoyé
  à cet instant. Quand `/data` est illisible, trop lent, ou ne peut pas être écrit (le statut le dit
  dans chaque cas), un budget de secours compté en mémoire s'applique : 2 parties de SMS par 24 heures
  au plus ; au-delà, rien ne part tant que `/data` ne se lit et ne s'écrit pas à nouveau. Un redémarrage
  dans cet état repart de ce budget de secours. Un `/data` qui n'existe pas encore (premier démarrage)
  donne le plafond normal.
- **Jamais renvoyé** quand un message a pu partir (délai dépassé, connexion coupée, erreur 5xx, réponse
  illisible ou avec un état de message que ce module ne connaît pas, comme `rejected`) : un second
  essai pourrait être un second message payant. Le résultat dit « envoyé sans confirmation ». Chaque
  message porte aussi sa propre `Idempotency-Key`, pour qu'une requête répétée par un relais ne soit pas
  facturée deux fois par Bird.
- **Une requête à la fois** vers Bird ; 20 travaux au plus attendent leur tour, au-delà ils sont
  refusés.
- **Pause** : après un 429 (Bird demande de ralentir), le temps qu'il donne (`Retry-After`), entre 60 s
  et 6 h ; après une erreur 5xx, 60 s, doublées à chaque nouvelle erreur, 6 h au plus. Rien n'est envoyé
  pendant la pause, boutons compris ; elle est gardée dans `/data`.
- **Clé refusée à l'envoi** (401 à l'envoi d'un message) : plus aucune scène ne l'utilise. Deux
  empreintes courtes (8 bits chacune, salées) sont gardées dans `/data`, jamais la clé. Le refus est
  levé en saisissant une autre clé (une nouvelle clé est essayée même si ses empreintes coïncident par
  hasard), ou par un succès de l'un des deux boutons (qui l'essaient). Un 401 du bouton « Vérifier la
  clé » (journal des SMS) ne bloque pas l'envoi à lui seul.
- **Portefeuille vide** (402), **droits refusés** (403), **clé d'une autre région** (421) : le statut le
  dit ; l'envoi suivant est tout de même essayé (Bird décide).

## Texte, accents et coût

Un SMS contient 160 caractères de l'alphabet SMS (GSM 7 bits), ou 153 par partie au-delà. Cet alphabet a
é, è, à, ù, ì, ò, Ç mais **pas** ê, â, î, ô, û, ë, ï, ç, œ, ’, « », ni les emojis : un seul fait passer
tout le texte en Unicode, 70 caractères par SMS (67 par partie). Les caractères € [ ] { } ^ ~ | \
comptent double. Bird accepte 12 parties au plus ; ce module en envoie 10 au plus.

« Simplifier » remplace ê par e, ç par c, œ par oe, ’ par ', « » par ", – par -, … par ..., l'espace
insécable par une espace. Un emoji reste tel quel.

Les caractères de contrôle et invisibles sont retirés, les retours à la ligne gardés.

## Statut

Le statut de l'intégration dit : prêt (avec le plafond), clé, émetteur, profil de messagerie ou numéros
autorisés absents ou illisibles, région de la clé inconnue, clé refusée, pause en cours et son heure de
fin (UTC), portefeuille vide, droits refusés ou clé d'une autre région au dernier envoi, configuration
pas encore lue (nouvel essai après 5 s, 10 s, 30 s, 1 min, puis toutes les 5 min), `/data` illisible ou
trop lent, `/data` non écrit.

## Données

- Envoyé à Bird : la clé (en-tête), le numéro, le texte, l'émetteur ou le profil de messagerie,
  `category`, `reference` et une `Idempotency-Key` aléatoire.
- Gardé dans `/data/bird-sms-state.json` : l'heure et le nombre de parties des messages des 24 dernières
  heures, la pause en cours, le sel et les deux empreintes de 8 bits d'une clé refusée. Ni clé, ni
  numéro, ni texte.
- Journaux : numéros masqués, nombre de parties, code et nom d'erreur de Bird (`E01001
ValidationError`), jamais le texte ni la clé.

## Limites

- Ce n'est pas un canal de messagerie Gladys : l'action Gladys « Envoyer un message » ne passe pas par
  Bird. Exprès : un canal recevrait aussi les messages système de Gladys, autant de messages payants
  partis sans action de scène.
- Les accusés de réception ne sont pas suivis : « accepté » veut dire que Bird a pris le message, pas
  qu'il est arrivé.
- Seules les régions `us1` et `eu1` (celles que Bird publie) sont connues.
- Les anciens comptes MessageBird (`rest.messagebird.com`) et la plateforme Bird précédente
  (`api.bird.com`) ne sont pas pris en charge.

Bird et son logo sont des marques de Bird B.V. Cette intégration est non officielle, sans lien avec Bird B.V. ni approuvée par Bird B.V.
