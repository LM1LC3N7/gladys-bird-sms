// -----------------------------------------------------------------------------
// The configuration typed in Gladys, read strictly. An option out of its
// bounds is brought back inside them; an empty or unreadable one takes its
// default. The key, the sender, the messaging profile and the numbers are
// checked here; what is wrong is said by a code (`issues`), never by echoing
// the value.
// -----------------------------------------------------------------------------

import { ACCENT_MODES, BOUNDS, CONFIG, DEFAULTS, REGIONS } from './constants.js';
import { PhoneError, parseRecipients } from './phone.js';

/** A strict integer option: '' or text = the default; a decimal refused; bounded. */
export function integerOption(raw, key) {
  const [min, max] = BOUNDS[key];
  let n;
  if (typeof raw === 'number') n = raw;
  else if (typeof raw === 'string' && /^\s*-?\d+\s*$/.test(raw)) n = Number(raw);
  if (!Number.isInteger(n)) return DEFAULTS[key];
  return Math.min(max, Math.max(min, n));
}

/**
 * A Bird key: `bk_`, the region it was created in, `_`, then printable ASCII
 * (never a space, CR, LF or control), 8 to 200 characters after the prefix.
 * Resolves the region, or undefined when the key does not read or names a
 * region this module does not know (only us1 and eu1 are published).
 */
export function regionOf(key) {
  if (typeof key !== 'string') return undefined;
  const match = /^bk_([a-z0-9]{2,8})_[\x21-\x7e]{8,200}$/.exec(key);
  return match && Object.hasOwn(REGIONS, match[1]) ? match[1] : undefined;
}

/** The key looks like a Bird key but names an unknown region. */
const otherRegion = (key) => /^bk_[a-z0-9]{2,8}_[\x21-\x7e]{8,200}$/.test(key);

/**
 * A sender: an alphanumeric id (3 to 11 letters or digits, at least one
 * letter) or a number in the international format owned by the workspace.
 */
export const validSender = (sender) =>
  typeof sender === 'string' &&
  ((/^[A-Za-z0-9]{3,11}$/.test(sender) && /[A-Za-z]/.test(sender)) ||
    /^\+[1-9]\d{7,14}$/.test(sender));

/** A messaging profile id: letters, digits, `_` and `-`, 4 to 64 characters. */
export const validProfile = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(id);

export function normalizeConfig(raw = {}) {
  const issues = [];
  const apiKey = typeof raw[CONFIG.API_KEY] === 'string' ? raw[CONFIG.API_KEY].trim() : '';
  const region = regionOf(apiKey);
  if (!apiKey) issues.push('no_key');
  else if (!region) issues.push(otherRegion(apiKey) ? 'bad_region' : 'bad_key');

  const sender = typeof raw[CONFIG.SENDER] === 'string' ? raw[CONFIG.SENDER].trim() : '';
  if (sender && !validSender(sender)) issues.push('bad_sender');
  const profile = typeof raw[CONFIG.PROFILE] === 'string' ? raw[CONFIG.PROFILE].trim() : '';
  if (profile && !validProfile(profile)) issues.push('bad_profile');
  // A free text needs a sender, given here or by the messaging profile.
  if (!sender && !profile) issues.push('no_sender');

  let recipients = [];
  try {
    recipients = parseRecipients(raw[CONFIG.RECIPIENTS]);
  } catch (err) {
    if (!(err instanceof PhoneError)) throw err;
    issues.push('bad_recipients');
  }
  if (!recipients.length && !issues.includes('bad_recipients')) issues.push('no_recipients');

  const accents = ACCENT_MODES.includes(raw[CONFIG.ACCENTS])
    ? raw[CONFIG.ACCENTS]
    : DEFAULTS[CONFIG.ACCENTS];
  const bad = (code) => issues.includes(code);
  return {
    apiKey: region ? apiKey : '',
    region,
    sender: bad('bad_sender') ? '' : sender,
    profile: bad('bad_profile') ? '' : profile,
    recipients,
    maxPerDay: integerOption(raw[CONFIG.MAX_PER_DAY], CONFIG.MAX_PER_DAY),
    maxParts: integerOption(raw[CONFIG.MAX_PARTS], CONFIG.MAX_PARTS),
    accents,
    issues,
  };
}

/** The credentials as one value (for the refusal mark and change detection). */
export const credentialsOf = (config) => config.apiKey;
