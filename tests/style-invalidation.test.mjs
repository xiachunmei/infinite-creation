import test from 'node:test';
import assert from 'node:assert/strict';
import { Projects, Assets, invalidateStyleDerivedAssets, pickProjectFields } from '../lib/core/index.js';

test('style-change auto regeneration switch defaults off and is accepted by project PATCH whitelist', () => {
  const p = Projects.create({ name: 'style-switch-default-' + Date.now() });
  assert.equal(p.auto_regenerate_on_style_change, false);
  const { patch, errors } = pickProjectFields({ auto_regenerate_on_style_change: true });
  assert.deepEqual(errors, []);
  assert.equal(patch.auto_regenerate_on_style_change, true);
});

test('invalidateStyleDerivedAssets clears generated images and voices, protects uploads and caches', () => {
  const p = Projects.create({ name: 'style-invalidation-' + Date.now(), style: 'old style' });
  Projects.update(p.id, { auto_regenerate_on_style_change: true });

  const hero = Assets.create(p.id, { category: 'character', name: 'Generated Hero', description: 'hero', voice_desc: 'adult male' });
  Assets.update(hero.id, {
    image_path: 'assets/character/hero.png',
    prompt_used: 'old prompt',
    voice_ref: 'voices/hero.wav',
    audio_path: 'voices/hero.wav',
    voice_desc_used: 'old voice desc',
    status: 'done',
    prompt: 'old prompt',
    params: { source_marker: 'keep', prompt_rewrite: { cache_key: 'old' }, voice_prompt_rewrite: { cache_key: 'old' } },
  });

  const plate = Assets.create(p.id, { category: 'scene', name: 'Uploaded Plate', description: 'uploaded' });
  Assets.update(plate.id, {
    source: 'uploaded',
    image_path: 'uploads/plate.png',
    prompt_used: 'uploaded prompt',
    status: 'done',
    params: { prompt_rewrite: { cache_key: 'uploaded' } },
  });

  const voice = Assets.create(p.id, { category: 'voice', name: 'Hero Voice', voice_desc: 'adult male' });
  Assets.update(voice.id, {
    voice_ref: 'voices/hero.wav',
    audio_path: 'voices/hero.wav',
    voice_desc_used: 'old voice desc',
    status: 'done',
    params: { source_marker: 'keep', voice_prompt_rewrite: { cache_key: 'old' } },
  });

  const result = invalidateStyleDerivedAssets(p.id);
  assert.deepEqual(result, { visual: 1, voice: 2, skipped: 1 });

  const assets = Assets.list(p.id);
  const afterHero = assets.find((a) => a.id === hero.id);
  assert.equal(afterHero.image_path, '');
  assert.equal(afterHero.prompt_used, '');
  assert.equal(afterHero.status, 'pending');
  assert.equal(afterHero.prompt, 'old prompt');
  assert.equal(afterHero.voice_ref, '');
  assert.equal(afterHero.audio_path, '');
  assert.equal(afterHero.voice_desc_used, '');
  assert.equal(afterHero.params.source_marker, 'keep');
  assert.equal(afterHero.params.prompt_rewrite, undefined);
  assert.equal(afterHero.params.voice_prompt_rewrite, undefined);

  const afterPlate = assets.find((a) => a.id === plate.id);
  assert.equal(afterPlate.image_path, 'uploads/plate.png');
  assert.equal(afterPlate.status, 'done');
  assert.ok(afterPlate.params.prompt_rewrite);

  const afterVoice = assets.find((a) => a.id === voice.id);
  assert.equal(afterVoice.voice_ref, '');
  assert.equal(afterVoice.audio_path, '');
  assert.equal(afterVoice.voice_desc_used, '');
  assert.equal(afterVoice.status, 'pending');
  assert.equal(afterVoice.params.source_marker, 'keep');
  assert.equal(afterVoice.params.voice_prompt_rewrite, undefined);
});
