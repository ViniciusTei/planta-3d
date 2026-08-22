import { TestBed } from '@angular/core/testing';

import { SceneEngine } from './scene-engine';

describe('SceneEngine', () => {
  let service: SceneEngine;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SceneEngine);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
