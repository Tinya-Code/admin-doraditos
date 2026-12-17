import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { API_URL, provideGasAdmin } from '@tinya-code/gas-admin-ui';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { FilterOptionsService } from './schemas/filter-options.service';
import { authSchema, schemas } from './schemas/registry';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideGasAdmin({
      schemas,
      auth: authSchema,
      driver: 'gas',
      defaultCurrency: 'PEN',
    }),
    { provide: API_URL, useValue: environment.apiUrl },
    // Construye el servicio ya en el arranque para que su effect quede
    // observando la sesión y complete los filtros `select` sin opciones.
    provideAppInitializer(() => {
      inject(FilterOptionsService);
    }),
  ],
};
