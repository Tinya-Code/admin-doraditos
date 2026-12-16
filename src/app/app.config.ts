import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { API_URL, provideGasAdmin } from '@tinya-code/gas-admin-ui';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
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
  ],
};
