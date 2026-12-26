import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COCO_SSD_FOOD_CLASS_MAP,
  isCompatibleTrackMatch,
} from './foodObjectDetector.ts';

describe('foodObjectDetector track stability', () => {
  it('labels coarse donut detections honestly as round food candidates', () => {
    assert.equal(
      COCO_SSD_FOOD_CLASS_MAP.donut.displayLabel,
      'Round food candidate (coarse: donut)',
    );
  });

  it('keeps an overlapping fruit track when bottom calyx view flickers to donut', () => {
    assert.equal(
      isCompatibleTrackMatch('fruit', true, 'snack_packet', 'donut', 0.55, 0.04),
      true,
    );
    // Distant non-overlapping donut should NOT merge with an unrelated fruit track.
    assert.equal(
      isCompatibleTrackMatch('fruit', true, 'snack_packet', 'donut', 0.0, 0.45),
      false,
    );
    // Non-round item like bottle should NOT merge with a fruit track.
    assert.equal(
      isCompatibleTrackMatch('fruit', true, 'soft_drink_bottle', 'bottle', 0.4, 0.05),
      false,
    );
  });
});
