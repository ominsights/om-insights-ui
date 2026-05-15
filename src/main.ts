/**
 * Browser bootstrap for the OmInsights Angular app. It mounts AppComponent with
 * the app-wide router, providers, interceptors, and configuration from app.config.
 */
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
