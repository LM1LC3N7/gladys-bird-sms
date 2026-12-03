import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  credentialsOf,
  integerOption,
  normalizeConfig,
  regionOf,
  validProfile,
  validSender,
} from '../src/config.js';
import { fakeKey } from './helpers/app.js';

test('integer options: strict, bounded, defaults on anything else', () => {
  assert.equal(integerOption(50, 'max_sms_per_day'), 50);
  assert.equal(integerOption('50', 'max_sms_per_day'), 50);
  assert.equal(integerOption(0, 'max_sms_per_day'), 1);
  assert.equal(integerOption(-5, 'max_sms_per_day'), 1);
  assert.equal(integerOption(1e9, 'max_sms_per_day'), 200);
  assert.equal(integerOption('', 'max_sms_per_day'), 20, "'' is not 0");
  assert.equal(integerOption(null, 'max_sms_per_day'), 20);
  assert.equal(integerOption(2.5, 'max_sms_per_day'), 20, 'a decimal is refused');
  assert.equal(integerOption('2.5', 'max_parts'), 3);
  assert.equal(integerOption(NaN, 'max_parts'), 3);
  assert.equal(integerOption(11, 'max_parts'), 10);
});

test('the key gives its region (us1, eu1 only); sender and profile checks', () => {
  assert.equal(regionOf(fakeKey('eu1')), 'eu1');
  assert.equal(regionOf(fakeKey('us1')), 'us1');
  for (const bad of [
    fakeKey('ap1'),
    fakeKey('__proto__'),
    fakeKey('eu1', 'short'),
    fakeKey('eu1', 'with space key'),
    fakeKey('eu1', 'line\nbreak-key-xx'),
    fakeKey('eu1', 'clé-accentuée-xx'),
    `x${fakeKey()}`,
    'HCfnKCEcZygB-mDS76IhOOhxh',
    undefined,
  ]) {
    assert.equal(regionOf(bad), undefined, JSON.stringify(bad));
  }
  for (const good of ['MyHouse', 'Home2', 'abc', '+61411111111'])
    assert.ok(validSender(good), good);
  for (const bad of ['ab', '123', 'My House', 'TwelveLetter', '+0612345678', '+12', 'é-maison']) {
    assert.ok(!validSender(bad), bad);
  }
  assert.ok(validProfile('mp_01ky7qmwgpfkybj9'));
  for (const bad of ['abc', 'a b c d', '../x/y', 'x'.repeat(65), 'a\nbcd']) {
    assert.ok(!validProfile(bad), JSON.stringify(bad));
  }
});

test('normalizeConfig: issues by code, never the value', () => {
  const key = fakeKey('us1');
  const c = normalizeConfig({ api_key: ` ${key} `, sender: 'MyHouse', recipients: '+33612345678' });
  assert.deepEqual(c.issues, []);
  assert.equal(c.apiKey, key);
  assert.equal(c.region, 'us1');
  assert.equal(c.sender, 'MyHouse');
  assert.equal(c.profile, '');
  assert.deepEqual(c.recipients, ['+33612345678']);
  assert.equal(credentialsOf(c), key);
  // A messaging profile alone gives the sender.
  assert.deepEqual(
    normalizeConfig({ api_key: key, messaging_profile_id: 'mp_123456', recipients: '+33612345678' })
      .issues,
    [],
  );
  const bad = normalizeConfig({
    api_key: 'bad key',
    sender: 'x y',
    messaging_profile_id: '../a',
    recipients: '0612345678',
  });
  assert.deepEqual(bad.issues.sort(), ['bad_key', 'bad_profile', 'bad_recipients', 'bad_sender']);
  assert.equal(bad.apiKey, '');
  assert.equal(bad.sender, '');
  assert.equal(bad.profile, '');
  const region = normalizeConfig({
    api_key: fakeKey('ap9'),
    sender: 'Home',
    recipients: '+33612345678',
  });
  assert.deepEqual(region.issues, ['bad_region']);
  assert.equal(region.apiKey, '');
  assert.deepEqual(normalizeConfig({}).issues.sort(), ['no_key', 'no_recipients', 'no_sender']);
});
