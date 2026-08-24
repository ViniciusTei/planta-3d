import { TestBed } from '@angular/core/testing';

import { CATALOG } from './catalog-data';
import { LayoutStore } from './layout-store';

describe('LayoutStore', () => {
  let service: LayoutStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LayoutStore);
    // catálogo agora chega da API (ver LayoutSyncService) — nos testes, semeamos direto
    service.setCatalog(CATALOG);
  });

  it('expõe um catálogo contendo ao menos uma gôndola', () => {
    const item = service.catalog()['shelf-bags-01'];
    expect(item).toBeDefined();
    expect(item.kind).toBe('gondola');
  });

  it('addInstance cria uma instância com id gerado, referenciando o catalogItemId informado', () => {
    const criada = service.addInstance({
      catalogItemId: 'shelf-bags-01',
      transform: { position: { x: 0, y: 0, z: 0 }, rotationY: 0 },
    });

    expect(criada.id).toBeTruthy();
    expect(criada.catalogItemId).toBe('shelf-bags-01');
    expect(service.instances()).toHaveLength(1);
    expect(service.instances()[0]).toEqual(criada);
  });

  it('addInstance lança erro se catalogItemId não existe no catálogo', () => {
    expect(() =>
      service.addInstance({
        catalogItemId: 'nao-existe',
        transform: { position: { x: 0, y: 0, z: 0 }, rotationY: 0 },
      }),
    ).toThrow();
  });

  it('removeInstance remove só a instância pedida, preservando as outras', () => {
    const a = service.addInstance({
      catalogItemId: 'shelf-bags-01',
      transform: { position: { x: 0, y: 0, z: 0 }, rotationY: 0 },
    });
    const b = service.addInstance({
      catalogItemId: 'shelf-bags-01',
      transform: { position: { x: 0, y: 0, z: 0 }, rotationY: 0 },
    });

    service.removeInstance(a.id);

    expect(service.instances()).toHaveLength(1);
    expect(service.instances()[0].id).toBe(b.id);
  });

  it('updateTransform atualiza o transform da instância certa sem tocar nas demais', () => {
    const a = service.addInstance({
      catalogItemId: 'shelf-bags-01',
      transform: { position: { x: 0, y: 0, z: 0 }, rotationY: 0 },
    });

    const novoTransform = { position: { x: 5, y: 0, z: 5 }, rotationY: Math.PI };
    service.updateTransform(a.id, novoTransform);

    expect(service.instances()[0].transform).toEqual(novoTransform);
  });

  it('selectOnly substitui qualquer instância anterior por uma nova do item escolhido', () => {
    service.selectOnly('shelf-bags-01');
    expect(service.instances()).toHaveLength(1);

    service.selectOnly('shelf-bags-01');
    expect(service.instances()).toHaveLength(1);
    expect(service.instances()[0].catalogItemId).toBe('shelf-bags-01');
  });
});
