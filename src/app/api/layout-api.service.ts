import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { environment } from '../../environments/environment';
import { CatalogItem } from '../domain/catalog-item';
import { Transform } from '../domain/placed-instance';
import { LayoutDTO, LayoutWriteDTO } from './layout-dto';

@Injectable({ providedIn: 'root' })
export class LayoutApiService {
  private http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  getCatalog() {
    return this.http.get<CatalogItem[]>(`${this.baseUrl}/catalog`);
  }

  getLayout(layoutId: string) {
    return this.http.get<LayoutDTO>(`${this.baseUrl}/layouts/${layoutId}`);
  }

  saveLayout(layoutId: string, payload: LayoutWriteDTO) {
    return this.http.put<LayoutDTO>(`${this.baseUrl}/layouts/${layoutId}`, payload);
  }

  patchInstanceTransform(layoutId: string, instanceId: string, transform: Transform) {
    return this.http.patch<void>(
      `${this.baseUrl}/layouts/${layoutId}/instances/${instanceId}`,
      transform,
    );
  }
}