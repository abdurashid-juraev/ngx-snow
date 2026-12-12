import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideSnowfall } from 'ngx-snow';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideSnowfall({
      alwaysActive: true,
      interactiveWind: false,
    }),
  ],
};
