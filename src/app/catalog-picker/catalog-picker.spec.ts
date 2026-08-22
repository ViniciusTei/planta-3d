import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CatalogPicker } from './catalog-picker';

describe('CatalogPicker', () => {
  let component: CatalogPicker;
  let fixture: ComponentFixture<CatalogPicker>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CatalogPicker],
    }).compileComponents();

    fixture = TestBed.createComponent(CatalogPicker);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
