import { TestBed } from '@angular/core/testing';

import { ModelLoader } from './model-loader';

describe('ModelLoader', () => {
  let service: ModelLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ModelLoader);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
